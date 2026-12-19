<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\Item;
use App\Services\ChallengeService;
use App\Support\Angles;
use App\Support\Anon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** ฝั่งผู้ซื้อ: B2 พิมพ์คำขอ → B3 รอผล → ตัดสินว่ารูปตรงคำขอไหม → B4 ผล (เห็นเฉพาะคนกด) */
class ChallengeController extends Controller
{
    public function store(Request $request, Item $item, ChallengeService $service): RedirectResponse
    {
        // สิทธิ์ก่อน (ปุ่มกดไม่ได้ → บอกเหตุผล) แล้วค่อยตรวจคำขอ
        if ($reason = $service->ineligibleReason($item, $request->user())) {
            throw \Illuminate\Validation\ValidationException::withMessages(['challenge' => $reason]);
        }

        $data = $request->validate([
            'request_text' => ['required', 'string', 'max:500'],
            'photo_count' => ['required', 'integer'],
        ], [
            'request_text.required' => 'พิมพ์คำขอว่าอยากให้ผู้ขายถ่ายอะไร',
        ]);

        $challenge = $service->create($item, $request->user(), $data['request_text'], (int) $data['photo_count']);

        return redirect()->route('challenges.show', $challenge)->with('challenge_sent', true);
    }

    /** ผู้ซื้อดูรูปแล้วตัดสินว่าตรงคำขอไหม */
    public function verdict(Request $request, Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        abort_unless($challenge->buyer_id === $request->user()->id, 403);

        $data = $request->validate(['verdict' => ['required', 'in:match,mismatch']]);
        $service->verdict($challenge, $data['verdict'] === 'match');

        return redirect()->route('challenges.show', $challenge);
    }

    public function show(Challenge $challenge, ChallengeService $service): Response
    {
        // เปิดได้เฉพาะผู้ซื้อเจ้าของชาเลนจ์ (ผู้ขาย/คนอื่น → 403)
        abort_unless($challenge->buyer_id === auth()->id(), 403);
        // เลย 24 ชม. → ถือว่าลบแล้ว (job รายชั่วโมงลบไฟล์จริง)
        abort_if($challenge->result_visible_until && $challenge->result_visible_until->isPast(), 404);

        $challenge->load('item.user.profile');
        $item = $challenge->item;
        $resolved = $challenge->isResolved();
        $showChecks = in_array($challenge->status, [
            Challenge::STATUS_ANSWERED, Challenge::STATUS_PASSED, Challenge::STATUS_FAILED,
        ], true);

        return Inertia::render('Challenges/Show', [
            'challenge' => [
                'id' => $challenge->id,
                'label' => $challenge->label(),
                'status' => $challenge->status,
                'typed' => $challenge->isTyped(),
                // คำขอเป็นของผู้ซื้อเอง แสดงได้ตลอด
                'request_text' => $challenge->request_text,
                'photo_count' => $challenge->photo_count,
                'fee_points' => $challenge->fee_points,
                'queue_position' => $service->queuePosition($challenge),
                'paused_seconds' => $challenge->status === Challenge::STATUS_REPORTED ? $challenge->paused_seconds : null,
                'created_at' => $challenge->created_at->toISOString(),
                'expires_at' => $challenge->expires_at?->toISOString(),
                'responded_at' => $challenge->responded_at?->toISOString(),
                'verdict_due_at' => $challenge->verdictDueAt()?->toISOString(),
                'buyer_verdict' => $challenge->buyer_verdict,
                'result_visible_until' => $challenge->result_visible_until?->toISOString(),
                'commitment_short' => $challenge->shortCommitment(),
                'commitment_hash' => $challenge->commitment_hash,
                // เปิดเผยรหัสและ salt หลังผู้ขายตอบ (ให้ตรวจได้ว่าไม่มีใครแก้คำขอระหว่างทาง)
                'revealed' => ($resolved || $challenge->status === Challenge::STATUS_ANSWERED)
                    && $challenge->responded_at ? [
                        'code' => $challenge->code,
                        'angles' => Angles::describe($challenge->angles ?? []),
                        'tilt' => $challenge->tilt,
                        'salt' => $challenge->salt,
                        'commitment_ok' => $challenge->commitmentMatches(),
                    ] : null,
                'checks' => $showChecks && $challenge->responded_at ? $service->checks($challenge) : null,
                // รูปที่ผู้ขายถ่ายตอบ (เรียงตามช่อง) — ไม่ส่ง path ไฟล์ ใช้ลิงก์ที่ตรวจสิทธิ์
                'photos' => ProofPhotoController::buyerMayView($challenge, auth()->id())
                    ? $challenge->photos()->get()
                        ->sortBy(fn ($p) => array_search($p->angle, $challenge->angles ?? [], true))
                        ->map(fn ($p) => [
                            'id' => $p->id,
                            'angle' => $p->angle,
                            'label' => Angles::label($p->angle),
                            'url' => route('proof-photos.show', $p, false),
                            'captured_at' => $p->captured_at?->toISOString(),
                        ])->values()
                    : [],
            ],
            'item' => [
                'id' => $item?->id,
                'name' => $item?->name,
                'seller_name' => Anon::shopName($item?->user),
                'available' => $item && $item->isListed() && ! $item->trashed(),
            ],
            'justSent' => (bool) session('challenge_sent'),
            'responseHours' => Challenge::responseHours(),
            'creditDays' => (int) config('proofstock.challenge.fee_credit_days', 7),
        ]);
    }
}
