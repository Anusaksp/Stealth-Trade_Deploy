<?php

namespace App\Services;

use App\Models\Challenge;
use App\Models\Item;
use App\Models\User;
use App\Notifications\StealthNotice;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ChallengeService
{
    /** สถานะที่นับเป็น "ใช้สิทธิ์แล้ว" (หมดอายุ = ได้สิทธิ์คืน) */
    private const QUOTA_STATUSES = [Challenge::STATUS_PENDING, Challenge::STATUS_PASSED, Challenge::STATUS_FAILED];

    /** สิทธิ์ชาเลนจ์ที่เหลือวันนี้ (0 หรือ 1) */
    public function remainingToday(Item $item, User $buyer): int
    {
        $used = Challenge::where('item_id', $item->id)
            ->where('buyer_id', $buyer->id)
            ->whereIn('status', self::QUOTA_STATUSES)
            ->where('created_at', '>=', now()->subDay())
            ->exists();

        return $used ? 0 : 1;
    }

    /** เหตุผลที่ชาเลนจ์ไม่ได้ (null = ได้) */
    public function ineligibleReason(Item $item, ?User $buyer): ?string
    {
        if (! $buyer) {
            return 'เข้าสู่ระบบก่อนจึงจะชาเลนจ์ได้';
        }
        if ($item->user_id === $buyer->id) {
            return 'ชาเลนจ์สินค้าของตัวเองไม่ได้';
        }
        if (! $item->hasActiveProof()) {
            return 'ชาเลนจ์ได้เฉพาะสินค้าที่พิสูจน์แล้ว';
        }
        if ($item->status !== Item::STATUS_AVAILABLE) {
            return 'สินค้านี้ไม่ได้เปิดขายอยู่';
        }
        if ($this->remainingToday($item, $buyer) === 0) {
            return 'ใช้สิทธิ์ชาเลนจ์สินค้านี้ครบแล้ววันนี้ (1 ครั้ง / 24 ชม.)';
        }

        return null;
    }

    public function create(Item $item, User $buyer): Challenge
    {
        if ($reason = $this->ineligibleReason($item, $buyer)) {
            throw ValidationException::withMessages(['challenge' => $reason]);
        }

        // โจทย์ใหม่ไม่ซ้ำครั้งก่อนของสินค้านี้
        $previous = Challenge::where('item_id', $item->id)->latest('id')->first();
        $angles = $this->pickAngles($previous?->angles ?? []);
        $tilt = Challenge::TILTS[random_int(0, count(Challenge::TILTS) - 1)];
        $code = Codes::challengeCode();
        $salt = bin2hex(random_bytes(16));

        $challenge = Challenge::create([
            'item_id' => $item->id,
            'buyer_id' => $buyer->id,
            'seller_id' => $item->user_id,
            'code' => $code,
            'angles' => $angles,
            'tilt' => $tilt,
            'salt' => $salt,
            'commitment_hash' => Challenge::computeCommitment($code, $angles, $tilt, $salt),
            'status' => Challenge::STATUS_PENDING,
            'expires_at' => now()->addHours(Challenge::RESPONSE_HOURS),
        ]);

        $item->user?->notify(new StealthNotice(
            'challenge_received',
            'ผู้ซื้อนิรนามชาเลนจ์ "'.$item->name.'" ตอบภายใน '.Challenge::RESPONSE_HOURS.' ชม.',
            route('seller.challenges.show', $challenge, false),
            $challenge->id,
            $item->id,
        ));

        return $challenge;
    }

    /**
     * ตรวจอัตโนมัติ (MVP) แล้วสรุปผล
     *
     * @return array<string, bool> ผลตรวจแต่ละข้อ
     */
    public function resolve(Challenge $challenge): array
    {
        $checks = $this->checks($challenge);
        $passed = ! in_array(false, $checks, true);

        DB::transaction(function () use ($challenge, $passed) {
            $challenge->update([
                'status' => $passed ? Challenge::STATUS_PASSED : Challenge::STATUS_FAILED,
                'responded_at' => now(),
                'result_visible_until' => now()->addHours(Challenge::RESULT_VISIBLE_HOURS),
            ]);

            if (! $passed) {
                // ไม่ผ่าน → ซ่อนป้ายพิสูจน์ระหว่างส่งให้แอดมินดู
                $challenge->item->update(['proof_suspended_at' => now()]);
            }
        });

        $this->notifyBuyer($challenge);

        return $checks;
    }

    /** @return array<string, bool> */
    public function checks(Challenge $challenge): array
    {
        $photos = $challenge->photos()->get();
        $required = $challenge->angles;

        $inTime = $photos->isNotEmpty()
            && $photos->every(fn ($p) => $p->captured_at->lte($challenge->expires_at));

        return [
            'in_app_session' => $photos->isNotEmpty(), // รูปเข้าได้ทาง capture session เท่านั้น
            'in_time' => $inTime,
            'all_angles' => collect($required)->every(fn ($a) => $photos->contains('angle', $a)),
            'watermark' => $photos->isNotEmpty()
                && $photos->every(fn ($p) => hash_equals($challenge->code, $p->watermark_code)),
            'commitment' => $challenge->commitmentMatches(),
        ];
    }

    /** ผู้ขายแจ้งไม่มีของแล้ว → ปิดประกาศ (ไม่ลดคะแนน) ชาเลนจ์ที่ค้างทั้งหมด = withdrawn */
    public function withdrawItem(Item $item): void
    {
        $pending = Challenge::where('item_id', $item->id)->where('status', Challenge::STATUS_PENDING)->get();

        DB::transaction(function () use ($item, $pending) {
            $item->update(['status' => Item::STATUS_CLOSED]);

            foreach ($pending as $c) {
                $c->update([
                    'status' => Challenge::STATUS_WITHDRAWN,
                    'responded_at' => now(),
                    'result_visible_until' => now()->addHours(Challenge::RESULT_VISIBLE_HOURS),
                ]);
            }
        });

        $pending->each(fn (Challenge $c) => $this->notifyBuyer($c));
    }

    /** ทุกนาที: ชาเลนจ์เลยเวลา → expired, นับพลาด, พลาดครบ → ป้ายหลุด */
    public function expireOverdue(): int
    {
        $overdue = Challenge::with('item')
            ->where('status', Challenge::STATUS_PENDING)
            ->where('expires_at', '<=', now())
            ->get();

        foreach ($overdue as $c) {
            DB::transaction(function () use ($c) {
                $c->update([
                    'status' => Challenge::STATUS_EXPIRED,
                    'result_visible_until' => now()->addHours(Challenge::RESULT_VISIBLE_HOURS),
                ]);

                $item = $c->item;
                if (! $item) {
                    return;
                }

                $item->increment('missed_challenges');

                if ($item->missed_challenges >= Item::MAX_MISSED_CHALLENGES && $item->proof_status === Item::PROOF_PROOFED) {
                    $item->update([
                        'proof_status' => Item::PROOF_REVOKED,
                        'proof_confidence' => null,
                    ]);

                    $item->user?->notify(new StealthNotice(
                        'proof_revoked',
                        'ป้ายพิสูจน์ของ "'.$item->name.'" หลุดเพราะไม่ตอบชาเลนจ์ '.Item::MAX_MISSED_CHALLENGES.' ครั้ง · พิสูจน์ใหม่ได้เลย',
                        route('items.proof.intro', $item, false),
                        null,
                        $item->id,
                    ));
                }
            });

            $this->notifyBuyer($c);
        }

        return $overdue->count();
    }

    /** ทุกชั่วโมง: ลบผลชาเลนจ์ + รูป (ไฟล์จริง) ที่เลย 24 ชม. */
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

    private function notifyBuyer(Challenge $challenge): void
    {
        // ไม่ใส่ "ผล" ในแจ้งเตือน — ผลดูได้เฉพาะหน้าที่ตรวจสิทธิ์ และถูกลบตามเวลา
        $challenge->buyer?->notify(new StealthNotice(
            'challenge_result',
            'ชาเลนจ์ #'.$challenge->label().' มีผลแล้ว · ดูได้ถึง 24 ชม.',
            route('challenges.show', $challenge, false),
            $challenge->id,
            $challenge->item_id,
        ));
    }

    /** สุ่ม 2 มุมไม่ซ้ำกัน (CSPRNG) และไม่ซ้ำชุดของชาเลนจ์ครั้งก่อน */
    private function pickAngles(array $previous): array
    {
        $pool = Challenge::ANGLE_POOL;
        $n = count($pool);
        sort($previous);

        for ($attempt = 0; $attempt < 10; $attempt++) {
            $a = random_int(0, $n - 1);
            do {
                $b = random_int(0, $n - 1);
            } while ($b === $a);

            $pick = [$pool[$a], $pool[$b]];
            $sorted = $pick;
            sort($sorted);
            if ($sorted !== $previous) {
                break;
            }
        }

        return $pick;
    }
}
