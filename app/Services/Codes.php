<?php

namespace App\Services;

use App\Models\Challenge;
use App\Models\ProofRequest;

/** สุ่มรหัสยืนยันด้วย random_bytes (CSPRNG) */
class Codes
{
    /** ตัดตัวที่สับสนง่าย (0/O, 1/I) — 32 ตัว หาร 256 ลงตัว จึงไม่ bias */
    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public static function random(int $length): string
    {
        $bytes = random_bytes($length);
        $out = '';
        for ($i = 0; $i < $length; $i++) {
            $out .= self::ALPHABET[ord($bytes[$i]) % 32];
        }

        return $out;
    }

    /** ST-XXXX-XX (ไม่ซ้ำ — ใช้ครั้งเดียว) */
    public static function proofCode(): string
    {
        do {
            $r = self::random(6);
            $code = 'ST-'.substr($r, 0, 4).'-'.substr($r, 4, 2);
        } while (ProofRequest::where('code', $code)->exists());

        return $code;
    }

    /** XX-XX-XX */
    public static function challengeCode(): string
    {
        do {
            $r = self::random(6);
            $code = substr($r, 0, 2).'-'.substr($r, 2, 2).'-'.substr($r, 4, 2);
        } while (Challenge::where('code', $code)->exists());

        return $code;
    }
}
