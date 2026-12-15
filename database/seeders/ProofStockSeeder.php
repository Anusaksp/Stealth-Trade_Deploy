<?php

namespace Database\Seeders;

use App\Models\Item;
use App\Models\ItemType;
use App\Models\Profile;
use App\Models\ProofRequest;
use App\Models\User;
use App\Services\Codes;
use App\Services\ImageProcessor;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * ข้อมูลตัวอย่าง Proof Stock (รันซ้ำได้):
 *   seller@stealth.test / buyer@stealth.test / admin@stealth.test — รหัสผ่าน: password
 *   สินค้า unproven / pending / proofed อย่างละ 1
 */
class ProofStockSeeder extends Seeder
{
    public function run(ImageProcessor $images): void
    {
        $this->call(ItemTypeSeeder::class);

        $seller = $this->user('seller@stealth.test', 'Seller Demo', ['shop_handle' => 'ร้านกล้องเงียบ']);
        $this->user('buyer@stealth.test', 'Buyer Demo', ['display_name' => 'ผู้ซื้อทดสอบ']);
        $admin = $this->user('admin@stealth.test', 'Admin Demo', []);
        $admin->forceFill(['is_admin' => true])->save();

        $type = ItemType::where('slug', 'electronics')->first() ?? ItemType::first();

        $this->item($seller, $type, 'เลนส์ 50mm f/1.8 (ตัวอย่าง ยังไม่พิสูจน์)', 3200, Item::PROOF_UNPROVEN, $images);
        $this->item($seller, $type, 'กล้องฟิล์ม Olympus OM-1 (ตัวอย่าง รออนุมัติ)', 8900, Item::PROOF_PENDING, $images);
        $this->item($seller, $type, 'หูฟัง Sony WH-1000XM4 (ตัวอย่าง พิสูจน์แล้ว)', 5400, Item::PROOF_PROOFED, $images, $admin);
    }

    private function user(string $email, string $name, array $profile): User
    {
        $user = User::firstOrCreate(['email' => $email], [
            'name' => $name,
            'password' => Hash::make('password'),
            'email_verified_at' => now(),
        ]);
        Profile::updateOrCreate(['user_id' => $user->id], $profile);

        return $user;
    }

    private function item(User $seller, ItemType $type, string $name, int $price, string $proof, ImageProcessor $images, ?User $admin = null): void
    {
        if (Item::where('user_id', $seller->id)->where('name', $name)->exists()) {
            return;
        }

        $item = Item::create([
            'user_id' => $seller->id,
            'item_type_id' => $type->id,
            'name' => $name,
            'price' => $price,
            'description' => 'ข้อมูลตัวอย่างสำหรับทดสอบระบบ Proof Stock',
            'status' => Item::STATUS_AVAILABLE,
            'proof_status' => $proof,
            'proof_confidence' => $proof === Item::PROOF_PROOFED ? 80 : null,
            'proofed_at' => $proof === Item::PROOF_PROOFED ? now()->subDays(2) : null,
            'no_defects' => $proof === Item::PROOF_PROOFED,
        ]);

        if (! $item->no_defects) {
            $item->defects()->create(['description' => 'รอยขีดข่วนเล็กน้อย', 'position' => 'มุมล่างซ้าย']);
        }

        foreach (Item::PHOTO_ANGLES as $i => $angle) {
            $path = 'items/'.Str::random(40).'.jpg';
            Storage::put($path, $this->placeholder($name, $angle, 230 - $i * 18));
            $item->images()->create(['path' => $path, 'angle' => $angle, 'sort_order' => $i]);
        }

        if ($proof === Item::PROOF_UNPROVEN) {
            return;
        }

        $issued = now()->subDays($proof === Item::PROOF_PROOFED ? 2 : 0)->subMinutes(20);
        $req = ProofRequest::create([
            'item_id' => $item->id,
            'seller_id' => $seller->id,
            'code' => Codes::proofCode(),
            'code_issued_at' => $issued,
            'code_expires_at' => $issued->copy()->addMinutes(ProofRequest::CODE_TTL_MINUTES),
            'status' => $proof === Item::PROOF_PROOFED ? ProofRequest::STATUS_APPROVED : ProofRequest::STATUS_SUBMITTED,
            'seller_confirmed_at' => $issued,
            'submitted_at' => $issued->copy()->addMinutes(8),
            'admin_id' => $admin?->id,
            'confidence' => $admin ? 80 : null,
            'reviewed_at' => $admin ? $issued->copy()->addHours(3) : null,
        ]);

        foreach (ProofRequest::anglesFor($item) as $i => $angle) {
            $captured = $issued->copy()->addMinutes(2 + $i);
            $tmp = tempnam(sys_get_temp_dir(), 'seed').'.jpg';
            file_put_contents($tmp, $this->placeholder($name, $angle.' (live)', 200 - $i * 15));
            $result = $images->watermark(new UploadedFile($tmp, 'seed.jpg', 'image/jpeg', null, true), $req->code, $captured);
            @unlink($tmp);

            $path = 'proofs/requests/'.$req->id.'/'.$angle.'-'.Str::random(24).'.jpg';
            Storage::put($path, $result['bytes']);
            $req->photos()->create([
                'angle' => $angle,
                'path' => $path,
                'watermark_code' => $req->code,
                'captured_at' => $captured,
                'sha256' => $result['sha256'],
            ]);
        }
    }

    /** รูปตัวอย่าง (GD) — ไม่มี EXIF */
    private function placeholder(string $name, string $label, int $shade): string
    {
        $img = imagecreatetruecolor(900, 900);
        imagefill($img, 0, 0, imagecolorallocate($img, $shade, $shade, $shade - 6));
        imagefilledrectangle($img, 250, 250, 650, 650, imagecolorallocate($img, 25, 25, 25));
        $text = strtoupper($label);
        imagestring($img, 5, (int) (450 - strlen($text) * 4.5), 440, $text, imagecolorallocate($img, 240, 240, 240));
        ob_start();
        imagejpeg($img, null, 85);
        imagedestroy($img);

        return (string) ob_get_clean();
    }
}
