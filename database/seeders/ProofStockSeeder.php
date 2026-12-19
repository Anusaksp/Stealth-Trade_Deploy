<?php

namespace Database\Seeders;

use App\Models\Flag;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Profile;
use App\Models\ProofRequest;
use App\Models\User;
use App\Services\Codes;
use App\Services\ImageProcessor;
use App\Services\StockVerifier;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * ข้อมูลตัวอย่าง Proof Stock (รันซ้ำได้):
 *   seller@stealth.test / buyer@stealth.test — ผู้ใช้ทั่วไป
 *   verifier@stealth.test (Stock Verifier) / supervisor@stealth.test (Supervisor) / admin@stealth.test (Platform Admin)
 *   รหัสผ่านทุกบัญชี: password
 *   สินค้า unproven / pending / proofed อย่างละ 1
 */
class ProofStockSeeder extends Seeder
{
    public function run(ImageProcessor $images, StockVerifier $verifier): void
    {
        $this->call(ItemTypeSeeder::class);

        $seller = $this->user('seller@stealth.test', 'Seller Demo', ['shop_handle' => 'ร้านกล้องเงียบ']);
        $buyer = $this->user('buyer@stealth.test', 'Buyer Demo', ['display_name' => 'ผู้ซื้อทดสอบ']);
        $this->user('admin@stealth.test', 'Admin Demo', [])->forceFill(['role' => User::ROLE_ADMIN])->save();
        $this->user('supervisor@stealth.test', 'Supervisor Demo', [])->forceFill(['role' => User::ROLE_SUPERVISOR])->save();
        $staff = $this->user('verifier@stealth.test', 'Verifier Demo', []);
        $staff->forceFill(['role' => User::ROLE_VERIFIER])->save();

        $type = ItemType::where('slug', 'electronics')->first() ?? ItemType::first();

        $this->item($seller, $type, 'เลนส์ 50mm f/1.8 (ตัวอย่าง ยังไม่พิสูจน์)', 3200, Item::PROOF_UNPROVEN, $images, $verifier);
        $this->item($seller, $type, 'กล้องฟิล์ม Olympus OM-1 (ตัวอย่าง รอตรวจ)', 8900, Item::PROOF_PENDING, $images, $verifier);
        $this->item($seller, $type, 'หูฟัง Sony WH-1000XM4 (ตัวอย่าง พิสูจน์แล้ว)', 5400, Item::PROOF_PROOFED, $images, $verifier, $staff);

        // ตัวอย่างคิว Supervisor: ผู้ซื้อรายงานร้าน (ร้านยังเปิดอยู่จนกว่า Supervisor ตัดสิน)
        $reported = Item::where('user_id', $seller->id)->where('name', 'like', 'เลนส์ 50mm%')->first();
        if ($reported && ! Flag::where('seller_id', $seller->id)->exists()) {
            Flag::create([
                'seller_id' => $seller->id,
                'item_id' => $reported->id,
                'source' => Flag::SOURCE_BUYER,
                'reason_code' => 'F2',
                'note' => '(ตัวอย่าง) ราคาต่ำกว่าร้านอื่นหลายเท่า',
                'reporter_id' => $buyer->id,
            ]);
        }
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

    private function item(User $seller, ItemType $type, string $name, int $price, string $proof, ImageProcessor $images, StockVerifier $verifier, ?User $reviewer = null): void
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
            'admin_id' => $reviewer?->id,
            'confidence' => $reviewer ? 80 : null,
            'listing_match' => $reviewer ? 'match' : null,
            'reviewed_at' => $reviewer ? $issued->copy()->addHours(3) : null,
            'released_at' => $reviewer ? $issued->copy()->addHours(12) : null,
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
                'quality' => $result['quality'],
            ]);
        }

        // รอตรวจ → ให้ระบบคำนวณคะแนนและส่งเข้าคิวคน (ร้านใหม่) เหมือนผู้ขายกดส่งจริง
        if ($req->status === ProofRequest::STATUS_SUBMITTED) {
            $verifier->onSubmit($req);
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
