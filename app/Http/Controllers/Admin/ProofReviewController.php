<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Notifications\AppNotice;
use App\Services\AiProofJudge;
use App\Services\GeminiProofReviewer;
use App\Services\ProofScorer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/** ฝั่งแอดมิน: คิวตรวจคำขอพิสูจน์ */
class ProofReviewController extends Controller
{
    public function index(Request $request): Response
    {
        $tab = in_array($request->query('tab'), ['ai', 'done'], true) ? $request->query('tab') : 'pending';
        $closed = ProofRequest::whereIn('status', [ProofRequest::APPROVED, ProofRequest::REJECTED]);
        $query = match ($tab) {
            'pending' => ProofRequest::where('status', ProofRequest::PENDING)->oldest('submitted_at'),
            'ai' => (clone $closed)->where('decided_by', 'ai')->latest('reviewed_at'),
            // ของเดิมก่อนมี AI ไม่มี decided_by ถือว่าแอดมินตัดสิน
            'done' => (clone $closed)->where(fn ($q) => $q->where('decided_by', 'admin')->orWhereNull('decided_by'))->latest('reviewed_at'),
        };
        $query->with(['item.images', 'photos']);

        return Inertia::render('Admin/Proofs/Index', [
            'tab' => $tab,
            'pendingCount' => ProofRequest::where('status', ProofRequest::PENDING)->count(),
            'aiCount' => (clone $closed)->where('decided_by', 'ai')->count(),
            'proofs' => $query->limit(100)->get()->map(fn (ProofRequest $p) => [
                ...$p->serialize(),
                'item_name' => $p->item?->name,
                'cover_image' => $p->item?->images->first()?->path,
                'seller' => $this->alias($p),
                ...$this->ai($p),
                'own' => $p->seller_id === auth()->id(),
            ]),
        ]);
    }

    public function show(ProofRequest $proof): Response
    {
        abort_if($proof->status === ProofRequest::DRAFT, 404);
        $proof->load(['photos', 'item.images', 'item.itemType', 'item.defects']);
        $item = $proof->item;

        return Inertia::render('Admin/Proofs/Show', [
            'proof' => [
                ...$proof->serialize(),
                'score_detail' => $proof->score_detail ?? [],
                'match_label' => $proof->match_label,
                ...$this->ai($proof),
                'reviewable' => $proof->reviewable(),
                'can_retry_ai' => $this->canRetryAi($proof),
                'reject_reason' => $proof->reject_reason,
            ],
            'item' => [
                'id' => $item->id,
                'name' => $item->name,
                'price' => $item->price,
                'item_type' => $item->itemType?->name,
                'condition' => $item->condition,
                'description' => $item->description,
                'defects' => $item->defects->map(fn ($d) => trim($d->description.($d->position ? " ({$d->position})" : ''))),
                'images' => $item->images->map->only(['id', 'path', 'angle']),
            ],
            'seller' => $this->alias($proof),
            'own' => $proof->seller_id === auth()->id(),
            'reasons' => ProofRequest::REASONS,
            'passMark' => ProofScorer::PASS_MARK,
            'queue' => ProofRequest::where('status', ProofRequest::PENDING)->count(),
        ]);
    }

    public function decide(Request $request, ProofRequest $proof): RedirectResponse
    {
        abort_if($proof->seller_id === $request->user()->id, 403, 'ตรวจคำขอของตัวเองไม่ได้');

        $data = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'match_label' => ['required', 'in:yes,unsure,no'],
            'reject_reason' => ['nullable', 'required_if:decision,reject', Rule::in(array_keys(ProofRequest::REASONS))],
            'note' => ['nullable', 'string', 'max:500'],
        ], [
            'match_label.required' => 'เลือกก่อนว่าของในรูปตรงกับประกาศไหม',
            'reject_reason.required_if' => 'เลือกเหตุผลที่ตีกลับ',
        ]);
        $approve = $data['decision'] === 'approve';

        $done = DB::transaction(function () use ($proof, $data, $approve, $request) {
            // แอดมินสองคนตัดสินพร้อมกัน ให้มีผลเพียงคนแรก
            $locked = ProofRequest::whereKey($proof->id)->lockForUpdate()->first();
            if (! $locked->reviewable()) {
                return false;
            }
            $overturned = $locked->status !== ProofRequest::PENDING
                && $locked->status !== ($approve ? ProofRequest::APPROVED : ProofRequest::REJECTED);
            $confirmed = $locked->status !== ProofRequest::PENDING && ! $overturned;
            $locked->update([
                'status' => $approve ? ProofRequest::APPROVED : ProofRequest::REJECTED,
                'reviewer_id' => $request->user()->id,
                'reviewed_at' => now(),
                'decided_by' => 'admin',
                'match_label' => $data['match_label'],
                'reject_reason' => $approve ? null : $data['reject_reason'],
                'note' => $data['note'] ?? null,
            ]);
            $locked->item->setProof($approve ? Item::PROOF_VERIFIED : Item::PROOF_REJECTED, $locked->score);

            return $overturned ? 'overturned' : ($confirmed ? 'confirmed' : 'decided');
        });

        if (! $done) {
            return redirect()->route('admin.proofs.index')->with('error', 'คำขอนี้ถูกตัดสินหรือถอนไปแล้ว');
        }

        $item = $proof->item;
        // แอดมินยืนยันตามที่ AI ตัดสิน ผู้ขายรู้ผลนี้แล้ว ไม่ต้องแจ้งซ้ำ
        $done === 'confirmed' || $proof->seller->notify(new AppNotice('alert', $approve ? 'shield' : 'alert',
            ($done === 'overturned' ? 'ทีมงานเปลี่ยนผลตรวจ' : 'ผลตรวจ').": {$item->name} ".($approve ? 'ผ่าน' : 'ไม่ผ่าน'),
            $approve ? "ได้รับป้ายพิสูจน์แล้ว {$proof->score}%" : ProofRequest::REASONS[$data['reject_reason']].' · ถ่ายใหม่แล้วส่งอีกครั้งได้',
            route('proofs.show', $item, false)));

        $next = ProofRequest::where('status', ProofRequest::PENDING)
            ->where('seller_id', '!=', $request->user()->id)->oldest('submitted_at')->first();

        return ($next ? redirect()->route('admin.proofs.show', $next) : redirect()->route('admin.proofs.index'))
            ->with('success', $proof->number().($approve ? ' อนุมัติแล้ว' : ' ตีกลับแล้ว'));
    }

    /** สั่ง AI ตรวจ เมื่อรอบก่อนเรียกไม่ติด หรือผู้ขายปิดหน้าไปก่อน AI เริ่ม */
    public function retryAi(ProofRequest $proof, AiProofJudge $judge): RedirectResponse
    {
        abort_unless($this->canRetryAi($proof), 409, 'สั่งตรวจใหม่ไม่ได้แล้ว');
        if (! $judge->run($proof, $proof->ai_status)) {
            return redirect()->route('admin.proofs.show', $proof)->with('success', 'AI กำลังตรวจคำขอนี้อยู่แล้ว');
        }
        $proof->refresh();

        return redirect()->route('admin.proofs.show', $proof)->with(...($proof->ai_status === 'failed'
            ? ['error', 'ยังเรียก AI ไม่สำเร็จ ลองใหม่ภายหลัง หรือตัดสินเองได้เลย']
            : ['success', 'AI ตรวจเสร็จแล้ว']));
    }

    private function canRetryAi(ProofRequest $proof): bool
    {
        return GeminiProofReviewer::enabled() && $proof->status === ProofRequest::PENDING && in_array($proof->ai_status, ['failed', 'queued'], true);
    }

    private function ai(ProofRequest $p): array
    {
        return ['ai_decision' => $p->ai_decision, 'ai_confidence' => $p->ai_confidence, 'ai_reason' => $p->ai_reason];
    }

    /** ผู้ตรวจเห็นเพียงนามแฝง เพื่อไม่ให้ลำเอียง */
    private function alias(ProofRequest $proof): string
    {
        return 'ผู้ขาย #S-'.$proof->seller_id;
    }
}
