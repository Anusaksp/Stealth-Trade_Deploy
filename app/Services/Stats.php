<?php

namespace App\Services;

use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\Order;
use App\Models\ProofRequest;

/**
 * สถิติผู้ซื้อและผู้ขาย (ย้อนหลัง 1 ปี) — ใช้ตัวเลขใน challenge_stats ที่อยู่ต่อหลังลบรูปและผล
 * ไม่ส่งตัวตนใด ๆ ออกไป มีแต่ตัวเลข
 */
class Stats
{
    public const DAYS = 365;

    /** ผู้ซื้อที่ challenge น้อยกว่านี้แสดงเป็น "ผู้ซื้อใหม่" */
    public const NEW_BUYER_BELOW = 3;

    /**
     * ร้านเห็นสถิติผู้ซื้อทั้งจำนวนและ % เช่น "challenge 12 ครั้ง · ซื้อ 3 ครั้ง (25%)"
     */
    public function buyer(int $buyerId): array
    {
        $since = now()->subDays(self::DAYS);

        $finished = ChallengeStat::where('buyer_id', $buyerId)->where('resolved_at', '>=', $since);
        $open = Challenge::where('buyer_id', $buyerId)->whereIn('status', Challenge::OPEN_STATUSES);

        $challenges = (clone $finished)->count() + (clone $open)->count();
        $itemIds = (clone $finished)->whereNotNull('item_id')->pluck('item_id')
            ->merge((clone $open)->pluck('item_id'))
            ->unique()
            ->values();

        // ซื้อสินค้าที่เคย challenge กี่ชิ้น
        $purchases = $itemIds->isEmpty() ? 0 : Order::where('buyer_id', $buyerId)
            ->whereIn('item_id', $itemIds)
            ->where('created_at', '>=', $since)
            ->distinct()
            ->count('item_id');

        $rate = $challenges > 0 ? (int) round($purchases * 100 / $challenges) : 0;
        $isNew = $challenges < self::NEW_BUYER_BELOW;

        return [
            'challenges' => $challenges,
            'purchases' => $purchases,
            'rate' => $rate,
            'is_new' => $isNew,
            'label' => $isNew
                ? 'ผู้ซื้อใหม่'
                : "challenge {$challenges} ครั้ง · ซื้อ {$purchases} ครั้ง ({$rate}%)",
        ];
    }

    /** สถิติผู้ขาย: proof ส่ง/ผ่าน/ตีกลับ, ความมั่นใจเฉลี่ย, ตอบ challenge ทันเวลา %, เวลาตอบเฉลี่ย */
    public function seller(int $sellerId): array
    {
        $since = now()->subDays(self::DAYS);

        $proofs = ProofRequest::where('seller_id', $sellerId)
            ->whereNotNull('submitted_at')
            ->where('submitted_at', '>=', $since);

        $approved = (clone $proofs)->where('status', ProofRequest::STATUS_APPROVED);
        $returned = (clone $proofs)->whereIn('status', [ProofRequest::STATUS_RETURNED, ProofRequest::STATUS_NEEDS_MORE]);
        $flagged = (clone $proofs)->whereIn('status', [ProofRequest::STATUS_FLAGGED, ProofRequest::STATUS_REJECTED]);

        // ตอบทัน = มีเวลาตอบ (ผ่านหรือไม่ผ่านก็ได้) · ไม่ทัน = หมดเวลา
        $stats = ChallengeStat::where('seller_id', $sellerId)->where('resolved_at', '>=', $since);
        $answered = (clone $stats)->whereNotNull('responded_at')
            ->whereIn('outcome', [Challenge::STATUS_PASSED, Challenge::STATUS_FAILED])->count();
        $missed = (clone $stats)->where('outcome', Challenge::STATUS_EXPIRED)->count();
        $passed = (clone $stats)->where('outcome', Challenge::STATUS_PASSED)->count();
        $avgSeconds = (clone $stats)->whereNotNull('response_seconds')->avg('response_seconds');

        $due = $answered + $missed;

        return [
            'proofs_submitted' => (clone $proofs)->count(),
            'proofs_approved' => (clone $approved)->count(),
            'proofs_returned' => (clone $returned)->count(),
            'proofs_flagged' => (clone $flagged)->count(),
            'avg_confidence' => ($avg = (clone $approved)->avg('confidence')) !== null ? (int) round($avg) : null,
            'challenges' => $due,
            'challenges_passed' => $passed,
            'on_time_percent' => $due > 0 ? (int) round($answered * 100 / $due) : null,
            'avg_response_minutes' => $avgSeconds !== null ? (int) round($avgSeconds / 60) : null,
        ];
    }
}
