<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** บันทึกรูปโดยตัด metadata (EXIF/GPS) ออกจาก JPEG ก่อนเสมอ */
class PhotoStore
{
    public static function store(UploadedFile $file, string $dir): string
    {
        $bytes = file_get_contents($file->getRealPath());
        if (! str_starts_with($bytes, "\xFF\xD8")) {
            return $file->store($dir);
        }

        $path = $dir.'/'.Str::random(40).'.jpg';
        Storage::put($path, self::stripJpeg($bytes));

        return $path;
    }

    /** ลบ segment APP1 (EXIF/XMP), APP13 (IPTC) และคอมเมนต์ โดยไม่ต้องถอดรหัสภาพ */
    public static function stripJpeg(string $b): string
    {
        $out = "\xFF\xD8";
        $i = 2;
        $len = strlen($b);

        while ($i + 4 <= $len && $b[$i] === "\xFF") {
            $marker = ord($b[$i + 1]);
            if ($marker === 0xFF) { // fill byte
                $i++;
                continue;
            }
            if ($marker === 0xDA) { // เริ่มข้อมูลภาพ
                return $out.substr($b, $i);
            }
            $size = unpack('n', substr($b, $i + 2, 2))[1];
            if ($size < 2 || $i + 2 + $size > $len) {
                return $b;
            }
            $segment = substr($b, $i, 2 + $size);
            if ($marker === 0xE1) {
                $out .= self::orientationOnly($segment);
            } elseif ($marker !== 0xED && $marker !== 0xFE) {
                $out .= $segment;
            }
            $i += 2 + $size;
        }

        return $b;
    }

    /** เก็บเฉพาะค่าการหมุนภาพไว้ ไม่เช่นนั้นรูปจากมือถือจะตะแคง */
    private static function orientationOnly(string $segment): string
    {
        if (substr($segment, 4, 6) !== "Exif\0\0") {
            return '';
        }
        $tiff = substr($segment, 10);
        if (strlen($tiff) < 14) {
            return '';
        }
        $little = str_starts_with($tiff, 'II');
        $u16 = fn (int $o) => $o + 2 <= strlen($tiff) ? unpack($little ? 'v' : 'n', substr($tiff, $o, 2))[1] : 0;
        $u32 = fn (int $o) => $o + 4 <= strlen($tiff) ? unpack($little ? 'V' : 'N', substr($tiff, $o, 4))[1] : 0;

        $ifd = $u32(4);
        for ($n = $u16($ifd), $k = 0; $k < min($n, 64); $k++) {
            $entry = $ifd + 2 + $k * 12;
            if ($u16($entry) === 0x0112) {
                $value = $u16($entry + 8);
                if ($value > 1 && $value <= 8) {
                    $body = "Exif\0\0MM\0*".pack('N', 8).pack('n', 1)
                        .pack('nnNnn', 0x0112, 3, 1, $value, 0).pack('N', 0);

                    return "\xFF\xE1".pack('n', strlen($body) + 2).$body;
                }
            }
        }

        return '';
    }
}
