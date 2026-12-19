<?php

namespace App\Services;

use App\Models\ConfidenceLog;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Models\User;
use App\Notifications\StealthNotice;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Stock Verifier (ข้อ 2 + ข้อ 7)
 *
 * 1. ผู้ขายส่ง proof → ระบบตรวจตามกฎทุกชิ้น และคำนวณ % ความมั่นใจจาก 5 ปัจจัย
 * 2. ส่งให้คนตรวจเมื่อ คะแนน < 60, เป็น proof แรก ๆ ของร้าน, หรือถูกสุ่ม 5% ที่เหลือระบบให้ผ่านเอง
 * 3. ผลทั้งหมดปล่อยให้ผู้ขายเห็นเป็นรอบ (09:00 / 21:00) → "ภายใน 1-2 วัน"
 *
 * "AI" ในเดโมนี้คือตัวตรวจกฎที่เขียนเอง (นับรูป, ลายน้ำ, ความคม/แสง) ยังไม่มี vision AI
 * ปัจจัย "ตรงกับประกาศ" จึงเริ่มที่ "ไม่แน่ใจ" จนกว่าคนจะยืนยัน
 */
class StockVerifier
{
    public const FACTORS = ['photos', 'watermark', 'quality', 'match', 'history'];

    public function __construct(private Moderation $moderation) {}

    /**
     * คำนวณคะแนน 5 ปัจจัย
     *
     * @return array{score: int, factors: array<string, int>, inputs: array<string, mixed>}
     */
    public function assess(ProofRequest $req, ?string $listingMatch = null): array
    {
        $cfg = config('proofstock.confidence');
        $photos = $req->photos()->get();
        $count = $photos->count();

        $matched = $photos->filter(fn ($p) => hash_equals($req->code, (string) $p->watermark_code))->count();
        $watermarkRatio = $count ? $matched / $count : 0.0;

        $withQuality = $photos->whereNotNull('quality');
        $qualityAvg = $withQuality->isNotEmpty() ? (float) $withQuality->avg('quality') : 0.0;

        $match = $listingMatch ?? $req->listing_match ?? $cfg['match_default'];
        $historyRate = $this->historyRate($req);

        $points = $cfg['photo_points'];
        $factors = [
            'photos' => $count >= 1 ? (int) ($points[min($count, max(array_keys($points)))] ?? 0) : 0,
            'watermark' => (int) round($watermarkRatio * $cfg['watermark_max']),
            'quality' => (int) round($qualityAvg * $cfg['quality_max']),
            'match' => (int) ($cfg['match_points'][$match] ?? 0),
            'history' => $historyRate === null
                ? (int) $cfg['history_new_seller']
                : (int) round($historyRate * $cfg['history_max']),
        ];

        return [
            'score' => min((int) $cfg['cap'], array_sum($factors)),
            'factors' => $factors,
            'inputs' => [
                'photo_count' => $count,
                'watermark_ratio' => round($watermarkRatio, 3),
                'quality_avg' => round($qualityAvg, 3),
                'listing_match' => $match,
                'history_rate' => $historyRate === null ? null : round($historyRate, 3),
            ],
        ];
    }

    /** อัตรา proof ผ่านย้อนหลัง 1 ปีของร้าน (ไม่นับคำขอนี้) — null = ร้านใหม่ */
    public function historyRate(ProofRequest $req): ?float
    {
        $decided = ProofRequest::where('seller_id', $req->seller_id)
            ->where('id', '!=', $req->id)
            ->whereIn('status', ProofRequest::DECIDED_STATUSES)
            ->where('reviewed_at', '>=', now()->subDays((int) config('proofstock.confidence.history_days')))
            ->pluck('status');

        if ($decided->isEmpty()) {
            return null;
        }

        return $decided->filter(fn ($s) => $s === ProofRequest::STATUS_APPROVED)->count() / $decided->count();
    }

    /** ผู้ขายกดส่ง → ระบบให้คะแนน แล้วตัดสินเองหรือส่งเข้าคิวคน */
    public function onSubmit(ProofRequest $req): ProofRequest
    {
        $assessment = $this->assess($req);
        $reason = $this->humanReviewReason($req, $assessment['score']);

        DB::transaction(function () use ($req, $assessment, $reason) {
            $req->update([
                'auto_score' => $assessment['score'],
                'score_breakdown' => $assessment,
                'review_reason' => $reason,
            ]);

            $this->log($req, $assessment, null, 'suggested', null);

            if ($reason === null) {
                // ระบบให้ผ่านเอง — ปล่อยผลพร้อมรอบถัดไป
                $req->update([
                    'status' => ProofRequest::STATUS_APPROVED,
                    'confidence' => $assessment['score'],
                    'reviewed_at' => now(),
                ]);
                $this->log($req, $assessment, $assessment['score'], 'approved', null);
            }
        });

        return $req->refresh();
    }

    /** null = ระบบตัดสินเองได้ */
    public function humanReviewReason(ProofRequest $req, int $score): ?string
    {
        $cfg = config('proofstock.verifier');

        if ($score < $cfg['human_review_below']) {
            return ProofRequest::REVIEW_LOW_SCORE;
        }

        $earlier = ProofRequest::where('seller_id', $req->seller_id)
            ->where('id', '!=', $req->id)
            ->whereNotNull('submitted_at')
            ->count();
        if ($earlier < $cfg['new_seller_reviews']) {
            return ProofRequest::REVIEW_NEW_SELLER;
        }

        if (random_int(1, 100) <= $cfg['random_sample_percent']) {
            return ProofRequest::REVIEW_RANDOM;
        }

        return null;
    }

    /**
     * ผู้ตรวจ (คน) ตัดสิน: approve | return | flag
     *
     * @param  array{decision: string, listing_match?: ?string, score?: ?int, override_reason?: ?string, reason_code?: ?string, note?: ?string}  $data
     */
    public function decide(ProofRequest $req, User $actor, array $data): ProofRequest
    {
        if (! $req->awaitingHuman()) {
            abort(409, 'คำขอนี้ตรวจไปแล้ว');
        }

        $assessment = $this->assess($req, $data['listing_match'] ?? null);
        $suggested = $assessment['score'];
        $note = isset($data['note']) ? trim((string) $data['note']) : null;
        $note = $note === '' ? null : $note;

        $final = null;
        if ($data['decision'] === 'approve') {
            $final = isset($data['score']) && $data['score'] !== null ? (int) $data['score'] : $suggested;
            $this->validateOverride($suggested, $final, $data['override_reason'] ?? null, $note);
        }

        $status = match ($data['decision']) {
            'approve' => ProofRequest::STATUS_APPROVED,
            'return' => ProofRequest::STATUS_RETURNED,
            'flag' => ProofRequest::STATUS_FLAGGED,
        };

        DB::transaction(function () use ($req, $actor, $data, $assessment, $final, $status, $note) {
            $req->update([
                'status' => $status,
                'admin_id' => $actor->id,
                'admin_note' => $note,
                'confidence' => $final,
                'listing_match' => $data['listing_match'] ?? null,
                'reason_code' => $data['decision'] === 'approve' ? null : ($data['reason_code'] ?? null),
                'score_breakdown' => $assessment,
                'reviewed_at' => now(),
            ]);

            $this->log(
                $req,
                $assessment,
                $final,
                $status,
                $actor,
                $data['decision'] === 'approve' ? ($data['override_reason'] ?? null) : ($data['reason_code'] ?? null),
                $note,
            );

            // Flag → เข้าคิว Supervisor (F2/F4 ระงับร้านทันที), ตีกลับถี่ → Flag อัตโนมัติ
            if ($status === ProofRequest::STATUS_FLAGGED) {
                $this->moderation->flagFromProof($req, $actor, $data['reason_code'], $note);
            } elseif ($status === ProofRequest::STATUS_RETURNED && $req->seller) {
                $this->moderation->checkReturnSpike($req->seller);
            }
        });

        return $req->refresh();
    }

    private function validateOverride(int $suggested, int $final, ?string $reason, ?string $note): void
    {
        if ($final === $suggested) {
            return;
        }

        $errors = [];
        if (! $reason || ! array_key_exists($reason, config('proofstock.override_reasons'))) {
            $errors['override_reason'] = 'ปรับคะแนนต่างจากที่ระบบแนะนำ ต้องเลือกเหตุผล';
        }
        if (abs($final - $suggested) > config('proofstock.verifier.override_note_threshold') && ! $note) {
            $errors['note'] = 'ปรับคะแนนต่างจากที่ระบบแนะนำเกิน '.config('proofstock.verifier.override_note_threshold').' ต้องพิมพ์หมายเหตุ';
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }
    }

    /** คำขอที่ตัดสินแล้วแต่ยังไม่ปล่อยผล */
    public function pendingRelease(): Collection
    {
        return ProofRequest::with('item.user')
            ->whereIn('status', ProofRequest::RELEASABLE_STATUSES)
            ->whereNull('released_at')
            ->orderBy('reviewed_at')
            ->get();
    }

    /** ปล่อยผลรอบนี้ → อัปเดตสินค้า + แจ้งผู้ขาย */
    public function releaseDue(): int
    {
        $due = $this->pendingRelease();
        $due->each(fn (ProofRequest $r) => $this->release($r));

        return $due->count();
    }

    public function release(ProofRequest $req): void
    {
        $item = $req->item;

        DB::transaction(function () use ($req, $item) {
            $req->update(['released_at' => now()]);

            if (! $item) {
                return;
            }

            $item->update(match ($req->status) {
                // ผ่าน → ได้ป้ายถาวร + ชุดนี้เป็นรูปต้นแบบสำหรับชาเลนจ์
                ProofRequest::STATUS_APPROVED => [
                    'proof_status' => Item::PROOF_PROOFED,
                    'proof_confidence' => $req->confidence,
                    'proofed_at' => now(),
                    'proof_suspended_at' => null,
                    'missed_challenges' => 0,
                ],
                ProofRequest::STATUS_RETURNED => ['proof_status' => Item::PROOF_RETURNED],
                ProofRequest::STATUS_FLAGGED => ['proof_status' => Item::PROOF_FLAGGED],
            });
        });

        if (! $item) {
            return;
        }

        $message = match ($req->status) {
            ProofRequest::STATUS_APPROVED => '"'.$item->name.'" ผ่านการพิสูจน์ · ความมั่นใจ '.$req->confidence.'%',
            ProofRequest::STATUS_RETURNED => '"'.$item->name.'" ถูกตีกลับ ('.$req->reasonLabel().') · ถ่ายใหม่ได้ ไม่นับเป็นโทษ',
            ProofRequest::STATUS_FLAGGED => '"'.$item->name.'" ถูกส่งให้ Supervisor ตรวจสอบเพิ่ม',
        };

        $item->user?->notify(new StealthNotice('proof_reviewed', $message, route('items.proof.intro', $item, false), null, $item->id));
    }

    private function log(ProofRequest $req, array $assessment, ?int $final, string $decision, ?User $actor, ?string $reason = null, ?string $note = null): void
    {
        ConfidenceLog::create([
            'proof_request_id' => $req->id,
            'suggested_score' => $assessment['score'],
            'breakdown' => $assessment,
            'final_score' => $final,
            'decision' => $decision,
            'actor_id' => $actor?->id,
            'actor_role' => $actor ? $actor->roleName() : 'system',
            'reason' => $reason,
            'note' => $note,
        ]);
    }
}
