<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\HandoffToken;
use App\Models\Item;
use App\Models\ProofRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * หน้า QR บนคอม (Proof/OpenOnMobile) เช็กความคืบหน้าจากมือถือ
 * ส่งแค่สถานะ/จำนวนรูป — ไม่มีรูป ไม่มีรหัส ไม่มีข้อมูลอีกฝ่าย
 */
class HandoffStatusController extends Controller
{
    public function challenge(Request $request, Challenge $challenge): JsonResponse
    {
        abort_unless($request->user()->id === $challenge->seller_id, 403);

        $done = $challenge->status !== Challenge::STATUS_PENDING;

        return response()->json([
            'scanned' => $this->scanned($request),
            'taken' => $challenge->photos()->count(),
            'total' => count($challenge->angles ?? []),
            'done' => $done,
            'redirect' => route('seller.challenges.show', $challenge, false),
        ]);
    }

    public function proof(Request $request, Item $item): JsonResponse
    {
        abort_unless($request->user()->id === $item->user_id, 403);

        $draft = $item->proofRequests()->where('status', ProofRequest::STATUS_DRAFT)->latest('id')->first();
        // นับเฉพาะมุมที่บังคับ (ที่เหลือเลือกถ่ายเพิ่มได้)
        $required = $draft ? $draft->requiredAngles() : ProofRequest::requiredAnglesFor($item);
        $taken = $draft ? $draft->photos()->whereIn('angle', $required)->count() : 0;
        $total = count($required);

        // เสร็จเมื่อถ่ายครบทุกมุม (ไปตรวจ/ส่งต่อบนคอมได้) หรือส่งให้แอดมินจากมือถือไปแล้ว
        $submitted = ! $draft && $item->proofRequests()->where('status', '!=', ProofRequest::STATUS_DRAFT)
            ->where('submitted_at', '>=', $this->issuedAt($request) ?? now()->subMinutes(HandoffToken::TTL_MINUTES * 3))
            ->exists();

        return response()->json([
            'scanned' => $this->scanned($request),
            'taken' => $taken,
            'total' => $total,
            'done' => $submitted || ($draft && $total > 0 && $taken >= $total),
            'submitted' => $submitted,
            'redirect' => route('items.proof.review', $item, false),
        ]);
    }

    private function token(Request $request): ?HandoffToken
    {
        $id = (int) $request->query('h');

        return $id ? HandoffToken::where('user_id', $request->user()->id)->find($id) : null;
    }

    private function scanned(Request $request): bool
    {
        return (bool) $this->token($request)?->used_at;
    }

    private function issuedAt(Request $request)
    {
        return $this->token($request)?->created_at;
    }
}
