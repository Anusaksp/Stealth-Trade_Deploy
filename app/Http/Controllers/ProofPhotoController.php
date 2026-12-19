<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\ProofPhoto;
use App\Models\ProofRequest;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * รูปพิสูจน์/ชาเลนจ์อยู่ใน disk private
 * - เจ้าของสินค้า + Stock Verifier / Supervisor: ดูได้ทุกรูป
 * - ผู้ซื้อที่กดชาเลนจ์: ดูได้เฉพาะรูปคำตอบของชาเลนจ์ตัวเอง ที่มีผลแล้ว และยังไม่เลย 24 ชม.
 *   (รูปผ่านการ re-encode แล้ว → ไม่มี EXIF/GPS · มีลายน้ำรหัส) — ไม่ได้รูปต้นแบบของคำขอพิสูจน์
 */
class ProofPhotoController extends Controller
{
    public function show(ProofPhoto $photo): StreamedResponse
    {
        $user = auth()->user();
        $owner = $photo->photoable;
        abort_unless($owner instanceof ProofRequest || $owner instanceof Challenge, 404);

        $isSeller = $owner->item && $owner->item->user_id === $user->id;
        abort_unless($isSeller || $user->canReviewProofs() || self::buyerMayView($owner, $user->id), 403);
        abort_unless(Storage::exists($photo->path), 404);

        return Storage::response($photo->path, null, [
            'Content-Type' => 'image/jpeg',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public static function buyerMayView(ProofRequest|Challenge $owner, int $userId): bool
    {
        return $owner instanceof Challenge
            && $owner->buyer_id === $userId
            && (
                // ผู้ขายตอบแล้ว รอผู้ซื้อดูรูปแล้วตัดสิน
                $owner->status === Challenge::STATUS_ANSWERED
                || (in_array($owner->status, [Challenge::STATUS_PASSED, Challenge::STATUS_FAILED], true)
                    && $owner->result_visible_until?->isFuture())
            );
    }
}
