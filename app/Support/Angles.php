<?php

namespace App\Support;

class Angles
{
    public const LABELS = [
        'front' => 'ด้านหน้า',
        'back' => 'ด้านหลัง',
        'side' => 'ด้านข้าง',
        'side_other' => 'ด้านข้าง (อีกด้าน)',
        'defect_serial' => 'ตำหนิ / Serial',
        'defect' => 'ตำหนิ',
        'top' => 'ด้านบน',
        'left' => 'ด้านซ้าย',
        'right' => 'ด้านขวา',
    ];

    public const SHORT = [
        'front' => 'หน้า',
        'back' => 'หลัง',
        'side' => 'ข้าง',
        'side_other' => 'อีกข้าง',
        'defect_serial' => 'ตำหนิ',
        'defect' => 'ตำหนิ',
        'top' => 'บน',
        'left' => 'ซ้าย',
        'right' => 'ขวา',
    ];

    public static function label(string $angle): string
    {
        return self::LABELS[$angle] ?? $angle;
    }

    /** @return array<int, array{key: string, label: string, short: string}> */
    public static function describe(array $angles): array
    {
        return array_map(fn ($a) => [
            'key' => $a,
            'label' => self::LABELS[$a] ?? $a,
            'short' => self::SHORT[$a] ?? $a,
        ], array_values($angles));
    }
}
