<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\Item;
use App\Services\ChallengeService;
use App\Support\Angles;
use App\Support\Anon;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** ฝั่งผู้ซื้อ: B2 ส่งชาเลนจ์ → B3 รอผล / B4 ผล (เห็นเฉพาะคนกด) */
class ChallengeController extends Controller
{
    public function store(Item $item, ChallengeService $service): RedirectResponse
    {
        $challenge = $service->create($item, auth()->user());

        return redirect()->route('challenges.show', $challenge)->with('challenge_sent', true);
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

        return Inertia::render('Challenges/Show', [
            'challenge' => [
                'id' => $challenge->id,
                'label' => $challenge->label(),
                'status' => $challenge->status,
                'created_at' => $challenge->created_at->toISOString(),
                'expires_at' => $challenge->expires_at->toISOString(),
                'responded_at' => $challenge->responded_at?->toISOString(),
                'result_visible_until' => $challenge->result_visible_until?->toISOString(),
                'commitment_short' => $challenge->shortCommitment(),
                'commitment_hash' => $challenge->commitment_hash,
                // เปิดเผยโจทย์หลังได้ผลเท่านั้น (ให้ตรวจได้ว่าไม่มีใครแก้โจทย์ระหว่างทาง)
                'revealed' => $resolved && $challenge->status !== Challenge::STATUS_EXPIRED ? [
                    'code' => $challenge->code,
                    'angles' => Angles::describe($challenge->angles),
                    'tilt' => $challenge->tilt,
                    'salt' => $challenge->salt,
                    'commitment_ok' => $challenge->commitmentMatches(),
                ] : null,
                'checks' => in_array($challenge->status, [Challenge::STATUS_PASSED, Challenge::STATUS_FAILED], true)
                    ? $service->checks($challenge) : null,
                // รูปที่ผู้ขายถ่ายตอบ (เรียงตามมุมที่โจทย์สั่ง) — ไม่ส่ง path ไฟล์ ใช้ลิงก์ที่ตรวจสิทธิ์
                'photos' => ProofPhotoController::buyerMayView($challenge, auth()->id())
                    ? $challenge->photos()->get()
                        ->sortBy(fn ($p) => array_search($p->angle, $challenge->angles, true))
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
                'available' => $item && $item->status === Item::STATUS_AVAILABLE && ! $item->trashed(),
            ],
            'justSent' => (bool) session('challenge_sent'),
            'responseHours' => Challenge::RESPONSE_HOURS,
        ]);
    }
}
