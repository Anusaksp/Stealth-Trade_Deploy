<?php

namespace App\Services;

use App\Models\Item;
use App\Models\ProofRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** สั่ง AI ตรวจคำขอ 1 รายการ แล้วบันทึกผล ใช้ทั้งตอนผู้ขายส่งและตอนแอดมินสั่งตรวจใหม่ */
class AiProofJudge
{
    /** นานกว่าเวลาสูงสุดที่ AI ใช้จริง (ราว 2 นาที) */
    private const STALE_MINUTES = 4;

    public function __construct(private GeminiProofReviewer $reviewer, private ProofScorer $scorer) {}

    /** @param string $from สถานะ AI ที่อนุญาตให้เริ่มได้ (queued | failed) @return bool ได้เริ่มตรวจหรือไม่ */
    public function run(ProofRequest $proof, string $from): bool
    {
        // จองงานก่อนเรียก กันเปิดหลายแท็บแล้วยิง API ซ้ำ
        if (! ProofRequest::whereKey($proof->id)->where('status', ProofRequest::PENDING)->where('ai_status', $from)
            ->update(['ai_status' => 'running', 'ai_reviewed_at' => now()])) {
            return false;
        }
        ignore_user_abort(true);
        set_time_limit(180);

        $stage = fn (string $name) => rescue(fn () => Cache::put(self::stageKey($proof), $name, now()->addMinutes(10)));
        $stage('prepare');
        $ai = $this->reviewer->review($proof, $stage);
        [$decision, $reason] = $ai ? $this->reviewer->decide($proof, $ai) : [null, null];
        [$score, $detail] = $ai ? $this->scorer->withAi($proof, $ai) : [$proof->score, $proof->score_detail];
        if ($decision === 'approve' && $score < ProofScorer::PASS_MARK) {
            $decision = 'unsure';
        }

        $final = DB::transaction(function () use ($proof, $ai, $decision, $reason, $score, $detail) {
            $locked = ProofRequest::whereKey($proof->id)->lockForUpdate()->first();
            // ระหว่างรอ AI แอดมินอาจตัดสินไปแล้ว หรือผู้ขายแก้ประกาศจนคำขอถูกถอน
            if ($locked->status !== ProofRequest::PENDING || $locked->ai_status !== 'running') {
                return null;
            }
            $locked->fill([
                'ai_status' => $ai ? 'done' : 'failed',
                'ai_decision' => $decision,
                'ai_confidence' => $ai['confidence'] ?? null,
                'ai_reason' => $ai['reason'] ?? null,
                'score' => $score,
                'score_detail' => $detail,
            ]);
            if ($decision === 'approve' || $decision === 'reject') {
                $ok = $decision === 'approve';
                $locked->fill([
                    'status' => $ok ? ProofRequest::APPROVED : ProofRequest::REJECTED,
                    'decided_by' => 'ai',
                    'reviewed_at' => now(),
                    'reject_reason' => $reason,
                    'note' => $ok ? null : ($ai['reason'] ?: null),
                ]);
                $locked->item->setProof($ok ? Item::PROOF_VERIFIED : Item::PROOF_REJECTED, $locked->finalScore());
            }
            $locked->save();

            return $locked;
        });

        if ($final?->status === ProofRequest::PENDING) {
            // ตรวจใหม่จากหน้าแอดมิน ทุกคนรู้แล้วว่าคำขอนี้อยู่ในคิว
            $from === 'queued' && $this->handToAdmin($final);
        } elseif ($final) {
            $ok = $final->status === ProofRequest::APPROVED;
            $item = $final->item;
            $item->user->notify(new AppNotice('alert', $ok ? 'shield' : 'alert', "ผลตรวจ: {$item->name} ".($ok ? 'ผ่าน' : 'ไม่ผ่าน'),
                $ok ? "ได้รับป้ายพิสูจน์แล้ว {$final->finalScore()}%" : ProofRequest::REASONS[$reason].' · ถ่ายใหม่ หรือขอให้ทีมงานตรวจซ้ำได้',
                route('proofs.show', $item, false)));
        }

        return true;
    }

    /** @return array{status:?string,stage:?string,seconds:int} ให้หน้าเว็บบอกได้ว่า AI ทำถึงไหน */
    public function progress(ProofRequest $proof): array
    {
        // เซิร์ฟเวอร์รีสตาร์ตกลางทาง งานจะค้างที่ running ตลอดไป จึงปลดแล้วส่งต่อให้แอดมิน
        if ($proof->ai_status === 'running' && $proof->ai_reviewed_at?->lt(now()->subMinutes(self::STALE_MINUTES))) {
            $released = ProofRequest::whereKey($proof->id)->where('status', ProofRequest::PENDING)->where('ai_status', 'running')
                ->update(['ai_status' => 'failed']);
            $proof->refresh();
            $released && $this->handToAdmin($proof);
        }
        $running = $proof->status === ProofRequest::PENDING && $proof->ai_status === 'running';

        return [
            'status' => $proof->status === ProofRequest::PENDING ? $proof->ai_status : 'done',
            'stage' => $running ? rescue(fn () => Cache::get(self::stageKey($proof))) : null,
            'seconds' => $running ? (int) abs(now()->diffInSeconds($proof->ai_reviewed_at)) : 0,
        ];
    }

    private static function stageKey(ProofRequest $proof): string
    {
        return "proof-ai-stage:{$proof->id}";
    }

    public function handToAdmin(ProofRequest $proof): void
    {
        $item = $proof->item;
        $item->user->notify(new AppNotice('alert', 'clock', "ทีมงานกำลังตรวจ: {$item->name}",
            'ใช้เวลาประมาณ 1-2 วัน เราจะแจ้งให้ทราบเมื่อมีผล', route('proofs.show', $item, false)));
        User::where('is_admin', true)->whereKeyNot($item->user_id)->get()->each->notify(new AppNotice(
            'alert', 'shield', ($proof->appealed_at ? 'ผู้ขายขอตรวจซ้ำ' : 'คำขอพิสูจน์ใหม่').": {$item->name}", $proof->number().' รอตรวจ', route('admin.proofs.show', $proof, false)));
    }
}
