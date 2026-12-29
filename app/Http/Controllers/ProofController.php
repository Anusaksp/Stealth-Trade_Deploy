<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Concerns\CapturesPhotos;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ProofPhoto;
use App\Models\ProofRequest;
use App\Models\User;
use App\Services\AiProofJudge;
use App\Services\GeminiProofReviewer;
use App\Services\ProofScorer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** ฝั่งผู้ขาย: ถ่ายรูปพิสูจน์สินค้าและติดตามผล */
class ProofController extends Controller
{
    use CapturesPhotos;

    public function show(Item $item): Response
    {
        $this->own($item);
        $latest = $item->proofRequests()->where('status', '!=', ProofRequest::DRAFT)->latest('id')->with('photos')->first();
        // แก้สาระสำคัญของสินค้าหลังพิสูจน์แล้ว ผลเดิมใช้ไม่ได้ ให้เริ่มใหม่
        $proof = $item->proof_status === Item::PROOF_NONE ? null : $latest;

        return Inertia::render('Proof/Show', [
            'item' => $item->load(['images', 'itemType', 'user.profile'])->card(),
            'proof' => $proof?->serialize(),
            'aiEnabled' => GeminiProofReviewer::enabled(),
            'canAppeal' => $proof && $proof->status === ProofRequest::REJECTED && ! $proof->appealed_at
                && $item->status !== Item::STATUS_SOLD && $proof->isLiveAiDecision(),
        ]);
    }

    public function camera(Item $item): Response|RedirectResponse
    {
        $this->own($item);
        if ($item->status === Item::STATUS_SOLD || in_array($item->proof_status, [Item::PROOF_PENDING, Item::PROOF_VERIFIED], true)) {
            return redirect()->route('proofs.show', $item);
        }

        $proof = $this->draft($item);
        if (! $proof->hasLiveCode()) {
            $proof->issueCode();
        }

        return Inertia::render('Proof/Camera', [
            'title' => $item->name,
            'label' => 'PROOF',
            'shots' => [
                ['key' => 'front', 'label' => 'ด้านหน้า', 'short' => 'หน้า', 'required' => true],
                ['key' => 'back', 'label' => 'ด้านหลัง', 'short' => 'หลัง', 'required' => true],
                ['key' => 'left', 'label' => 'ด้านซ้าย', 'short' => 'ซ้าย', 'required' => true],
                ['key' => 'right', 'label' => 'ด้านขวา', 'short' => 'ขวา', 'required' => true],
                ['key' => 'top', 'label' => 'ด้านบน', 'short' => 'บน', 'required' => false],
                ['key' => 'bottom', 'label' => 'ด้านล่าง', 'short' => 'ล่าง', 'required' => false],
            ],
            'state' => $this->captureState($proof),
            'urls' => [
                'code' => route('proofs.code', $item, false),
                'upload' => route('proofs.upload', $item, false),
                'submit' => route('proofs.submit', $item, false),
                'exit' => route('proofs.show', $item, false),
            ],
            'submitLabel' => 'ส่งตรวจ',
        ]);
    }

    public function code(Item $item): JsonResponse
    {
        $this->own($item);

        return $this->renewCode($this->draft($item));
    }

    public function upload(Request $request, Item $item): JsonResponse
    {
        $this->own($item);

        return $this->savePhoto($request, $this->draft($item), ProofRequest::ALL_ANGLES);
    }

    public function submit(Item $item, ProofScorer $scorer, AiProofJudge $judge): RedirectResponse
    {
        $this->own($item);
        abort_if($item->status === Item::STATUS_SOLD, 422, 'สินค้าขายแล้ว');
        $proof = $this->draft($item)->load(['photos', 'item.images']);

        if (array_diff(ProofRequest::ANGLES, $proof->photos->pluck('angle')->all())) {
            return back()->with('error', 'ต้องถ่ายหน้า หลัง ซ้าย ขวา ให้ครบก่อนส่ง');
        }

        // รูปบน/ล่างไม่บังคับ ใบที่ค้างจากรหัสเก่าจึงตัดทิ้ง ไม่ให้ทำให้ทั้งคำขอดูผิด
        foreach ($proof->photos->whereIn('angle', ProofRequest::EXTRA_ANGLES)->where('code', '!=', $proof->code) as $stale) {
            Storage::delete($stale->path);
            $stale->delete();
        }
        $proof->load('photos');

        [$score, $detail] = $scorer->score($proof);
        $proof->update([
            'status' => ProofRequest::PENDING,
            'score' => $score,
            'score_detail' => $detail,
            'submitted_at' => now(),
            'ai_status' => GeminiProofReviewer::allows($proof) ? 'queued' : null,
            'ai_decision' => null, 'ai_confidence' => null, 'ai_reason' => null, 'ai_reviewed_at' => null,
            'decided_by' => null, 'appealed_at' => null, 'reviewed_at' => null, 'reject_reason' => null, 'note' => null,
            'admin_score' => null, 'admin_score_detail' => null, 'admin_score_note' => null, 'admin_score_by' => null, 'admin_score_at' => null,
        ]);
        $item->setProof(Item::PROOF_PENDING);

        if (! $proof->ai_status) {
            $judge->handToAdmin($proof);
        }

        return redirect()->route('proofs.show', $item);
    }

    /**
     * หน้าผลเรียก endpoint นี้หลังส่งรูป จึงไม่ต้องมี queue worker บนโฮสต์
     * ถ้าผู้ขายปิดหน้าไปก่อน คำขอยังอยู่ในคิวแอดมินตามปกติ
     */
    public function aiReview(Item $item, AiProofJudge $judge): JsonResponse
    {
        $this->own($item);
        $proof = $item->proofRequests()->where('status', ProofRequest::PENDING)->latest('id')->first();

        return response()->json(['done' => $proof && $judge->run($proof, 'queued')]);
    }

    /** หน้าผู้ขายและแอดมินถามเป็นระยะว่า AI ทำถึงไหนแล้ว */
    public function aiStatus(ProofRequest $proof, AiProofJudge $judge): JsonResponse
    {
        abort_unless(collect([auth('web')->user(), auth('admin')->user()])->filter()->contains(fn (User $u) => $proof->allows($u)), 403);

        // คำขอนี้อาจแทรกก่อนหน้าผลโหลด อย่าให้กินข้อความแจ้งผลที่รอแสดงอยู่
        session()->reflash();

        return response()->json($judge->progress($proof));
    }

    /** ผู้ขายไม่เห็นด้วยกับ AI -> ส่งคำขอเดิมให้แอดมินดู (ครั้งเดียวต่อคำขอ) */
    public function appeal(Item $item, AiProofJudge $judge): RedirectResponse
    {
        $this->own($item);
        $proof = DB::transaction(function () use ($item) {
            $proof = $item->proofRequests()->where('status', ProofRequest::REJECTED)->latest('id')->lockForUpdate()->first();
            if (! $proof?->isLiveAiDecision() || $proof->appealed_at || $item->status === Item::STATUS_SOLD) {
                return null;
            }
            $proof->update([
                'status' => ProofRequest::PENDING, 'appealed_at' => now(),
                'decided_by' => null, 'reviewed_at' => null, 'reject_reason' => null, 'note' => null,
            ]);
            $item->setProof(Item::PROOF_PENDING);

            return $proof;
        });
        if (! $proof) {
            return back()->with('error', 'คำขอนี้ขอตรวจซ้ำไม่ได้แล้ว');
        }
        $judge->handToAdmin($proof);

        return back()->with('success', 'ส่งให้ทีมงานตรวจซ้ำแล้ว');
    }

    /** รูปพิสูจน์ไม่เปิดสาธารณะ: ผู้ขาย แอดมิน หรือคู่ชาเลนจ์เท่านั้น */
    public function photo(ProofPhoto $photo): StreamedResponse
    {
        $target = $photo->photoable;
        // เบราว์เซอร์เดียวอาจล็อกอินทั้งบัญชีร้านและแอดมิน ผ่านถ้าบัญชีใดบัญชีหนึ่งมีสิทธิ์
        $allowed = collect([auth('web')->user(), auth('admin')->user()])->filter()->contains(
            fn (User $user) => $target?->allows($user)
                // ผู้ซื้อเห็นรูปเมื่อผู้ขายกดส่งคำตอบแล้วเท่านั้น
                && ! ($target instanceof Challenge && $target->status !== Challenge::ANSWERED && $target->seller_id !== $user->id)
        );
        abort_unless($allowed, 403);
        abort_unless(Storage::exists($photo->path), 404);

        return Storage::response($photo->path, null, ['Cache-Control' => 'private, max-age=3600']);
    }

    private function own(Item $item): void
    {
        abort_unless($item->user_id === auth()->id(), 403);
    }

    private function draft(Item $item): ProofRequest
    {
        abort_if(in_array($item->proof_status, [Item::PROOF_PENDING, Item::PROOF_VERIFIED], true), 409, 'ส่งคำขอพิสูจน์แล้ว');

        return ProofRequest::firstOrCreate([
            'item_id' => $item->id,
            'seller_id' => $item->user_id,
            'status' => ProofRequest::DRAFT,
        ]);
    }
}
