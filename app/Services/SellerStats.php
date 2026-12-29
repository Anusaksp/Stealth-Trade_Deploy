<?php

namespace App\Services;

use App\Models\Challenge;
use App\Models\ProofRequest;

class SellerStats
{
    /** สัดส่วนชาเลนจ์ที่ตอบทันกำหนด (null = ยังไม่เคยได้รับ) */
    public static function onTimeRate(int $sellerId): ?int
    {
        $closed = Challenge::where('seller_id', $sellerId)
            ->whereIn('status', [Challenge::ANSWERED, Challenge::EXPIRED])
            ->where('created_at', '>=', now()->subYear())
            ->pluck('status');

        return $closed->isEmpty()
            ? null
            : (int) round(100 * $closed->filter(fn ($s) => $s === Challenge::ANSWERED)->count() / $closed->count());
    }

    public static function overview(int $sellerId): array
    {
        $proofs = ProofRequest::where('seller_id', $sellerId)
            ->where('status', '!=', ProofRequest::DRAFT)
            ->where('submitted_at', '>=', now()->subYear())
            ->get(['status', 'score', 'admin_score']);
        $answered = Challenge::where('seller_id', $sellerId)
            ->where('status', Challenge::ANSWERED)
            ->where('created_at', '>=', now()->subYear())
            ->get(['created_at', 'answered_at']);
        $approved = $proofs->where('status', ProofRequest::APPROVED);

        return [
            'sent' => $proofs->count(),
            'passed' => $approved->count(),
            'failed' => $proofs->where('status', ProofRequest::REJECTED)->count(),
            'avg_score' => $approved->isEmpty() ? null : (int) round($approved->avg(fn ($p) => $p->finalScore())),
            'on_time' => self::onTimeRate($sellerId),
            'avg_minutes' => $answered->isEmpty()
                ? null
                : (int) round($answered->avg(fn ($c) => $c->created_at->diffInMinutes($c->answered_at))),
        ];
    }
}
