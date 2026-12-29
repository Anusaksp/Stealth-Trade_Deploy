<?php

namespace App\Services;

use App\Models\ProofPhoto;
use App\Models\ProofRequest;
use Illuminate\Support\Facades\Storage;

/**
 * คะแนนประกอบการตัดสิน จาก 5 ปัจจัย (สูงสุด 99%) คำนวณจากกฎก่อน
 * แล้วแทนสองข้อที่ดูจากภาพด้วยผลของ AI ใน withAi() เมื่อเปิดใช้ Gemini
 */
class ProofScorer
{
    public const PASS_MARK = 60;

    /** @return array{0:int,1:array<int,array<string,mixed>>} */
    public function score(ProofRequest $proof): array
    {
        $proof->loadMissing(['photos', 'item.images']);
        $photos = $proof->photos->whereIn('angle', ProofRequest::ALL_ANGLES);
        $n = $photos->count();
        $sides = $photos->whereIn('angle', ProofRequest::ANGLES)->count();
        $extra = $n - $sides;
        $ok = $photos->where('code', $proof->code)->count();

        [$quality, $qualityNote] = $this->quality($photos);
        [$match, $matchNote] = $this->matchListing($proof);
        [$history, $historyNote] = $this->history($proof);

        $rows = [
            ['label' => 'รูปครบมุม', 'note' => "{$sides} จาก 4 ด้าน".($extra ? " และถ่ายเพิ่ม {$extra}" : ''), 'got' => (int) round(25 * $sides / 4), 'max' => 25],
            ['label' => 'ลายน้ำรหัส', 'note' => "{$ok} จาก {$n} รูปตรง", 'got' => $n ? (int) round(20 * $ok / $n) : 0, 'max' => 20],
            ['label' => 'คุณภาพรูป', 'note' => $qualityNote, 'got' => $quality, 'max' => 20],
            ['label' => 'ใกล้เคียงรูปประกาศ', 'note' => $matchNote, 'got' => $match, 'max' => 25],
            ['label' => 'ประวัติร้าน', 'note' => $historyNote, 'got' => $history, 'max' => 10],
        ];

        return [$this->total($rows), $rows];
    }

    /** เมื่อ AI ดูรูปแล้ว ใช้ผลที่ดูจากตัวสินค้าแทนการเดาจากโทนสี */
    public function withAi(ProofRequest $proof, array $ai): array
    {
        $rows = array_map(fn (array $r) => match ($r['label']) {
            'คุณภาพรูป' => [...$r, 'note' => 'AI ประเมิน', 'got' => (int) round(20 * $ai['quality_score'] / 100)],
            'ใกล้เคียงรูปประกาศ' => [...$r, 'note' => 'AI ประเมิน', 'got' => (int) round(25 * $ai['match_score'] / 100)],
            default => $r,
        }, $proof->score_detail ?? []);

        return [$this->total($rows), $rows];
    }

    private function total(array $rows): int
    {
        return min(ProofRequest::MAX_SCORE, (int) array_sum(array_column($rows, 'got')));
    }

    private function quality($photos): array
    {
        $scores = [];
        $dark = $blur = false;
        foreach ($photos as $p) {
            $px = $this->pixels($p->path);
            if (! $px) {
                continue;
            }
            $gray = array_map(fn ($c) => 0.299 * $c[0] + 0.587 * $c[1] + 0.114 * $c[2], $px);
            $mean = array_sum($gray) / count($gray);
            // ความคม: ส่วนต่างเฉลี่ยของพิกเซลข้างเคียง
            $edge = 0;
            $size = (int) sqrt(count($gray));
            foreach ($gray as $i => $v) {
                if (($i + 1) % $size) {
                    $edge += abs($v - $gray[$i + 1]);
                }
            }
            $edge /= count($gray);
            $light = $mean < 45 ? $mean / 45 : ($mean > 225 ? max(0, (255 - $mean) / 30) : 1);
            $sharp = min(1, $edge / 4);
            $dark = $dark || $light < 0.7;
            $blur = $blur || $sharp < 0.5;
            $scores[] = ($light + $sharp) / 2;
        }
        if (! $scores) {
            return [10, 'วัดไม่ได้'];
        }
        $note = match (true) {
            $dark && $blur => 'แสงและความชัดไม่พอ',
            $dark => 'แสงไม่เหมาะสม',
            $blur => 'บางรูปไม่ค่อยชัด',
            default => 'คมชัด แสงพอ',
        };

        return [(int) round(20 * array_sum($scores) / count($scores)), $note];
    }

    /** เทียบโทนสีของรูปพิสูจน์กับรูปประกาศที่ใกล้ที่สุด เป็นเพียงสัญญาณหยาบ ๆ */
    private function matchListing(ProofRequest $proof): array
    {
        $listing = $proof->item->images->map(fn ($i) => $this->histogram($i->path))->filter();
        $sims = [];
        foreach ($proof->photos as $p) {
            $a = $this->histogram($p->path);
            if ($a && $listing->isNotEmpty()) {
                $sims[] = $listing->max(fn ($b) => array_sum(array_map('min', $a, $b)));
            }
        }
        if (! $sims) {
            return [12, 'เทียบไม่ได้ ให้แอดมินดู'];
        }
        $avg = array_sum($sims) / count($sims);
        $note = $avg >= 0.6 ? 'โทนสีใกล้เคียง' : ($avg >= 0.35 ? 'ไม่แน่ใจ' : 'โทนสีต่างกันมาก');

        return [(int) round(25 * min(1, $avg / 0.75)), $note];
    }

    private function history(ProofRequest $proof): array
    {
        $done = ProofRequest::where('seller_id', $proof->seller_id)
            ->whereIn('status', [ProofRequest::APPROVED, ProofRequest::REJECTED])
            ->pluck('status');
        if ($done->isEmpty()) {
            return [6, 'ร้านใหม่'];
        }
        $rate = $done->filter(fn ($s) => $s === ProofRequest::APPROVED)->count() / $done->count();

        return [(int) round(10 * $rate), 'ผ่าน '.round($rate * 100).'%'];
    }

    private function histogram(string $path): ?array
    {
        $px = $this->pixels($path);
        if (! $px) {
            return null;
        }
        $h = array_fill(0, 64, 0);
        foreach ($px as [$r, $g, $b]) {
            $h[($r >> 6) * 16 + ($g >> 6) * 4 + ($b >> 6)]++;
        }

        return array_map(fn ($v) => $v / count($px), $h);
    }

    /** @return array<int,array{0:int,1:int,2:int}>|null null เมื่อเซิร์ฟเวอร์ไม่มี GD หรืออ่านรูปไม่ได้ */
    private function pixels(string $path): ?array
    {
        if (! function_exists('imagecreatefromstring') || ! Storage::exists($path)) {
            return null;
        }
        $src = @imagecreatefromstring(Storage::get($path));
        if (! $src) {
            return null;
        }
        $n = 96;
        $im = imagecreatetruecolor($n, $n);
        imagecopyresampled($im, $src, 0, 0, 0, 0, $n, $n, imagesx($src), imagesy($src));
        $out = [];
        for ($y = 0; $y < $n; $y++) {
            for ($x = 0; $x < $n; $x++) {
                $c = imagecolorat($im, $x, $y);
                $out[] = [($c >> 16) & 255, ($c >> 8) & 255, $c & 255];
            }
        }

        return $out;
    }
}
