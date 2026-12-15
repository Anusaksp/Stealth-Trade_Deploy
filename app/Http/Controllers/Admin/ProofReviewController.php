<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\ProofController;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Notifications\StealthNotice;
use App\Support\Angles;
use App\Support\Anon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** A1 — แอดมินเห็นผู้ขายเป็นรหัสนิรนามเท่านั้น (ไม่ส่งชื่อ เบอร์ ที่อยู่) */
class ProofReviewController extends Controller
{
    /** confidence 1–5 ช่อง → % */
    private const CONFIDENCE_STEP = 20;

    public function index(): Response
    {
        $queue = ProofRequest::with(['item.images'])
            ->where('status', ProofRequest::STATUS_SUBMITTED)
            ->orderBy('submitted_at')
            ->get()
            ->map(fn (ProofRequest $r) => $this->summary($r));

        $recent = ProofRequest::with(['item.images'])
            ->whereIn('status', [ProofRequest::STATUS_APPROVED, ProofRequest::STATUS_NEEDS_MORE, ProofRequest::STATUS_REJECTED])
            ->latest('reviewed_at')
            ->limit(10)
            ->get()
            ->map(fn (ProofRequest $r) => $this->summary($r));

        // ชาเลนจ์ไม่ผ่าน → ป้ายถูกพักไว้ รอแอดมินตัดสิน (ไม่ส่งข้อมูลผู้ซื้อ)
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

        return Inertia::render('Admin/Proofs/Index', [
            'queue' => $queue,
            'recent' => $recent,
            'failedChallenges' => $failed,
        ]);
    }

    public function show(ProofRequest $proofRequest): Response
    {
        $proofRequest->load(['item.images', 'item.defects']);
        $item = $proofRequest->item;
        $photos = $proofRequest->photos()->get();

        $listing = $item->images->filter(fn ($i) => $i->angle)->mapWithKeys(fn ($i) => [$i->angle => $i->path]);
        $firstShot = $photos->min('captured_at');

        return Inertia::render('Admin/Proofs/Show', [
            'request' => [
                'id' => $proofRequest->id,
                'label' => $proofRequest->label(),
                'status' => $proofRequest->status,
                'code' => $proofRequest->code,
                'code_issued_at' => $proofRequest->code_issued_at->toISOString(),
                'first_captured_at' => $firstShot?->toISOString(),
                'submitted_at' => $proofRequest->submitted_at?->toISOString(),
                'admin_note' => $proofRequest->admin_note,
                'confidence' => $proofRequest->confidence,
            ],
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
            'watermark' => [
                'total' => count($proofRequest->allowedAngles()),
                'matched' => $photos->filter(fn ($p) => hash_equals($proofRequest->code, $p->watermark_code))->count(),
                'in_window' => $photos->isNotEmpty() && $photos->every(
                    fn ($p) => $p->captured_at->betweenIncluded($proofRequest->code_issued_at, $proofRequest->code_expires_at)
                ),
            ],
        ]);
    }

    public function decide(Request $request, ProofRequest $proofRequest): RedirectResponse
    {
        abort_unless($proofRequest->status === ProofRequest::STATUS_SUBMITTED, 409, 'คำขอนี้ตรวจไปแล้ว');

        $data = $request->validate([
            'decision' => ['required', 'in:approve,needs_more,reject'],
            'confidence' => ['required_if:decision,approve', 'nullable', 'integer', 'min:1', 'max:5'],
            'note' => ['required_if:decision,reject', 'required_if:decision,needs_more', 'nullable', 'string', 'max:1000'],
        ], [
            'note.required_if' => 'ใส่เหตุผล/หมายเหตุถึงผู้ขาย',
            'confidence.required_if' => 'เลือกระดับความมั่นใจ',
        ]);

        $item = $proofRequest->item;

        DB::transaction(function () use ($data, $proofRequest, $item, $request) {
            $percent = $data['decision'] === 'approve' ? (int) $data['confidence'] * self::CONFIDENCE_STEP : null;

            $proofRequest->update([
                'status' => match ($data['decision']) {
                    'approve' => ProofRequest::STATUS_APPROVED,
                    'needs_more' => ProofRequest::STATUS_NEEDS_MORE,
                    'reject' => ProofRequest::STATUS_REJECTED,
                },
                'admin_id' => $request->user()->id,
                'admin_note' => $data['note'] ?? null,
                'confidence' => $percent,
                'reviewed_at' => now(),
            ]);

            $item->update(match ($data['decision']) {
                // อนุมัติ → ได้ป้ายถาวร + ชุดนี้เป็นรูปต้นแบบสำหรับชาเลนจ์
                'approve' => [
                    'proof_status' => Item::PROOF_PROOFED,
                    'proof_confidence' => $percent,
                    'proofed_at' => now(),
                    'proof_suspended_at' => null,
                    'missed_challenges' => 0,
                ],
                'needs_more' => ['proof_status' => Item::PROOF_NEEDS_MORE],
                'reject' => ['proof_status' => Item::PROOF_REJECTED],
            });
        });

        $message = match ($data['decision']) {
            'approve' => '"'.$item->name.'" ผ่านการพิสูจน์แล้ว ได้ป้าย "พิสูจน์แล้ว"',
            'needs_more' => 'แอดมินขอให้ถ่ายสดเพิ่มสำหรับ "'.$item->name.'"',
            'reject' => '"'.$item->name.'" ไม่ผ่านการพิสูจน์',
        };
        $item->user?->notify(new StealthNotice('proof_reviewed', $message, route('items.proof.intro', $item, false), null, $item->id));

        return redirect()->route('admin.proofs.index')->with('success', 'บันทึกผลแล้ว');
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
            'confidence' => $r->confidence,
        ];
    }
}
