<?php

namespace App\Http\Controllers\Concerns;

use App\Support\PhotoStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/** ขั้นตอนถ่ายสดที่เหมือนกันของคำขอพิสูจน์และชาเลนจ์ */
trait CapturesPhotos
{
    /** @param \App\Models\ProofRequest|\App\Models\Challenge $target */
    protected function renewCode($target): JsonResponse
    {
        if (! $target->hasLiveCode()) {
            $target->issueCode();
        }

        return response()->json($this->captureState($target));
    }

    /** @param \App\Models\ProofRequest|\App\Models\Challenge $target */
    protected function savePhoto(Request $request, $target, array $angles): JsonResponse
    {
        $data = $request->validate([
            'angle' => ['required', Rule::in($angles)],
            'code' => ['required', 'string'],
            'photo' => ['required', 'file', 'mimes:jpg,jpeg', 'max:8192'],
        ]);

        if (! $target->hasLiveCode() || ! hash_equals($target->code, $data['code'])) {
            return response()->json(['message' => 'รหัสยืนยันหมดอายุ กรุณาขอรหัสใหม่แล้วถ่ายอีกครั้ง'], 409);
        }

        $path = PhotoStore::store($request->file('photo'), 'proofs');
        $photo = $target->photos()->where('angle', $data['angle'])->first();
        if ($photo) {
            Storage::delete($photo->path);
        }
        $target->photos()->updateOrCreate(
            ['angle' => $data['angle']],
            ['path' => $path, 'code' => $target->code, 'taken_at' => now()],
        );

        return response()->json($this->captureState($target));
    }

    protected function captureState($target): array
    {
        $target->load('photos');

        return [
            'code' => $target->code,
            'seconds_left' => $target->hasLiveCode() ? (int) now()->diffInSeconds($target->code_expires_at) : 0,
            'photos' => $target->photos->map(fn ($p) => $p->serialize($target->code))->values(),
        ];
    }
}
