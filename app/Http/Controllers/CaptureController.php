<?php

namespace App\Http\Controllers;

use App\Models\CaptureSession;
use App\Models\Challenge;
use App\Models\ProofPhoto;
use App\Models\ProofRequest;
use App\Services\ImageProcessor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * รับเฟรมจากกล้องในแอป → server ฝังลายน้ำรหัส + เวลา server, re-encode (ลบ EXIF/GPS), เก็บ sha256
 * ปฏิเสธ: ไม่มี/หมดอายุ token, ผิด user, มุมไม่อยู่ในโจทย์, มุมซ้ำ (ยกเว้นตั้งใจถ่ายใหม่), ไม่ใช่ภาพ
 */
class CaptureController extends Controller
{
    public const CLIENT_HEADER = 'X-Capture-Client';

    public const CLIENT_VALUE = 'stealth-camera';

    public function store(Request $request, string $token, ImageProcessor $images): JsonResponse
    {
        // กันอัปโหลดตรง: ต้องมาจากหน้า capture ของแอป
        abort_unless($request->header(self::CLIENT_HEADER) === self::CLIENT_VALUE, 403, 'ต้องถ่ายจากกล้องในแอปเท่านั้น');

        $session = CaptureSession::findByToken($token);
        abort_unless($session, 404, 'ไม่พบ session กล้อง');
        abort_unless($session->user_id === $request->user()->id, 403, 'session กล้องนี้ไม่ใช่ของคุณ');
        abort_if($session->expires_at->isPast(), 410, 'session กล้องหมดอายุ · เปิดกล้องใหม่');

        /** @var ProofRequest|Challenge|null $target */
        $target = $session->capturable;
        abort_unless($target, 404);
        $this->ensureOpen($target);

        $data = $request->validate([
            'photo' => ['required', 'file', 'mimetypes:image/jpeg,image/png,image/webp', 'max:10240'],
            'angle' => ['required', 'string', 'in:'.implode(',', $target->allowedAngles())],
            'retake' => ['sometimes', 'boolean'],
        ]);

        $existing = $target->photos()->where('angle', $data['angle'])->first();
        if ($existing && ! $request->boolean('retake')) {
            abort(422, 'ถ่ายมุมนี้แล้ว · แตะรูปเพื่อถ่ายใหม่');
        }

        $capturedAt = now(); // เวลา server — เชื่อถือได้

        try {
            $result = $images->watermark($request->file('photo'), $target->captureCode(), $capturedAt);
        } catch (\Throwable) {
            abort(422, 'ไฟล์ไม่ใช่รูปภาพที่ใช้ได้');
        }

        $dir = $target instanceof Challenge ? 'proofs/challenges/'.$target->id : 'proofs/requests/'.$target->id;
        $path = $dir.'/'.$data['angle'].'-'.Str::random(24).'.jpg';
        Storage::put($path, $result['bytes']);

        if ($existing) {
            Storage::delete($existing->path);
            $existing->delete();
        }

        $photo = $target->photos()->create([
            'angle' => $data['angle'],
            'path' => $path,
            'watermark_code' => $target->captureCode(),
            'captured_at' => $capturedAt,
            'sha256' => $result['sha256'],
            'quality' => $result['quality'],
        ]);

        return response()->json([
            'photo' => [
                'angle' => $photo->angle,
                'url' => route('proof-photos.show', ['photo' => $photo->id, 'v' => substr($photo->sha256, 0, 8)]),
                'captured_at' => $photo->captured_at->toISOString(),
                'code' => $photo->watermark_code,
            ],
            'captured' => $target->photos()->pluck('angle'),
        ], 201);
    }

    private function ensureOpen(ProofRequest|Challenge $target): void
    {
        if ($target instanceof ProofRequest) {
            abort_unless($target->status === ProofRequest::STATUS_DRAFT, 409, 'คำขอนี้ส่งแล้ว');
            abort_if($target->codeExpired(), 410, 'รหัสหมดอายุ · เปิดกล้องใหม่เพื่อรับรหัสใหม่');

            return;
        }

        abort_unless($target->isPending(), 409, 'ชาเลนจ์นี้ปิดแล้ว');
        abort_if($target->expires_at->isPast(), 410, 'ชาเลนจ์หมดเวลาแล้ว');
    }
}
