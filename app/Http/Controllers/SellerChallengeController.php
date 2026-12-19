<?php

namespace App\Http\Controllers;

use App\Models\CaptureSession;
use App\Models\Challenge;
use App\Models\Item;
use App\Services\ChallengeService;
use App\Support\Angles;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** ฝั่งผู้ขาย: C1 ได้รับชาเลนจ์ → C2 กล้องตอบ — ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" เสมอ (ไม่ส่ง buyer_id) */
class SellerChallengeController extends Controller
{
    public function show(Challenge $challenge): Response
    {
        $this->authorizeSeller($challenge);
        // ยังอยู่ในคิว → ยังไม่ส่งให้ผู้ขาย
        abort_if($challenge->status === Challenge::STATUS_QUEUED, 404);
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
                'typed' => $challenge->isTyped(),
                'request_text' => $challenge->request_text,
                'photo_count' => $challenge->photo_count,
                'angles' => Angles::describe($challenge->angles ?? []),
                'tilt' => $challenge->tilt,
                'expires_at' => $challenge->expires_at?->toISOString(),
                'reported_at' => $challenge->reported_at?->toISOString(),
                'report_note' => $challenge->report_note,
                'paused_seconds' => $challenge->paused_seconds,
                'responded_at' => $challenge->responded_at?->toISOString(),
                'photos_taken' => $challenge->photos()->count(),
            ],
            'item' => [
                'id' => $challenge->item?->id,
                'name' => $challenge->item?->name,
                'missed_challenges' => $challenge->item?->missed_challenges ?? 0,
            ],
            // สถิติผู้ซื้อ (ตัวเลขเท่านั้น ไม่มีตัวตน) เช่น "challenge 12 ครั้ง · ซื้อ 3 ครั้ง (25%)"
            'buyerStats' => app(\App\Services\Stats::class)->buyer($challenge->buyer_id),
            'maxMissed' => (int) config('proofstock.challenge.max_missed', Item::MAX_MISSED_CHALLENGES),
            'responseHours' => Challenge::responseHours(),
        ]);
    }

    /** C2 (middleware mobile) */
    public function capture(Challenge $challenge): Response|RedirectResponse
    {
        $this->authorizeSeller($challenge);

        if (! $challenge->isPending() || ! $challenge->expires_at || $challenge->expires_at->isPast()) {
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
            'requirements' => $challenge->isTyped() ? null : 'เอียงสินค้าประมาณ '.$challenge->tilt.'°',
            'requestText' => $challenge->request_text,
            'resize' => ProofController::resizeLimits(),
        ]);
    }

    public function submit(Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        $this->authorizeSeller($challenge);

        if (! $challenge->isPending()) {
            return redirect()->route('seller.challenges.show', $challenge)->with('error', 'ชาเลนจ์นี้ปิดแล้ว');
        }
        if (! $challenge->expires_at || $challenge->expires_at->isPast()) {
            return redirect()->route('seller.challenges.show', $challenge)->with('error', 'หมดเวลาตอบชาเลนจ์แล้ว');
        }

        $photos = $challenge->photos()->pluck('angle');
        $missing = collect($challenge->angles ?? [])->diff($photos);
        if ($missing->isNotEmpty()) {
            return back()->with('error', 'ยังถ่ายไม่ครบทุกรูปที่ผู้ซื้อขอ');
        }

        $service->resolve($challenge);

        return redirect()->route('seller.challenges.show', $challenge)->with('success', 'ส่งคำตอบแล้ว · ผู้ซื้อที่กดจะดูรูปแล้วยืนยันผล');
    }

    /** "รายงานคำขอไม่เหมาะสม" → นาฬิกาหยุด ส่ง Supervisor ตรวจ */
    public function report(Request $request, Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        $this->authorizeSeller($challenge);
        abort_unless($challenge->isTyped(), 409);

        $data = $request->validate(['note' => ['required', 'string', 'min:5', 'max:300']], [
            'note.required' => 'บอกเหตุผลสั้น ๆ ว่าคำขอไม่เหมาะสมตรงไหน',
            'note.min' => 'บอกเหตุผลอย่างน้อย 5 ตัวอักษร',
        ]);
        $service->report($challenge, $data['note']);

        return redirect()->route('seller.challenges.show', $challenge)
            ->with('success', 'ส่งให้ Supervisor ตรวจแล้ว · เวลาหยุดนับระหว่างรอ');
    }

    /** "สินค้าไม่อยู่แล้ว · ปิดประกาศ" — ไม่ลดคะแนน */
    public function withdraw(Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        $this->authorizeSeller($challenge);
        abort_unless(in_array($challenge->status, [Challenge::STATUS_PENDING, Challenge::STATUS_REPORTED], true), 409);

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
