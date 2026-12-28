<?php

namespace App\Models\Concerns;

use App\Models\ProofPhoto;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * รหัสยืนยันแบบมีอายุ ที่ถูกพิมพ์เป็นลายน้ำบนรูปถ่ายสดทุกใบ
 * ใช้ร่วมกันระหว่าง ProofRequest และ Challenge
 */
trait HasCaptureCode
{
    public const CODE_MINUTES = 15;

    public function photos(): MorphMany
    {
        return $this->morphMany(ProofPhoto::class, 'photoable')->orderBy('id');
    }

    public function hasLiveCode(): bool
    {
        return $this->code !== null && $this->code_expires_at?->isFuture();
    }

    public function issueCode(): void
    {
        // ตัดตัวที่อ่านสับสนออก (0/O, 1/I/L)
        $alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
        $pick = function (int $n) use ($alphabet) {
            $s = '';
            for ($i = 0; $i < $n; $i++) {
                $s .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }

            return $s;
        };

        $this->forceFill([
            'code' => 'ST-'.$pick(4).'-'.$pick(2),
            'code_expires_at' => now()->addMinutes(self::CODE_MINUTES),
        ])->save();
    }
}
