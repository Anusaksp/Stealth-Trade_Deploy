<?php

namespace Tests\Concerns;

use App\Models\Address;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Profile;
use App\Models\ProofRequest;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

trait ProofStockHelpers
{
    protected const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

    protected const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

    protected function seller(array $attrs = []): User
    {
        $user = User::factory()->create($attrs);
        Profile::create(['user_id' => $user->id, 'shop_handle' => 'ร้านลับ'.$user->id]);

        return $user;
    }

    /** ผู้ใช้หลังบ้าน: verifier | supervisor | admin */
    protected function staff(string $role): User
    {
        $user = User::factory()->create();
        $user->forceFill(['role' => $role])->save();

        return $user;
    }

    protected function itemFor(User $seller, string $proof = Item::PROOF_UNPROVEN, array $attrs = []): Item
    {
        $type = ItemType::firstOrCreate(['slug' => 'electronics'], ['name' => 'อิเล็กทรอนิกส์']);

        $item = Item::create(array_merge([
            'user_id' => $seller->id,
            'item_type_id' => $type->id,
            'name' => 'กล้องฟิล์ม Olympus',
            'price' => 2500,
            'description' => 'ใช้งานปกติ',
            'status' => Item::STATUS_AVAILABLE,
            'proof_status' => $proof,
            'proof_confidence' => $proof === Item::PROOF_PROOFED ? 80 : null,
            'proofed_at' => $proof === Item::PROOF_PROOFED ? now() : null,
            'no_defects' => true,
        ], $attrs));

        foreach (Item::PHOTO_ANGLES as $i => $angle) {
            $path = "items/test-{$item->id}-{$angle}.jpg";
            Storage::put($path, 'x');
            $item->images()->create(['path' => $path, 'angle' => $angle, 'sort_order' => $i]);
        }

        return $item;
    }

    protected function jpeg(string $name = 'shot.jpg'): UploadedFile
    {
        return UploadedFile::fake()->image($name, 640, 480);
    }

    /** JPEG ที่มี EXIF (APP1) ฝังอยู่ — ใช้ทดสอบว่า server ลบออก */
    protected function jpegWithExif(): UploadedFile
    {
        $img = imagecreatetruecolor(320, 240);
        ob_start();
        imagejpeg($img);
        $jpeg = (string) ob_get_clean();

        $payload = "Exif\0\0".'GPSLatitude=13.7563;GPSLongitude=100.5018;Make=SecretPhone';
        $app1 = "\xFF\xE1".pack('n', strlen($payload) + 2).$payload;
        $withExif = substr($jpeg, 0, 2).$app1.substr($jpeg, 2);

        $tmp = tempnam(sys_get_temp_dir(), 'exif').'.jpg';
        file_put_contents($tmp, $withExif);

        return new UploadedFile($tmp, 'exif.jpg', 'image/jpeg', null, true);
    }

    protected function mobile(): static
    {
        return $this->withHeaders(['User-Agent' => self::MOBILE_UA]);
    }

    protected function desktop(): static
    {
        return $this->withHeaders(['User-Agent' => self::DESKTOP_UA]);
    }

    /** เปิดกล้องบนมือถือ แล้วคืน token จาก uploadUrl */
    protected function openCamera(string $url, ?User $as = null): string
    {
        if ($as) {
            $this->actingAs($as);
        }
        $res = $this->mobile()->get($url)->assertOk();
        $uploadUrl = $res->viewData('page')['props']['uploadUrl'];

        return basename(parse_url($uploadUrl, PHP_URL_PATH));
    }

    protected function upload(string $token, string $angle, array $extra = [], bool $withHeader = true)
    {
        // withHeaders สะสมข้าม request ใน test เดียว → ตั้งค่าทุกครั้งให้ชัด
        $headers = [
            'User-Agent' => self::MOBILE_UA,
            'Accept' => 'application/json',
            'X-Capture-Client' => $withHeader ? 'stealth-camera' : '',
        ];

        return $this->withHeaders($headers)->post('/capture/'.$token, array_merge([
            'photo' => $this->jpeg(),
            'angle' => $angle,
        ], $extra));
    }

    protected function proofedItemWithReference(User $seller): Item
    {
        $item = $this->itemFor($seller, Item::PROOF_PROOFED);
        ProofRequest::create([
            'item_id' => $item->id,
            'seller_id' => $seller->id,
            'code' => 'ST-TEST-'.$item->id,
            'code_issued_at' => now()->subDay(),
            'code_expires_at' => now()->subDay()->addMinutes(15),
            'status' => ProofRequest::STATUS_APPROVED,
            'confidence' => 80,
            'reviewed_at' => now()->subDay(),
            'released_at' => now()->subDay(),
        ]);

        return $item;
    }

    /** ข้อมูลฟอร์มชาเลนจ์แบบผู้ซื้อพิมพ์เอง */
    protected function challengeInput(string $text = 'ถ่ายด้านล่างให้เห็นเลข serial ชัด ๆ', int $photos = 2): array
    {
        return ['request_text' => $text, 'photo_count' => $photos];
    }

    protected function giveBalance(User $user, float $points): void
    {
        $profile = Profile::firstOrCreate(['user_id' => $user->id]);
        $profile->forceFill(['balance' => $points])->save();
    }

    protected function balanceOf(User $user): float
    {
        return (float) Profile::where('user_id', $user->id)->value('balance');
    }

    protected function pageJson($response): string
    {
        $props = $response->viewData('page')['props'];
        unset($props['auth']); // ข้อมูลของผู้ชมเอง

        return json_encode($props, JSON_UNESCAPED_UNICODE);
    }

    protected function addressFor(User $user, string $line = '99/9 ซอยลับมาก'): Address
    {
        return Address::create([
            'user_id' => $user->id,
            'label' => 'บ้าน',
            'recipient_name' => $user->name,
            'phone' => '0899999999',
            'address_line' => $line,
            'province' => 'เชียงใหม่',
            'postal_code' => '50200',
        ]);
    }
}
