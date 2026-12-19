<?php

namespace App\Services;

use App\Models\ConfidenceLog;
use App\Models\Flag;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Models\Strike;
use App\Models\User;
use App\Notifications\StealthNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * ข้อ 3: Flag ผู้ขาย, Supervisor และ strike
 *
 * - Flag มาได้ 3 ทาง: Stock Verifier (หน้าตรวจ proof), ผู้ซื้อ ("รายงานร้านนี้"), ระบบ (ถูกตีกลับถี่)
 * - Flag F2/F4 จาก Stock Verifier → ระงับร้านทันทีระหว่างรอ Supervisor
 * - Supervisor ยืนยัน → strike (นับย้อนหลัง 180 วัน): 1 เตือน + ซ่อนสินค้า, 2 ห้ามลงขาย 7 วัน + ถอดป้าย proof, 3 แบน
 * - Supervisor ยกเลิก → ไม่นับโทษ ถ้ามาจาก proof ให้ถือว่า "ตีกลับ" ถ่ายใหม่ได้
 */
class Moderation
{
    /** Stock Verifier กด Flag ในหน้าตรวจ proof */
    public function flagFromProof(ProofRequest $req, User $verifier, string $code, ?string $note): Flag
    {
        $holds = in_array($code, config('proofstock.moderation.hold_shop_reasons'), true);

        $flag = Flag::create([
            'seller_id' => $req->seller_id,
            'item_id' => $req->item_id,
            'proof_request_id' => $req->id,
            'source' => Flag::SOURCE_VERIFIER,
            'reason_code' => $code,
            'note' => $note,
            'reporter_id' => $verifier->id,
            'holds_shop' => $holds,
        ]);

        if ($holds) {
            $this->holdShop($flag);
        }

        return $flag;
    }

    /** ผู้ซื้อกด "รายงานร้านนี้" — ไม่ระงับร้านทันที (กันการกลั่นแกล้ง) รอ Supervisor ตัดสิน */
    public function reportByBuyer(Item $item, User $buyer, string $code, ?string $note): Flag
    {
        if ($item->user_id === $buyer->id) {
            throw ValidationException::withMessages(['report' => 'รายงานร้านของตัวเองไม่ได้']);
        }

        $already = Flag::open()
            ->where('seller_id', $item->user_id)
            ->where('reporter_id', $buyer->id)
            ->where('source', Flag::SOURCE_BUYER)
            ->exists();
        if ($already) {
            throw ValidationException::withMessages(['report' => 'คุณรายงานร้านนี้ไว้แล้ว รอ Supervisor ตรวจสอบ']);
        }

        return Flag::create([
            'seller_id' => $item->user_id,
            'item_id' => $item->id,
            'source' => Flag::SOURCE_BUYER,
            'reason_code' => $code,
            'note' => $note,
            'reporter_id' => $buyer->id,
        ]);
    }

    /** ถูกตีกลับครบ N ครั้งใน M วัน → Flag อัตโนมัติ (ครั้งเดียวต่อช่วงที่ยังเปิดอยู่) */
    public function checkReturnSpike(User $seller): ?Flag
    {
        $limit = config('proofstock.moderation.auto_flag_returns');
        $days = config('proofstock.moderation.auto_flag_days');

        $returns = ProofRequest::where('seller_id', $seller->id)
            ->where('status', ProofRequest::STATUS_RETURNED)
            ->where('reviewed_at', '>=', now()->subDays($days))
            ->count();

        if ($returns < $limit) {
            return null;
        }

        $open = Flag::open()->where('seller_id', $seller->id)->where('source', Flag::SOURCE_AUTO)->exists();
        if ($open) {
            return null;
        }

        return Flag::create([
            'seller_id' => $seller->id,
            'source' => Flag::SOURCE_AUTO,
            'reason_code' => 'F5',
            'note' => "ถูกตีกลับ {$returns} ครั้งใน {$days} วัน (สัญญาณสแปม)",
        ]);
    }

    /** Supervisor ยืนยัน Flag → นับ strike และลงโทษตามจำนวน */
    public function confirm(Flag $flag, User $supervisor, ?string $note = null): Strike
    {
        $this->ensureOpen($flag);

        $strike = DB::transaction(function () use ($flag, $supervisor, $note) {
            $seller = User::lockForUpdate()->findOrFail($flag->seller_id);

            $flag->update([
                'status' => Flag::STATUS_CONFIRMED,
                'decided_by' => $supervisor->id,
                'decided_at' => now(),
                'decision_note' => $note,
            ]);

            $banAt = config('proofstock.moderation.ban_at');
            $number = min($seller->activeStrikeCount() + 1, $banAt);
            $effect = match (true) {
                $number >= $banAt => Strike::EFFECT_BAN,
                $number === 2 => Strike::EFFECT_SUSPEND,
                default => Strike::EFFECT_WARN,
            };

            $strike = Strike::create([
                'seller_id' => $seller->id,
                'flag_id' => $flag->id,
                'number' => $number,
                'effect' => $effect,
                'issued_by' => $supervisor->id,
            ]);

            // ทุก strike: ซ่อนสินค้าที่ถูก Flag
            if ($flag->item && in_array($flag->item->status, [Item::STATUS_AVAILABLE, Item::STATUS_RESERVED], true)) {
                $flag->item->update(['status' => Item::STATUS_HIDDEN]);
            }

            if ($effect === Strike::EFFECT_SUSPEND) {
                $seller->forceFill([
                    'listing_suspended_until' => now()->addDays(config('proofstock.moderation.suspend_listing_days')),
                ])->save();

                // ถอดป้าย proof ทุกชิ้น ต้อง proof ใหม่
                Item::where('user_id', $seller->id)
                    ->where('proof_status', Item::PROOF_PROOFED)
                    ->update([
                        'proof_status' => Item::PROOF_REVOKED,
                        'proof_confidence' => null,
                        'proof_suspended_at' => null,
                    ]);
            }

            if ($effect === Strike::EFFECT_BAN) {
                $seller->forceFill(['banned_at' => now()])->save();
            }

            $this->releaseHoldIfClear($seller);

            return $strike;
        });

        $flag->seller?->notify(new StealthNotice(
            'strike',
            "ร้านของคุณได้รับ strike ครั้งที่ {$strike->number} ({$flag->reasonLabel()}) · ".$strike->effectLabel(),
            route('account.items', [], false),
            null,
            $flag->item_id,
        ));

        return $strike;
    }

    /** Supervisor ยกเลิก Flag → ไม่นับโทษ */
    public function dismiss(Flag $flag, User $supervisor, ?string $note = null): void
    {
        $this->ensureOpen($flag);

        DB::transaction(function () use ($flag, $supervisor, $note) {
            $flag->update([
                'status' => Flag::STATUS_DISMISSED,
                'decided_by' => $supervisor->id,
                'decided_at' => now(),
                'decision_note' => $note,
            ]);

            // Flag จากหน้าตรวจ proof → เปลี่ยนเป็น "ตีกลับ" ให้ผู้ขายถ่ายใหม่ได้
            $req = $flag->proofRequest;
            if ($req && $req->status === ProofRequest::STATUS_FLAGGED) {
                $req->update([
                    'status' => ProofRequest::STATUS_RETURNED,
                    'reason_code' => null,
                    'admin_note' => 'Supervisor ตรวจแล้วไม่พบความผิด ถ่าย proof ใหม่ได้',
                ]);

                ConfidenceLog::create([
                    'proof_request_id' => $req->id,
                    'suggested_score' => $req->auto_score,
                    'breakdown' => $req->score_breakdown,
                    'final_score' => null,
                    'decision' => 'flag_dismissed',
                    'actor_id' => $supervisor->id,
                    'actor_role' => $supervisor->roleName(),
                    'reason' => $flag->reason_code,
                    'note' => $note,
                ]);

                // ผลถูกปล่อยไปแล้ว → อัปเดตสินค้าตอนนี้เลย (ถ้ายังไม่ปล่อย รอบปล่อยผลจะจัดการเอง)
                if ($req->released_at && $req->item?->proof_status === Item::PROOF_FLAGGED) {
                    $req->item->update(['proof_status' => Item::PROOF_RETURNED]);
                }
            }

            $this->releaseHoldIfClear($flag->seller);
        });

        if ($flag->holds_shop || $flag->proofRequest?->released_at) {
            $flag->seller?->notify(new StealthNotice(
                'flag_dismissed',
                'Supervisor ตรวจแล้วไม่พบความผิด'.($flag->holds_shop ? ' ร้านกลับมาเปิดขายตามปกติ' : '').($flag->proof_request_id ? ' · ถ่าย proof ใหม่ได้' : ''),
                $flag->item_id ? route('items.proof.intro', $flag->item_id, false) : route('account.items', [], false),
                null,
                $flag->item_id,
            ));
        }
    }

    private function holdShop(Flag $flag): void
    {
        $seller = $flag->seller;
        if (! $seller || $seller->shopIsHeld()) {
            return;
        }

        $seller->forceFill(['shop_held_at' => now()])->save();
        $seller->notify(new StealthNotice(
            'shop_held',
            'ร้านถูกระงับชั่วคราวระหว่างรอ Supervisor ตรวจสอบ (ภายใน '.config('proofstock.moderation.hold_decide_hours').' ชม.)',
            route('account.items', [], false),
            null,
            $flag->item_id,
        ));
    }

    /** ปลดระงับชั่วคราวเมื่อไม่มี Flag ที่ระงับร้านค้างอยู่แล้ว */
    private function releaseHoldIfClear(?User $seller): void
    {
        if (! $seller || ! $seller->shopIsHeld()) {
            return;
        }

        $stillHeld = Flag::open()->where('seller_id', $seller->id)->where('holds_shop', true)->exists();
        if (! $stillHeld) {
            $seller->forceFill(['shop_held_at' => null])->save();
        }
    }

    private function ensureOpen(Flag $flag): void
    {
        if (! $flag->fresh()->isOpen()) {
            abort(409, 'เรื่องนี้ตัดสินไปแล้ว');
        }
    }
}
