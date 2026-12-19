<?php

namespace App\Http\Controllers\Verifier;

use App\Http\Controllers\Controller;
use App\Http\Controllers\ProofController;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Notifications\StealthNotice;
use App\Services\StockVerifier;
use App\Support\Angles;
use App\Support\Anon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Stock Verifier (คน) — ตรวจเฉพาะ proof ที่ระบบส่งมา (คะแนนต่ำ / ร้านใหม่ / สุ่มตรวจ)
 * เห็นผู้ขายเป็นรหัสนิรนามเท่านั้น (ไม่ส่งชื่อ อีเมล เบอร์ ที่อยู่)
 */
class ProofReviewController extends Controller
{
    public function index(Request $request, StockVerifier $verifier): Response
    {
        $queue = ProofRequest::with(['item.images'])
            ->where('status', ProofRequest::STATUS_SUBMITTED)
            ->orderBy('submitted_at')
            ->get()
            ->map(fn (ProofRequest $r) => $this->summary($r));

        $recent = ProofRequest::with(['item.images'])
            ->whereIn('status', ProofRequest::DECIDED_STATUSES)
            ->latest('reviewed_at')
            ->limit(15)
            ->get()
            ->map(fn (ProofRequest $r) => $this->summary($r));

        // ชาเลนจ์ไม่ผ่าน → ป้ายถูกพักไว้ รอตัดสิน (ไม่ส่งข้อมูลผู้ซื้อ)
        $failed = Challenge::with('item')
            ->where('status', Challenge::STATUS_FAILED)
            ->whereHas('item', fn ($q) => $q->whereNotNull('proof_suspended_at'))
            ->latest('responded_at')
            ->get()
            ->map(fn (Challenge $c) => [
                'id' => $c->id,
                'label' => $c->label(),
                'item_name' => $c->item?->name,
                'seller_code' => Anon::sellerCode($c->seller_id),
                'responded_at' => $c->responded_at?->toISOString(),
                'angles' => Angles::describe($c->angles),
                'photos' => ProofController::photoMap($c),
            ]);

        return Inertia::render('Verifier/Proofs/Index', [
            'queue' => $queue,
            'recent' => $recent,
            'failedChallenges' => $failed,
            'release' => [
                'pending' => $verifier->pendingRelease()->count(),
                'times' => config('proofstock.verifier.release_times'),
                'can_release' => $request->user()->isSupervisor(),
            ],
            'reasons' => $this->reasonLabels(),
        ]);
    }

    public function show(ProofRequest $proofRequest, StockVerifier $verifier): Response
    {
        $proofRequest->load(['item.images', 'item.defects']);
        $item = $proofRequest->item;
        $photos = $proofRequest->photos()->get();

        $listing = $item->images->filter(fn ($i) => $i->angle)->mapWithKeys(fn ($i) => [$i->angle => $i->path]);
        $firstShot = $photos->min('captured_at');

        // คะแนนของคำขอที่รอตรวจคิดใหม่ทุกครั้ง (ประวัติร้านอาจเปลี่ยน) — ที่ตัดสินแล้วใช้ค่าที่บันทึกไว้
        $assessment = $proofRequest->awaitingHuman()
            ? $verifier->assess($proofRequest)
            : ($proofRequest->score_breakdown ?? $verifier->assess($proofRequest));

        return Inertia::render('Verifier/Proofs/Show', [
            'request' => [
                'id' => $proofRequest->id,
                'label' => $proofRequest->label(),
                'status' => $proofRequest->status,
                'code' => $proofRequest->code,
                'code_issued_at' => $proofRequest->code_issued_at->toISOString(),
                'first_captured_at' => $firstShot?->toISOString(),
                'submitted_at' => $proofRequest->submitted_at?->toISOString(),
                'reviewed_at' => $proofRequest->reviewed_at?->toISOString(),
                'released_at' => $proofRequest->released_at?->toISOString(),
                'review_reason' => $proofRequest->review_reason,
                'reason' => $proofRequest->reasonLabel(),
                'admin_note' => $proofRequest->admin_note,
                'confidence' => $proofRequest->confidence,
                'auto_score' => $proofRequest->auto_score,
                'listing_match' => $proofRequest->listing_match,
                'decided_by' => $proofRequest->isDecided() ? ($proofRequest->admin_id ? 'human' : 'system') : null,
            ],
            'assessment' => $assessment,
            'item' => [
                'name' => $item->name,
                'description' => $item->description,
                'no_defects' => $item->no_defects,
                'defects' => $item->defects->map(fn ($d) => ['description' => $d->description, 'position' => $d->position])->values(),
            ],
            'sellerCode' => Anon::sellerCode($proofRequest->seller_id),
            'angles' => Angles::describe($proofRequest->allowedAngles()),
            'listingPhotos' => $listing,
            'proofPhotos' => ProofController::photoMap($proofRequest),
            'photoQuality' => $photos->mapWithKeys(fn ($p) => [$p->angle => $p->quality])->all(),
            'watermark' => [
                'total' => count($proofRequest->allowedAngles()),
                'matched' => $photos->filter(fn ($p) => hash_equals($proofRequest->code, $p->watermark_code))->count(),
                'in_window' => $photos->isNotEmpty() && $photos->every(
                    fn ($p) => $p->captured_at->betweenIncluded($proofRequest->code_issued_at, $proofRequest->code_expires_at)
                ),
            ],
            'options' => [
                'return_reasons' => config('proofstock.return_reasons'),
                'flag_reasons' => config('proofstock.flag_reasons'),
                'override_reasons' => config('proofstock.override_reasons'),
                'match_points' => config('proofstock.confidence.match_points'),
                'cap' => config('proofstock.confidence.cap'),
                'note_threshold' => config('proofstock.verifier.override_note_threshold'),
            ],
        ]);
    }

    public function decide(Request $request, ProofRequest $proofRequest, StockVerifier $verifier): RedirectResponse
    {
        abort_unless($proofRequest->awaitingHuman(), 409, 'คำขอนี้ตรวจไปแล้ว');

        $data = $request->validate([
            'decision' => ['required', 'in:approve,return,flag'],
            'listing_match' => ['required_if:decision,approve', 'nullable', 'in:match,unsure,mismatch'],
            'score' => ['nullable', 'integer', 'min:0', 'max:'.config('proofstock.confidence.cap')],
            'override_reason' => ['nullable', Rule::in(array_keys(config('proofstock.override_reasons')))],
            'reason_code' => [
                'nullable',
                'required_if:decision,return',
                'required_if:decision,flag',
                Rule::in(array_keys($request->input('decision') === 'flag'
                    ? config('proofstock.flag_reasons')
                    : config('proofstock.return_reasons'))),
            ],
            'note' => ['nullable', 'string', 'max:1000', Rule::requiredIf(fn () => $request->input('reason_code') === 'F5')],
        ], [
            'listing_match.required_if' => 'เลือกว่าของในรูปตรงกับประกาศไหม',
            'reason_code.required_if' => 'เลือกเหตุผล',
            'reason_code.in' => 'เหตุผลไม่ตรงกับผลที่เลือก',
            'note.required' => 'Flag แบบ "อื่น ๆ" ต้องพิมพ์เหตุผล',
        ]);

        if ($data['decision'] === 'approve' && ($data['listing_match'] ?? null) === 'mismatch') {
            return back()->withErrors(['listing_match' => 'ของไม่ตรงประกาศ ให้ตีกลับด้วยเหตุผล R4 แทน']);
        }

        $verifier->decide($proofRequest, $request->user(), $data);

        return redirect()->route('verifier.proofs.index')
            ->with('success', 'บันทึกผลแล้ว · ผู้ขายจะเห็นผลในรอบปล่อยผลถัดไป');
    }

    /** Supervisor: ปล่อยผลรอบนี้เลย (ปกติปล่อยเองตอน 09:00 และ 21:00) */
    public function release(StockVerifier $verifier): RedirectResponse
    {
        $count = $verifier->releaseDue();

        return back()->with('success', $count ? "ปล่อยผลแล้ว {$count} รายการ" : 'ไม่มีผลที่รอปล่อย');
    }

    /** ชาเลนจ์ไม่ผ่าน: คืนป้าย หรือ ถอนป้าย */
    public function resolveChallenge(Request $request, Challenge $challenge): RedirectResponse
    {
        $data = $request->validate(['action' => ['required', 'in:restore,revoke']]);
        $item = $challenge->item;
        abort_unless($item, 404);

        if ($data['action'] === 'restore') {
            $item->update(['proof_suspended_at' => null]);
        } else {
            $item->update([
                'proof_status' => Item::PROOF_REVOKED,
                'proof_confidence' => null,
                'proof_suspended_at' => null,
            ]);
            $item->user?->notify(new StealthNotice(
                'proof_revoked',
                'ป้ายพิสูจน์ของ "'.$item->name.'" ถูกถอน · พิสูจน์ใหม่ได้',
                route('items.proof.intro', $item, false),
                null,
                $item->id,
            ));
        }

        return back()->with('success', 'บันทึกแล้ว');
    }

    private function summary(ProofRequest $r): array
    {
        return [
            'id' => $r->id,
            'label' => $r->label(),
            'status' => $r->status,
            'item_name' => $r->item?->name,
            'cover' => $r->item?->images->first()?->path,
            'seller_code' => Anon::sellerCode($r->seller_id),
            'submitted_at' => $r->submitted_at?->toISOString(),
            'reviewed_at' => $r->reviewed_at?->toISOString(),
            'released' => $r->released_at !== null,
            'confidence' => $r->confidence,
            'auto_score' => $r->auto_score,
            'review_reason' => $r->review_reason,
            'reason' => $r->reasonLabel(),
            'decided_by' => $r->isDecided() ? ($r->admin_id ? 'human' : 'system') : null,
        ];
    }

    private function reasonLabels(): array
    {
        return [
            ProofRequest::REVIEW_LOW_SCORE => 'คะแนนต่ำกว่า '.config('proofstock.verifier.human_review_below'),
            ProofRequest::REVIEW_NEW_SELLER => 'ร้านใหม่ ('.config('proofstock.verifier.new_seller_reviews').' proof แรก)',
            ProofRequest::REVIEW_RANDOM => 'สุ่มตรวจ '.config('proofstock.verifier.random_sample_percent').'%',
        ];
    }
}
