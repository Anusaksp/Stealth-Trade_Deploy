<?php

namespace App\Services;

use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\Item;
use App\Models\Profile;
use App\Models\User;
use App\Notifications\StealthNotice;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Challenge แบบผู้ซื้อพิมพ์คำขอเอง (เฟส 3)
 *
 * ผู้ซื้อพิมพ์คำขอ 10–200 ตัวอักษร + เลือก 1–3 รูป → ระบบสุ่มรหัสลายน้ำ ล็อก hash(รหัส + คำขอ)
 * → ผู้ขายถ่ายสดตอบภายใน 5 ชม. → ระบบตรวจรหัสและเวลา → ผู้ซื้อตัดสินว่ารูปตรงคำขอไหม
 * ฟรี 3 ครั้งต่อวันต่อบัญชี เกินแล้วจ่าย Point (คืนเมื่อผู้ขายไม่ตอบหรือผิด / เป็นส่วนลดถ้าซื้อภายใน 7 วัน)
 */
class ChallengeService
{
    private function cfg(string $key, mixed $default = null): mixed
    {
        return config('proofstock.challenge.'.$key, $default);
    }

    // ── โควตาและค่าชาเลนจ์ ─────────────────────────────

    /** ค่าชาเลนจ์ครั้งที่เกินโควตาฟรี = min(500, max(20, ⌈0.3% × ราคา⌉)) */
    public function feeFor(Item $item): int
    {
        $raw = (int) ceil((float) $item->price * (float) $this->cfg('fee_percent', 0.3) / 100);

        return (int) min((int) $this->cfg('fee_max', 500), max((int) $this->cfg('fee_min', 20), $raw));
    }

    /** ใช้สิทธิ์ฟรีวันนี้ไปกี่ครั้ง (หมดเวลา / ปิดประกาศ = ได้สิทธิ์คืน) */
    public function freeUsedToday(User $buyer): int
    {
        return Challenge::where('buyer_id', $buyer->id)
            ->where('fee_points', 0)
            ->whereNotIn('status', [Challenge::STATUS_EXPIRED, Challenge::STATUS_WITHDRAWN])
            ->where('created_at', '>=', $this->startOfToday())
            ->count();
    }

    public function freeLeftToday(User $buyer): int
    {
        return max(0, (int) $this->cfg('free_per_day', 3) - $this->freeUsedToday($buyer));
    }

    /** สิ่งที่ผู้ซื้อเห็นก่อนกดส่ง: ฟรีเหลือกี่ครั้ง ครั้งนี้เสียกี่ Point */
    public function quote(Item $item, User $buyer): array
    {
        $freeLeft = $this->freeLeftToday($buyer);

        return [
            'free_left' => $freeLeft,
            'free_per_day' => (int) $this->cfg('free_per_day', 3),
            'fee' => $freeLeft > 0 ? 0 : $this->feeFor($item),
            'fee_if_paid' => $this->feeFor($item),
            'balance' => (float) ($buyer->profile?->balance ?? 0),
            'credit_days' => (int) $this->cfg('fee_credit_days', 7),
        ];
    }

    /** ผู้ซื้อคนนี้ชาเลนจ์สินค้านี้ไปกี่ครั้งวันนี้ */
    public function itemCountToday(Item $item, User $buyer): int
    {
        return Challenge::where('item_id', $item->id)
            ->where('buyer_id', $buyer->id)
            ->whereNotIn('status', [Challenge::STATUS_EXPIRED, Challenge::STATUS_WITHDRAWN])
            ->where('created_at', '>=', $this->startOfToday())
            ->count();
    }

    /** เหตุผลที่ชาเลนจ์ไม่ได้ (null = ได้) */
    public function ineligibleReason(Item $item, ?User $buyer): ?string
    {
        if (! $buyer) {
            return 'เข้าสู่ระบบก่อนจึงจะชาเลนจ์ได้';
        }
        if (! $buyer->hasVerifiedEmail()) {
            return 'ยืนยันอีเมลก่อนจึงจะชาเลนจ์ได้';
        }
        if ($item->user_id === $buyer->id) {
            return 'ชาเลนจ์สินค้าของตัวเองไม่ได้';
        }
        if (! $item->hasActiveProof()) {
            return 'ชาเลนจ์ได้เฉพาะสินค้าที่พิสูจน์แล้ว';
        }
        if (! $item->isListed()) {
            return 'สินค้านี้ไม่ได้เปิดขายอยู่';
        }
        if (Challenge::where('item_id', $item->id)->where('buyer_id', $buyer->id)
            ->whereIn('status', Challenge::OPEN_STATUSES)->exists()) {
            return 'คุณมีชาเลนจ์สินค้านี้ค้างอยู่ 1 รายการ รอผลก่อน';
        }
        $perDay = (int) $this->cfg('per_item_per_day', 2);
        if ($this->itemCountToday($item, $buyer) >= $perDay) {
            return "ชาเลนจ์สินค้านี้ได้วันละ {$perDay} ครั้ง ลองใหม่พรุ่งนี้";
        }

        return null;
    }

    /** ตรวจคำขอ: ความยาว + คำต้องห้าม + ตัวเลขยาว (เลขบัญชี เบอร์โทร เลขบัตร) */
    public function requestProblem(string $text): ?string
    {
        $len = mb_strlen($text);
        $min = (int) $this->cfg('request_min', 10);
        $max = (int) $this->cfg('request_max', 200);
        if ($len < $min || $len > $max) {
            return "พิมพ์คำขอ {$min}–{$max} ตัวอักษร";
        }

        foreach ((array) $this->cfg('banned_words', []) as $word) {
            if ($word !== '' && mb_stripos($text, $word) !== false) {
                return 'คำขอห้ามขอข้อมูลส่วนตัวของผู้ขาย (บัตร ใบหน้า ที่อยู่ เลขบัญชี เบอร์โทร) · พบคำว่า "'.$word.'"';
            }
        }

        $run = max(2, (int) $this->cfg('max_digit_run', 9));
        if (preg_match('/\d(?:[\s\-]?\d){'.($run - 1).',}/u', $text)) {
            return 'คำขอห้ามมีตัวเลขยาว (เลขบัญชี เบอร์โทร เลขบัตร)';
        }

        return null;
    }

    // ── สร้าง ────────────────────────────────────────

    public function create(Item $item, User $buyer, string $requestText, int $photoCount): Challenge
    {
        if ($reason = $this->ineligibleReason($item, $buyer)) {
            throw ValidationException::withMessages(['challenge' => $reason]);
        }

        $text = trim(preg_replace('/\s+/u', ' ', $requestText));
        if ($problem = $this->requestProblem($text)) {
            throw ValidationException::withMessages(['request_text' => $problem]);
        }

        $min = (int) $this->cfg('photos_min', 1);
        $max = min((int) $this->cfg('photos_max', 3), count(Challenge::SHOT_SLOTS));
        if ($photoCount < $min || $photoCount > $max) {
            throw ValidationException::withMessages(['photo_count' => "เลือกจำนวนรูป {$min}–{$max} รูป"]);
        }

        $challenge = DB::transaction(function () use ($item, $buyer, $text, $photoCount) {
            $fee = $this->freeLeftToday($buyer) > 0 ? 0 : $this->feeFor($item);

            if ($fee > 0) {
                $profile = Profile::where('user_id', $buyer->id)->lockForUpdate()->first();
                if (! $profile || (float) $profile->balance < $fee) {
                    throw ValidationException::withMessages([
                        'challenge' => "ใช้สิทธิ์ฟรีวันนี้ครบแล้ว ครั้งนี้ใช้ {$fee} Points แต่ Points ไม่พอ · เติม Points ก่อน",
                    ]);
                }
                $profile->decrement('balance', $fee);
            }

            $busy = Challenge::where('item_id', $item->id)->whereIn('status', Challenge::SLOT_STATUSES)->count();
            $queued = $busy >= (int) $this->cfg('open_per_item', 3);

            $code = Codes::challengeCode();
            $salt = bin2hex(random_bytes(16));

            return Challenge::create([
                'item_id' => $item->id,
                'buyer_id' => $buyer->id,
                'seller_id' => $item->user_id,
                'code' => $code,
                'request_text' => $text,
                'photo_count' => $photoCount,
                'angles' => array_slice(Challenge::SHOT_SLOTS, 0, $photoCount),
                'tilt' => null,
                'salt' => $salt,
                'commitment_hash' => Challenge::computeRequestCommitment($code, $text, $photoCount, $salt),
                'status' => $queued ? Challenge::STATUS_QUEUED : Challenge::STATUS_PENDING,
                'expires_at' => $queued ? null : now()->addHours(Challenge::responseHours()),
                'fee_points' => $fee,
            ]);
        });

        if ($challenge->isPending()) {
            $this->notifySellerNew($challenge);
        }

        return $challenge;
    }

    /** ลำดับคิว (1 = คิวถัดไป) */
    public function queuePosition(Challenge $challenge): ?int
    {
        if ($challenge->status !== Challenge::STATUS_QUEUED) {
            return null;
        }

        return Challenge::where('item_id', $challenge->item_id)
            ->where('status', Challenge::STATUS_QUEUED)
            ->where('id', '<=', $challenge->id)
            ->count();
    }

    // ── ผู้ขายตอบ → ระบบตรวจ → ผู้ซื้อตัดสิน ─────────────────

    /**
     * ผู้ขายกดส่งคำตอบ: ระบบตรวจรหัสลายน้ำ เวลา และ hash
     * ไม่ผ่าน → failed (ส่ง Supervisor) · ผ่าน → รอผู้ซื้อตัดสิน (แบบเก่าผ่านทันที)
     *
     * @return array<string, bool> ผลตรวจแต่ละข้อ
     */
    public function resolve(Challenge $challenge): array
    {
        $checks = $this->checks($challenge);
        $systemOk = ! in_array(false, $checks, true);

        if (! $systemOk) {
            $this->finalize($challenge, Challenge::STATUS_FAILED, ['responded_at' => now()]);

            return $checks;
        }

        if (! $challenge->isTyped()) {
            $this->finalize($challenge, Challenge::STATUS_PASSED, ['responded_at' => now()]);

            return $checks;
        }

        $challenge->update(['status' => Challenge::STATUS_ANSWERED, 'responded_at' => now()]);

        $challenge->buyer?->notify(new StealthNotice(
            'challenge_answered',
            'ผู้ขายตอบชาเลนจ์ #'.$challenge->label().' แล้ว · ดูรูปแล้วกดยืนยันว่าตรงคำขอไหม',
            route('challenges.show', $challenge, false),
            $challenge->id,
            $challenge->item_id,
        ));

        // ผู้ขายตอบแล้ว ช่องว่าง → คิวถัดไปขึ้นมา
        $this->promoteQueue($challenge->item);

        return $checks;
    }

    /** ผู้ซื้อตัดสิน: ตรงคำขอ → ผ่าน · ไม่ตรง → ไม่ผ่าน (ส่ง Supervisor ดู) */
    public function verdict(Challenge $challenge, bool $matches): void
    {
        abort_unless($challenge->status === Challenge::STATUS_ANSWERED, 409, 'ชาเลนจ์นี้ตัดสินไปแล้ว');

        $this->finalize($challenge, $matches ? Challenge::STATUS_PASSED : Challenge::STATUS_FAILED, [
            'buyer_verdict' => $matches ? 'match' : 'mismatch',
            'verdict_at' => now(),
        ]);
    }

    /** @return array<string, bool> */
    public function checks(Challenge $challenge): array
    {
        $photos = $challenge->photos()->get();
        $required = $challenge->angles ?? [];
        $deadline = $challenge->expires_at;

        $inTime = $photos->isNotEmpty() && $deadline
            && $photos->every(fn ($p) => $p->captured_at->lte($deadline));

        return [
            'in_app_session' => $photos->isNotEmpty(), // รูปเข้าได้ทาง capture session เท่านั้น
            'in_time' => (bool) $inTime,
            'all_angles' => collect($required)->every(fn ($a) => $photos->contains('angle', $a)),
            'watermark' => $photos->isNotEmpty()
                && $photos->every(fn ($p) => hash_equals($challenge->code, $p->watermark_code)),
            'commitment' => $challenge->commitmentMatches(),
        ];
    }

    // ── ผู้ขายรายงานคำขอ ─────────────────────────────

    /** ผู้ขายกด "รายงานคำขอไม่เหมาะสม" → นาฬิกาหยุด ส่ง Supervisor */
    public function report(Challenge $challenge, string $note): void
    {
        abort_unless($challenge->isPending() && $challenge->expires_at?->isFuture(), 409, 'ชาเลนจ์นี้ปิดแล้ว');

        $challenge->update([
            'status' => Challenge::STATUS_REPORTED,
            'reported_at' => now(),
            'report_note' => mb_substr(trim($note), 0, 300),
            'paused_seconds' => max(60, (int) now()->diffInSeconds($challenge->expires_at, true)),
        ]);

        $challenge->buyer?->notify(new StealthNotice(
            'challenge_reported',
            'ผู้ขายขอให้ตรวจคำขอของชาเลนจ์ #'.$challenge->label().' · เวลาหยุดนับระหว่าง Supervisor ตรวจ',
            route('challenges.show', $challenge, false),
            $challenge->id,
            $challenge->item_id,
        ));
    }

    /**
     * Supervisor ตัดสินคำขอที่ถูกรายงาน
     * เหมาะสม → ให้ผู้ขายตอบต่อด้วยเวลาที่เหลือ · ไม่เหมาะสม → ยกเลิก ไม่นับพลาด (ค่าชาเลนจ์ไม่คืน)
     */
    public function decideReport(Challenge $challenge, bool $requestOk): void
    {
        abort_unless($challenge->status === Challenge::STATUS_REPORTED, 409, 'เรื่องนี้ตัดสินไปแล้ว');

        if (! $requestOk) {
            $this->finalize($challenge, Challenge::STATUS_REJECTED);

            $challenge->seller?->notify(new StealthNotice(
                'challenge_rejected',
                'Supervisor ยกเลิกชาเลนจ์ #'.$challenge->label().' เพราะคำขอไม่เหมาะสม · ไม่นับเป็นพลาด',
                route('seller.challenges.show', $challenge, false),
                $challenge->id,
                $challenge->item_id,
            ));

            return;
        }

        $challenge->update([
            'status' => Challenge::STATUS_PENDING,
            'expires_at' => now()->addSeconds((int) $challenge->paused_seconds),
        ]);

        $challenge->seller?->notify(new StealthNotice(
            'challenge_received',
            'Supervisor ตรวจแล้ว คำขอของชาเลนจ์ #'.$challenge->label().' เหมาะสม · ตอบต่อได้ เวลานับต่อจากเดิม',
            route('seller.challenges.show', $challenge, false),
            $challenge->id,
            $challenge->item_id,
        ));
    }

    // ── ปิด / หมดเวลา / คิว ───────────────────────────

    /** ผู้ขายแจ้งไม่มีของแล้ว → ปิดประกาศ (ไม่ลดคะแนน) ชาเลนจ์ที่ยังไม่จบทั้งหมด = withdrawn */
    public function withdrawItem(Item $item): void
    {
        $item->update(['status' => Item::STATUS_CLOSED]);

        Challenge::where('item_id', $item->id)
            ->whereIn('status', Challenge::OPEN_STATUSES)
            ->get()
            ->each(fn (Challenge $c) => $this->finalize($c, Challenge::STATUS_WITHDRAWN, [], promote: false));
    }

    /**
     * ทุกนาที: ชาเลนจ์เลยเวลา → expired นับพลาด (พลาดครบ → ป้ายหลุด)
     * และผู้ซื้อไม่กดตัดสินภายในเวลา → ถือว่าผ่าน · ค่าชาเลนจ์ที่ถือไว้เกิน 7 วัน → ไม่คืน
     */
    public function expireOverdue(): int
    {
        $overdue = Challenge::with('item')
            ->where('status', Challenge::STATUS_PENDING)
            ->where('expires_at', '<=', now())
            ->get();

        $maxMissed = (int) $this->cfg('max_missed', Item::MAX_MISSED_CHALLENGES);

        foreach ($overdue as $c) {
            $this->finalize($c, Challenge::STATUS_EXPIRED);

            $item = $c->item;
            if (! $item) {
                continue;
            }

            $item->increment('missed_challenges');

            if ($item->missed_challenges >= $maxMissed && $item->proof_status === Item::PROOF_PROOFED) {
                $item->update(['proof_status' => Item::PROOF_REVOKED, 'proof_confidence' => null]);

                $item->user?->notify(new StealthNotice(
                    'proof_revoked',
                    'ป้ายพิสูจน์ของ "'.$item->name.'" หลุดเพราะไม่ตอบชาเลนจ์ '.$maxMissed.' ครั้ง · พิสูจน์ใหม่ได้เลย',
                    route('items.proof.intro', $item, false),
                    null,
                    $item->id,
                ));
            }
        }

        $verdictHours = (int) $this->cfg('verdict_hours', 24);
        Challenge::where('status', Challenge::STATUS_ANSWERED)
            ->where('responded_at', '<=', now()->subHours($verdictHours))
            ->get()
            ->each(fn (Challenge $c) => $this->finalize($c, Challenge::STATUS_PASSED, [
                'buyer_verdict' => 'auto',
                'verdict_at' => now(),
            ]));

        $this->settleExpiredCredits();

        return $overdue->count();
    }

    /** ดึงคิวถัดไปขึ้นมาเมื่อมีช่องว่าง (สินค้าที่ปิดขายแล้ว → ยกเลิกคิวและคืน Point) */
    public function promoteQueue(?Item $item): void
    {
        if (! $item) {
            return;
        }
        $item->refresh();

        $queued = Challenge::where('item_id', $item->id)
            ->where('status', Challenge::STATUS_QUEUED)
            ->orderBy('id')
            ->get();

        if ($queued->isEmpty()) {
            return;
        }

        if (! $item->isListed() || ! $item->hasActiveProof()) {
            $queued->each(fn (Challenge $c) => $this->finalize($c, Challenge::STATUS_WITHDRAWN, [], promote: false));

            return;
        }

        $busy = Challenge::where('item_id', $item->id)->whereIn('status', Challenge::SLOT_STATUSES)->count();
        $free = max(0, (int) $this->cfg('open_per_item', 3) - $busy);

        foreach ($queued->take($free) as $c) {
            $c->update([
                'status' => Challenge::STATUS_PENDING,
                'expires_at' => now()->addHours(Challenge::responseHours()),
            ]);
            $this->notifySellerNew($c);
        }
    }

    /**
     * ปิดชาเลนจ์: ตั้งเวลาลบผล, จัดการค่าชาเลนจ์, บันทึกสถิติ, แจ้งผู้ซื้อ, ดึงคิวถัดไป
     */
    public function finalize(Challenge $challenge, string $status, array $extra = [], bool $promote = true): void
    {
        DB::transaction(function () use ($challenge, $status, $extra) {
            $challenge->update([
                'status' => $status,
                'result_visible_until' => now()->addHours(Challenge::resultVisibleHours()),
                ...$extra,
            ]);

            if ($status === Challenge::STATUS_FAILED) {
                // ไม่ผ่าน → ซ่อนป้ายพิสูจน์ระหว่างส่งให้ Supervisor ดู
                $challenge->item?->update(['proof_suspended_at' => now()]);
            }

            $feeStatus = null;
            if ($challenge->fee_points > 0) {
                $feeStatus = match ($status) {
                    // ผ่าน → ถือไว้ ถ้าซื้อภายใน 7 วันคืนเป็นส่วนลด
                    Challenge::STATUS_PASSED => ChallengeStat::FEE_HELD,
                    // คำขอไม่เหมาะสม → ไม่คืน
                    Challenge::STATUS_REJECTED => ChallengeStat::FEE_KEPT,
                    // ผู้ขายไม่ตอบ / ผิด / ปิดประกาศ → คืน
                    default => ChallengeStat::FEE_REFUNDED,
                };
                if ($feeStatus === ChallengeStat::FEE_REFUNDED) {
                    $this->creditPoints($challenge->buyer_id, $challenge->fee_points);
                }
            }

            $opened = $challenge->expires_at
                ? $challenge->expires_at->copy()->subHours(Challenge::responseHours())->subSeconds(0)
                : null;
            $responded = $challenge->responded_at;

            ChallengeStat::updateOrCreate(['challenge_id' => $challenge->id], [
                'item_id' => $challenge->item_id,
                'buyer_id' => $challenge->buyer_id,
                'seller_id' => $challenge->seller_id,
                'outcome' => $status,
                'buyer_verdict' => $challenge->buyer_verdict,
                'photo_count' => $challenge->photo_count ?? count($challenge->angles ?? []),
                'opened_at' => $opened,
                'responded_at' => $responded,
                'response_seconds' => $opened && $responded ? max(0, (int) $opened->diffInSeconds($responded, true)) : null,
                'resolved_at' => now(),
                'fee_points' => $challenge->fee_points,
                'fee_status' => $feeStatus,
                'fee_settled_at' => in_array($feeStatus, [ChallengeStat::FEE_REFUNDED, ChallengeStat::FEE_KEPT], true) ? now() : null,
            ]);
        });

        $this->notifyBuyer($challenge);

        if ($promote) {
            $this->promoteQueue($challenge->item);
        }
    }

    // ── ค่าชาเลนจ์ ─────────────────────────────────

    /**
     * ตอนซื้อ: ชาเลนจ์ที่ผ่านของสินค้านี้ภายใน 7 วัน → คืนค่าชาเลนจ์เป็นส่วนลด (เข้ากระเป๋า Points)
     *
     * @return int Points ที่คืน
     */
    public function creditOnPurchase(User $buyer, Item $item): int
    {
        $days = (int) $this->cfg('fee_credit_days', 7);

        $stats = ChallengeStat::where('buyer_id', $buyer->id)
            ->where('item_id', $item->id)
            ->where('fee_status', ChallengeStat::FEE_HELD)
            ->where('resolved_at', '>=', now()->subDays($days))
            ->get();

        $total = (int) $stats->sum('fee_points');
        if ($total > 0) {
            $this->creditPoints($buyer->id, $total);
            ChallengeStat::whereIn('id', $stats->pluck('id'))->update([
                'fee_status' => ChallengeStat::FEE_CREDITED,
                'fee_settled_at' => now(),
            ]);
        }

        return $total;
    }

    /** ส่วนลดค่าชาเลนจ์ที่จะได้ถ้าซื้อตอนนี้ (แสดงหน้า checkout) */
    public function pendingCredit(User $buyer, Item $item): int
    {
        return (int) ChallengeStat::where('buyer_id', $buyer->id)
            ->where('item_id', $item->id)
            ->where('fee_status', ChallengeStat::FEE_HELD)
            ->where('resolved_at', '>=', now()->subDays((int) $this->cfg('fee_credit_days', 7)))
            ->sum('fee_points');
    }

    /** ถือไว้เกิน 7 วันแล้วไม่ได้ซื้อ → ไม่คืน */
    public function settleExpiredCredits(): int
    {
        return ChallengeStat::where('fee_status', ChallengeStat::FEE_HELD)
            ->where('resolved_at', '<', now()->subDays((int) $this->cfg('fee_credit_days', 7)))
            ->update(['fee_status' => ChallengeStat::FEE_KEPT, 'fee_settled_at' => now()]);
    }

    private function creditPoints(int $userId, int $points): void
    {
        if ($points <= 0) {
            return;
        }
        $profile = Profile::firstOrCreate(['user_id' => $userId]);
        $profile->increment('balance', $points);
    }

    // ── ลบผลหลัง 24 ชม. ─────────────────────────────

    /** ทุกชั่วโมง: ลบผลชาเลนจ์ + รูป (ไฟล์จริง) ที่เลย 24 ชม. — ตัวเลขยังอยู่ใน challenge_stats */
    public function purgeExpiredResults(): int
    {
        $old = Challenge::whereNotNull('result_visible_until')
            ->where('result_visible_until', '<=', now())
            ->get();

        foreach ($old as $c) {
            $this->destroy($c);
        }

        return $old->count();
    }

    public function destroy(Challenge $challenge): void
    {
        foreach ($challenge->photos as $photo) {
            Storage::delete($photo->path);
            $photo->delete();
        }

        DB::table('capture_sessions')
            ->where('capturable_type', $challenge->getMorphClass())
            ->where('capturable_id', $challenge->id)
            ->delete();

        // notifications.data เป็น text (ไม่ใช่ json) → ใช้ LIKE ให้ทำงานได้ทั้ง SQLite และ PostgreSQL
        DB::table('notifications')->where('data', 'like', '%"challenge_id":'.$challenge->id.',%')->delete();

        $challenge->delete();
    }

    // ── แจ้งเตือน ──────────────────────────────────

    private function notifySellerNew(Challenge $challenge): void
    {
        $item = $challenge->item;

        $item?->user?->notify(new StealthNotice(
            'challenge_received',
            'ผู้ซื้อนิรนามชาเลนจ์ "'.$item->name.'" ตอบภายใน '.Challenge::responseHours().' ชม.',
            route('seller.challenges.show', $challenge, false),
            $challenge->id,
            $item->id,
        ));
    }

    private function notifyBuyer(Challenge $challenge): void
    {
        // ไม่ใส่ "ผล" ในแจ้งเตือน — ผลดูได้เฉพาะหน้าที่ตรวจสิทธิ์ และถูกลบตามเวลา
        $challenge->buyer?->notify(new StealthNotice(
            'challenge_result',
            'ชาเลนจ์ #'.$challenge->label().' มีผลแล้ว · ดูได้ถึง '.Challenge::resultVisibleHours().' ชม.',
            route('challenges.show', $challenge, false),
            $challenge->id,
            $challenge->item_id,
        ));
    }

    private function startOfToday(): Carbon
    {
        $tz = (string) config('proofstock.verifier.release_timezone', 'Asia/Bangkok');

        return now($tz)->startOfDay()->utc();
    }
}
