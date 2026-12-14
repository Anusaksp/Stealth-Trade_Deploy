<?php

namespace App\Http\Controllers;

use App\Models\CaptureSession;
use App\Models\Challenge;
use App\Models\Item;
use App\Services\ChallengeService;
use App\Support\Angles;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** ฝั่งผู้ขาย: C1 ได้รับชาเลนจ์ → C2 กล้องตอบ — ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" เสมอ (ไม่ส่ง buyer_id) */
class SellerChallengeController extends Controller
{
    public function show(Challenge $challenge): Response
    {
        $this->authorizeSeller($challenge);
        $challenge->load('item');

        auth()->user()->unreadNotifications()
            ->where('data', 'like', '%"challenge_id":'.$challenge->id.',%')
            ->update(['read_at' => now()]);

        return Inertia::render('Seller/Challenges/Show', [
            'challenge' => [
                'id' => $challenge->id,
                'label' => $challenge->label(),
                'status' => $challenge->status,
                'from' => 'ผู้ซื้อนิรนาม',
                'code' => $challenge->code,
                'angles' => Angles::describe($challenge->angles),
                'tilt' => $challenge->tilt,
                'expires_at' => $challenge->expires_at->toISOString(),
                'responded_at' => $challenge->responded_at?->toISOString(),
                'photos_taken' => $challenge->photos()->count(),
            ],
            'item' => [
                'id' => $challenge->item?->id,
                'name' => $challenge->item?->name,
                'missed_challenges' => $challenge->item?->missed_challenges ?? 0,
            ],
            'maxMissed' => Item::MAX_MISSED_CHALLENGES,
            'responseHours' => Challenge::RESPONSE_HOURS,
        ]);
    }

    /** C2 (middleware mobile) */
    public function capture(Challenge $challenge): Response|RedirectResponse
    {
        $this->authorizeSeller($challenge);

        if (! $challenge->isPending() || $challenge->expires_at->isPast()) {
            return redirect()->route('seller.challenges.show', $challenge)->with('error', 'ชาเลนจ์นี้ปิดแล้ว');
        }

        [, $token] = CaptureSession::issue(auth()->user(), $challenge);

        return Inertia::render('Proof/Camera', [
            'mode' => 'challenge',
            'heading' => 'CHALLENGE #'.$challenge->label(),
            'itemName' => $challenge->item?->name,
            'code' => $challenge->code,
            'deadline' => $challenge->expires_at->toISOString(),
            'deadlineLabel' => 'เหลือเวลา',
            'uploadUrl' => route('capture.store', $token),
            'angles' => Angles::describe($challenge->angles),
            'photos' => ProofController::photoMap($challenge),
            'doneUrl' => null,
            'submitUrl' => route('seller.challenges.submit', $challenge),
            'closeUrl' => route('seller.challenges.show', $challenge),
            'renewUrl' => route('seller.challenges.capture', $challenge),
            'requirements' => 'เอียงสินค้าประมาณ '.$challenge->tilt.'°',
        ]);
    }

    public function submit(Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        $this->authorizeSeller($challenge);

        if (! $challenge->isPending()) {
            return redirect()->route('seller.challenges.show', $challenge)->with('error', 'ชาเลนจ์นี้ปิดแล้ว');
        }
        if ($challenge->expires_at->isPast()) {
            return redirect()->route('seller.challenges.show', $challenge)->with('error', 'หมดเวลาตอบชาเลนจ์แล้ว');
        }

        $photos = $challenge->photos()->pluck('angle');
        $missing = collect($challenge->angles)->diff($photos);
        if ($missing->isNotEmpty()) {
            return back()->with('error', 'ยังถ่ายไม่ครบทุกมุมที่โจทย์สั่ง');
        }

        $service->resolve($challenge);

        return redirect()->route('seller.challenges.show', $challenge)->with('success', 'ส่งคำตอบแล้ว · ผลแจ้งผู้ซื้อที่กดคนเดียว');
    }

    /** "สินค้าไม่อยู่แล้ว · ปิดประกาศ" — ไม่ลดคะแนน */
    public function withdraw(Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        $this->authorizeSeller($challenge);
        abort_unless($challenge->isPending(), 409);

        $service->withdrawItem($challenge->item);

        return redirect()->route('account.items')->with('success', 'ปิดประกาศแล้ว');
    }

    private function authorizeSeller(Challenge $challenge): void
    {
        abort_unless(
            $challenge->seller_id === auth()->id() && $challenge->item?->user_id === auth()->id(),
            403,
        );
    }
}
