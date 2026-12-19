<?php

namespace App\Http\Controllers;

use App\Models\CaptureSession;
use App\Models\HandoffToken;
use App\Models\Item;
use App\Models\ProofPhoto;
use App\Models\ProofRequest;
use App\Services\Codes;
use App\Services\StockVerifier;
use App\Support\Angles;
use App\Support\Anon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

/** ฝั่งผู้ขาย: S2 แนะนำ → S4 กล้อง → S5 ตรวจก่อนส่ง */
class ProofController extends Controller
{
    /** S2 */
    public function intro(Request $request, Item $item): Response
    {
        $this->authorizeOwner($item);
        $item->load('images');

        $latest = $item->proofRequests()->latest('id')->first();

        return Inertia::render('Proof/Intro', [
            'item' => [
                'id' => $item->id,
                'name' => $item->name,
                'cover' => $item->images->first()?->path,
                'proof_status' => $item->proof_status,
                'proof_confidence' => $item->proof_confidence,
                'can_start' => $item->canStartProof(),
            ],
            'latestRequest' => $latest ? $this->sellerView($latest) : null,
            'justListed' => $request->session()->get('listed'),
        ]);
    }

    /** ติ๊กยืนยันการครอบครอง → สร้าง/ใช้ draft แล้วไปหน้ากล้อง (desktop จะได้หน้า QR) */
    public function start(Request $request, Item $item): RedirectResponse
    {
        $this->authorizeOwner($item);
        $request->validate(['confirm' => ['accepted']], ['confirm.accepted' => 'ติ๊กยืนยันก่อนเริ่มพิสูจน์']);

        $draft = $this->currentDraft($item);

        // ถูกแบน หรือสินค้าถูกซ่อนจาก Flag → พิสูจน์ใหม่ไม่ได้
        if ($request->user()->isBanned() || $item->status === Item::STATUS_HIDDEN) {
            return redirect()->route('items.proof.intro', $item)
                ->with('error', $request->user()->isBanned()
                    ? $request->user()->standingNotice()
                    : 'สินค้านี้ถูกซ่อนเพราะ Flag ที่ Supervisor ยืนยันแล้ว พิสูจน์ใหม่ไม่ได้');
        }

        if (! $draft) {
            if (! $item->canStartProof()) {
                return redirect()->route('items.proof.intro', $item)
                    ->with('error', 'สินค้านี้ส่งพิสูจน์แล้ว · รอผล หรือผ่านแล้ว');
            }

            $draft = $this->newDraft($item);
        }

        $draft->update(['seller_confirmed_at' => now()]);

        return redirect()->route('items.proof.capture', $item);
    }

    /** S4 กล้อง (middleware mobile) */
    public function capture(Item $item): Response|RedirectResponse
    {
        $this->authorizeOwner($item);

        $draft = $this->currentDraft($item);
        if (! $draft || ! $draft->seller_confirmed_at) {
            return redirect()->route('items.proof.intro', $item)->with('error', 'กดเริ่มพิสูจน์ก่อน');
        }

        // รหัสหมดอายุ → ออกรหัสใหม่ (ใช้ครั้งเดียว) และรูปที่ถ่ายด้วยรหัสเก่าใช้ไม่ได้
        if ($draft->codeExpired()) {
            $this->deletePhotos($draft);
            $draft->update([
                'code' => Codes::proofCode(),
                'code_issued_at' => now(),
                'code_expires_at' => now()->addMinutes(ProofRequest::CODE_TTL_MINUTES),
            ]);
        }

        [, $token] = CaptureSession::issue(auth()->user(), $draft);

        return Inertia::render('Proof/Camera', [
            'mode' => 'proof',
            'heading' => 'PROOF',
            'itemName' => $item->name,
            'code' => $draft->code,
            'deadline' => $draft->code_expires_at->toISOString(),
            'deadlineLabel' => 'หมดอายุใน',
            'uploadUrl' => route('capture.store', $token),
            'angles' => Angles::describe($draft->allowedAngles(), $draft->requiredAngles()),
            'photos' => $this->photoMap($draft),
            'doneUrl' => route('items.proof.review', $item),
            'submitUrl' => null,
            'closeUrl' => route('items.proof.intro', $item),
            'renewUrl' => route('items.proof.capture', $item),
            'requirements' => null,
            'resize' => self::resizeLimits(),
        ]);
    }

    /** S5 ตรวจก่อนส่ง / timeline หลังส่ง */
    public function review(Item $item): Response|RedirectResponse
    {
        $this->authorizeOwner($item);

        $req = $this->currentDraft($item) ?? $item->proofRequests()->latest('id')->first();
        if (! $req) {
            return redirect()->route('items.proof.intro', $item);
        }

        $photos = $req->photos()->get();
        $checks = $this->checks($req, $photos);

        return Inertia::render('Proof/Review', [
            'item' => ['id' => $item->id, 'name' => $item->name],
            'request' => $this->sellerView($req) + [
                'code' => $req->code,
                'submitted_at' => $req->submitted_at?->toISOString(),
            ],
            'angles' => Angles::describe($req->allowedAngles(), $req->requiredAngles()),
            'photos' => $this->photoMap($req),
            'checks' => $checks,
            'complete' => $checks['all_angles'] && $checks['watermark'],
            'sellerCode' => Anon::sellerCode($item->user_id),
        ]);
    }

    /**
     * สิ่งที่ผู้ขายเห็นของคำขอ — ผลจริงซ่อนไว้จนกว่าจะถึงรอบปล่อยผล
     * ไม่ส่งคะแนนอัตโนมัติ / ปัจจัย / เหตุผลที่ถูกสุ่มตรวจ (กันลองผิดลองถูกกับระบบ)
     */
    private function sellerView(ProofRequest $req): array
    {
        $status = $req->sellerStatus();
        $released = ! in_array($status, ['draft', 'waiting'], true);

        return [
            'label' => $req->label(),
            'status' => $status,
            'released_at' => $released ? ($req->released_at ?? $req->reviewed_at)?->toISOString() : null,
            'confidence' => $status === ProofRequest::STATUS_APPROVED ? $req->confidence : null,
            'reason' => $released ? $req->reasonLabel() : null,
            'admin_note' => $released && $status !== ProofRequest::STATUS_APPROVED ? $req->admin_note : null,
            'release_times' => config('proofstock.verifier.release_times'),
        ];
    }

    public function submit(Item $item, StockVerifier $verifier): RedirectResponse
    {
        $this->authorizeOwner($item);

        $draft = $this->currentDraft($item);
        abort_unless($draft, 404);

        $checks = $this->checks($draft, $draft->photos()->get());
        if (! $checks['all_angles'] || ! $checks['watermark'] || ! $checks['in_window']) {
            return back()->with('error', 'ต้องถ่ายสดด้านหน้าและด้านหลัง (และรูปตำหนิถ้ามี) ด้วยรหัสปัจจุบันก่อนส่ง');
        }

        DB::transaction(function () use ($draft, $item) {
            $draft->update(['status' => ProofRequest::STATUS_SUBMITTED, 'submitted_at' => now()]);
            $item->update(['proof_status' => Item::PROOF_PENDING]);
        });

        // ระบบตรวจตามกฎ + ให้คะแนน แล้วตัดสินเองหรือส่งให้ Stock Verifier (ผลยังไม่แจ้งทันที)
        $verifier->onSubmit($draft);

        return redirect()->route('items.proof.review', $item)->with('success', 'ส่งแล้ว ระบบจะแจ้งผลภายใน 1-2 วัน');
    }

    /** QR จากคอมพิวเตอร์ → มือถือ: token ใช้ครั้งเดียว อายุ 10 นาที */
    public function handoff(Request $request, Item $item): RedirectResponse
    {
        $plain = (string) $request->query('t', '');

        $token = DB::transaction(function () use ($plain, $item) {
            $token = HandoffToken::where('token_hash', hash('sha256', $plain))
                ->lockForUpdate()
                ->first();

            if (! $token || $token->item_id !== $item->id || $token->used_at || $token->expires_at->isPast()) {
                return null;
            }

            $token->update(['used_at' => now()]);

            return $token;
        });

        abort_unless($token, 410, 'QR นี้หมดอายุหรือถูกใช้แล้ว · สร้าง QR ใหม่จากคอมพิวเตอร์');

        if (Auth::id() !== $token->user_id) {
            Auth::loginUsingId($token->user_id);
            $request->session()->regenerate();
        }

        return redirect($token->target_path);
    }

    private function authorizeOwner(Item $item): void
    {
        abort_unless(auth()->id() === $item->user_id, 403);
    }

    private function currentDraft(Item $item): ?ProofRequest
    {
        return $item->proofRequests()->where('status', ProofRequest::STATUS_DRAFT)->latest('id')->first();
    }

    private function newDraft(Item $item): ProofRequest
    {
        return ProofRequest::create([
            'item_id' => $item->id,
            'seller_id' => $item->user_id,
            'code' => Codes::proofCode(),
            'code_issued_at' => now(),
            'code_expires_at' => now()->addMinutes(ProofRequest::CODE_TTL_MINUTES),
            'status' => ProofRequest::STATUS_DRAFT,
        ]);
    }

    private function deletePhotos(ProofRequest $req): void
    {
        foreach ($req->photos as $p) {
            Storage::delete($p->path);
            $p->delete();
        }
    }

    /** @return array<string, array{url: string, captured_at: string, code: string}> */
    public static function photoMap(ProofRequest|\App\Models\Challenge $owner): array
    {
        return $owner->photos()->get()->mapWithKeys(fn (ProofPhoto $p) => [
            $p->angle => [
                'url' => route('proof-photos.show', ['photo' => $p->id, 'v' => substr($p->sha256, 0, 8)]),
                'captured_at' => $p->captured_at->toISOString(),
                'code' => $p->watermark_code,
            ],
        ])->all();
    }

    /** ย่อรูปในเบราว์เซอร์ก่อนอัปโหลด (ด้านยาว px, ขนาดไฟล์ KB) */
    public static function resizeLimits(): array
    {
        return [
            'max_side' => (int) config('proofstock.proof_photos.upload_max_side', 1600),
            'max_kb' => (int) config('proofstock.proof_photos.upload_max_kb', 1024),
        ];
    }

    /** @return array<string, bool> */
    private function checks(ProofRequest $req, $photos): array
    {
        return [
            'in_app' => $photos->isNotEmpty(),
            // 2–6 รูป: ต้องมีมุมที่บังคับครบ ที่เหลือเลือกถ่ายเพิ่มได้
            'all_angles' => collect($req->requiredAngles())->every(fn ($a) => $photos->contains('angle', $a))
                && $photos->count() >= (int) config('proofstock.proof_photos.min', 2)
                && $photos->count() <= (int) config('proofstock.proof_photos.max', 6),
            'watermark' => $photos->isNotEmpty() && $photos->every(fn ($p) => hash_equals($req->code, $p->watermark_code)),
            'in_window' => $photos->isNotEmpty() && $photos->every(
                fn ($p) => $p->captured_at->betweenIncluded($req->code_issued_at, $req->code_expires_at)
            ),
            'gps_stripped' => true, // server re-encode ทุกรูป → ไม่มี EXIF/GPS
        ];
    }
}
