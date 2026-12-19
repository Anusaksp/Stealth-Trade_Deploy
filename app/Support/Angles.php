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
        'shot_1' => 'รูปที่ 1',
        'shot_2' => 'รูปที่ 2',
        'shot_3' => 'รูปที่ 3',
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
        'shot_1' => 'รูป 1',
        'shot_2' => 'รูป 2',
        'shot_3' => 'รูป 3',
    ];

    public static function label(string $angle): string
    {
        return self::LABELS[$angle] ?? $angle;
    }

    /**
     * @param  array<int, string>|null  $required  มุมที่บังคับ (null = บังคับทุกมุม)
     * @return array<int, array{key: string, label: string, short: string, required: bool}>
     */
    public static function describe(array $angles, ?array $required = null): array
    {
        return array_map(fn ($a) => [
            'key' => $a,
            'label' => self::LABELS[$a] ?? $a,
            'short' => self::SHORT[$a] ?? $a,
            'required' => $required === null || in_array($a, $required, true),
        ], array_values($angles));
    }
}
