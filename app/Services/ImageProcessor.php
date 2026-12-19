<?php

namespace App\Services;

use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use RuntimeException;

/**
 * ประมวลผลรูปด้วย GD:
 * - re-encode ใหม่ทุกครั้ง → EXIF/GPS/ข้อมูลเครื่องหายหมด (GD ไม่คัดลอก metadata)
 * - ฝังลายน้ำรหัส + เวลา server (ทำฝั่ง server เท่านั้น ลายน้ำที่ client วาดเองปลอมได้)
 *
 * ใช้ฟอนต์ bitmap ในตัวของ GD (ไม่ต้องพึ่ง FreeType / ไฟล์ฟอนต์) แล้วขยายขึ้น
 * ฟอนต์นี้รองรับแค่ ASCII จึงใช้ "|" แทน "·" และข้อความอังกฤษบนรูป
 */
class ImageProcessor
{
    public const MAX_DIM = 1600;

    private const JPEG_QUALITY = 86;

    private const ALLOWED_TYPES = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP, IMAGETYPE_GIF];

    /** รูปลงขาย: ย่อ + re-encode เพื่อลบ EXIF/GPS คืน bytes ของ JPEG */
    public function sanitize(UploadedFile $file): string
    {
        $img = $this->load($file);

        try {
            return $this->encode($img);
        } finally {
            imagedestroy($img);
        }
    }

    /**
     * รูปพิสูจน์/ชาเลนจ์: re-encode + ฝังลายน้ำรหัส + เวลา server
     *
     * @return array{bytes: string, sha256: string, quality: float}
     */
    public function watermark(UploadedFile $file, string $code, Carbon $capturedAt): array
    {
        $img = $this->load($file);

        try {
            // วัดคุณภาพก่อนฝังลายน้ำ (ลายน้ำมีขอบคม จะทำให้ดูเหมือนรูปชัดกว่าจริง)
            $quality = $this->quality($img);
            $this->drawDiagonalCode($img, $code);
            $this->drawStampBox($img, $code, $capturedAt);
            $bytes = $this->encode($img);
        } finally {
            imagedestroy($img);
        }

        return ['bytes' => $bytes, 'sha256' => hash('sha256', $bytes), 'quality' => $quality];
    }

    /**
     * คุณภาพรูป 0–1 สำหรับปัจจัย "ความคมชัดและแสง" (ข้อ 7) — ตัววัดแบบหยาบ ไม่ใช่ AI จริง
     * ย่อเหลือกว้าง 320 px แล้ววัด
     * - ความคม: ค่า |Laplacian| ที่เปอร์เซ็นไทล์ 99 (ความแรงของขอบที่คมที่สุด)
     *   ใช้ขอบแรงสุดแทนค่าเฉลี่ย เพราะรูปสินค้าพื้นเรียบมีพื้นที่ราบเยอะ ค่าเฉลี่ยจะต่ำทั้งที่รูปชัด
     *   ≤ 30 = เบลอ (0), ≥ 100 = คม (1)
     * - แสง: ความสว่างเฉลี่ย 40–210 = เต็ม ลดลงจนเป็น 0 ที่ 10 (มืด) และ 245 (สว่างจ้า)
     * รวม = 60% ความคม + 40% แสง
     */
    public function quality(GdImage $img): float
    {
        $w = imagesx($img);
        $h = imagesy($img);
        $tw = max(3, min(320, $w));
        $th = max(3, (int) round($h * $tw / max(1, $w)));

        $small = imagecreatetruecolor($tw, $th);
        imagecopyresampled($small, $img, 0, 0, 0, 0, $tw, $th, $w, $h);

        $lum = [];
        $sum = 0.0;
        for ($y = 0; $y < $th; $y++) {
            for ($x = 0; $x < $tw; $x++) {
                $rgb = imagecolorat($small, $x, $y);
                $l = 0.299 * (($rgb >> 16) & 255) + 0.587 * (($rgb >> 8) & 255) + 0.114 * ($rgb & 255);
                $lum[$y][$x] = $l;
                $sum += $l;
            }
        }
        imagedestroy($small);

        $edges = [];
        for ($y = 1; $y < $th - 1; $y++) {
            for ($x = 1; $x < $tw - 1; $x++) {
                $edges[] = abs(4 * $lum[$y][$x] - $lum[$y - 1][$x] - $lum[$y + 1][$x] - $lum[$y][$x - 1] - $lum[$y][$x + 1]);
            }
        }
        sort($edges);
        $p99 = $edges ? $edges[(int) floor((count($edges) - 1) * 0.99)] : 0;

        $mean = $sum / ($tw * $th);
        $sharp = max(0.0, min(1.0, ($p99 - 30) / 70));
        $bright = match (true) {
            $mean < 40 => max(0.0, ($mean - 10) / 30),
            $mean > 210 => max(0.0, (245 - $mean) / 35),
            default => 1.0,
        };

        return round(0.6 * $sharp + 0.4 * $bright, 3);
    }

    /** เวลาแบบไทยสั้น พ.ศ. เช่น 14/12/69 12:34:05 */
    public static function thaiStamp(Carbon $time): string
    {
        $local = $time->copy()->timezone('Asia/Bangkok');
        $beYear = ($local->year + 543) % 100;

        return $local->format('d/m/').str_pad((string) $beYear, 2, '0', STR_PAD_LEFT).$local->format(' H:i:s');
    }

    private function load(UploadedFile $file): GdImage
    {
        $raw = @file_get_contents($file->getRealPath());
        if ($raw === false || $raw === '') {
            throw new RuntimeException('อ่านไฟล์รูปไม่ได้');
        }

        $info = @getimagesizefromstring($raw);
        if ($info === false || ! in_array($info[2], self::ALLOWED_TYPES, true)) {
            throw new RuntimeException('ไฟล์ไม่ใช่รูปภาพที่รองรับ');
        }

        $src = @imagecreatefromstring($raw);
        if (! $src instanceof GdImage) {
            throw new RuntimeException('ถอดรหัสรูปไม่ได้');
        }

        $w = imagesx($src);
        $h = imagesy($src);
        $scale = min(1, self::MAX_DIM / max($w, $h));
        $nw = max(1, (int) round($w * $scale));
        $nh = max(1, (int) round($h * $scale));

        // วาดลงพื้นขาวเสมอ (PNG โปร่งใส → JPEG ไม่ดำ) และได้ truecolor ใหม่ที่ไม่มี metadata
        $dst = imagecreatetruecolor($nw, $nh);
        imagefill($dst, 0, 0, imagecolorallocate($dst, 255, 255, 255));
        imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
        imagedestroy($src);

        return $dst;
    }

    private function encode(GdImage $img): string
    {
        imageinterlace($img, true);
        ob_start();
        imagejpeg($img, null, self::JPEG_QUALITY);

        return (string) ob_get_clean();
    }

    /** กล่องมุมซ้ายล่าง: รหัส | เวลา server / Stealth-Trade | LIVE IN-APP */
    private function drawStampBox(GdImage $img, string $code, Carbon $capturedAt): void
    {
        $w = imagesx($img);
        $h = imagesy($img);
        $font = 5;
        $fw = imagefontwidth($font);
        $fh = imagefontheight($font);

        $line1 = $code.' | '.self::thaiStamp($capturedAt);
        $line2 = 'Stealth-Trade | LIVE IN-APP CAPTURE';
        $maxLen = max(strlen($line1), strlen($line2));

        $scale = max(1, (int) floor(($w * 0.62) / ($maxLen * $fw)));
        $pad = 6 * $scale;
        $gap = 3 * $scale;
        $boxW = $maxLen * $fw * $scale + $pad * 2;
        $boxH = $fh * $scale * 2 + $gap + $pad * 2;
        $margin = max(8, (int) round(min($w, $h) * 0.03));

        $x = $margin;
        $y = $h - $margin - $boxH;

        imagealphablending($img, true);
        imagefilledrectangle($img, $x, $y, $x + $boxW, $y + $boxH, imagecolorallocatealpha($img, 0, 0, 0, 40));

        $this->blitText($img, $line1, $x + $pad, $y + $pad, $scale, [255, 255, 255], 0);
        $this->blitText($img, $line2, $x + $pad, $y + $pad + $fh * $scale + $gap, $scale, [210, 210, 210], 0);
    }

    /** รหัสตัวใหญ่ โปร่งจาง ๆ เอียงกลางภาพ (ครอปทิ้งยาก) */
    private function drawDiagonalCode(GdImage $img, string $code): void
    {
        $w = imagesx($img);
        $h = imagesy($img);
        $font = 5;
        $fw = imagefontwidth($font);
        $fh = imagefontheight($font);

        $scale = max(2, (int) floor(($w * 0.7) / (strlen($code) * $fw)));
        $tw = strlen($code) * $fw;

        // วาดตัวหนังสือบน layer โปร่งใส (ขอบดำ + ตัวขาว ให้เห็นได้ทั้งพื้นสว่างและมืด)
        $layer = $this->transparentLayer($tw + 2, $fh + 2);
        $shadow = imagecolorallocatealpha($layer, 0, 0, 0, 100);
        $white = imagecolorallocatealpha($layer, 255, 255, 255, 88);
        imagestring($layer, $font, 1, 2, $code, $shadow);
        imagestring($layer, $font, 0, 1, $code, $white);

        $big = $this->transparentLayer(($tw + 2) * $scale, ($fh + 2) * $scale);
        imagealphablending($big, false); // คัดลอกตรง ๆ ไม่ผสม → ไม่เกิดกรอบจาง ๆ รอบตัวหนังสือ
        imagecopyresized($big, $layer, 0, 0, 0, 0, ($tw + 2) * $scale, ($fh + 2) * $scale, $tw + 2, $fh + 2);
        imagedestroy($layer);

        imagesetinterpolation($big, IMG_NEAREST_NEIGHBOUR); // bilinear ทำให้พื้นโปร่งกลายเป็น alpha 126 → เห็นเป็นกรอบ
        $rotated = imagerotate($big, 28, imagecolorallocatealpha($big, 0, 0, 0, 127));
        imagedestroy($big);
        imagesavealpha($rotated, true);

        $rw = imagesx($rotated);
        $rh = imagesy($rotated);
        imagealphablending($img, true);
        imagecopy($img, $rotated, (int) (($w - $rw) / 2), (int) (($h - $rh) / 2), 0, 0, $rw, $rh);
        imagedestroy($rotated);
    }

    /** วาดข้อความ bitmap แล้วขยาย $scale เท่า (nearest neighbour ให้คม) */
    private function blitText(GdImage $img, string $text, int $x, int $y, int $scale, array $rgb, int $alpha): void
    {
        $font = 5;
        $tw = strlen($text) * imagefontwidth($font);
        $th = imagefontheight($font);

        $layer = $this->transparentLayer($tw, $th);
        imagestring($layer, $font, 0, 0, $text, imagecolorallocatealpha($layer, $rgb[0], $rgb[1], $rgb[2], $alpha));

        imagealphablending($img, true);
        imagecopyresized($img, $layer, $x, $y, 0, 0, $tw * $scale, $th * $scale, $tw, $th);
        imagedestroy($layer);
    }

    private function transparentLayer(int $w, int $h): GdImage
    {
        $layer = imagecreatetruecolor(max(1, $w), max(1, $h));
        imagealphablending($layer, false);
        imagesavealpha($layer, true);
        imagefill($layer, 0, 0, imagecolorallocatealpha($layer, 0, 0, 0, 127));
        imagealphablending($layer, true);

        return $layer;
    }
}
