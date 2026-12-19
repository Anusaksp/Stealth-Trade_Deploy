<?php

namespace Database\Seeders;

use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\ConfidenceLog;
use App\Models\Flag;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Order;
use App\Models\Profile;
use App\Models\ProofRequest;
use App\Models\User;
use App\Services\ChallengeService;
use App\Services\Codes;
use App\Services\ImageProcessor;
use App\Services\Moderation;
use App\Services\StockVerifier;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * ข้อมูลเดโม (เฟส 5) — ใช้กับ php artisan demo:reset
 *
 * - บัญชีตามบทบาท: admin@ / supervisor@ / verifier@ / seller@ / buyer@stealth.test (จาก ProofStockSeeder)
 * - ผู้ขาย 5 ร้าน (ร้านหนึ่งโดน strike 1) · ผู้ซื้อ 8 คน · สินค้าในตลาด 30 ชิ้น
 * - ประวัติ 1 ปี: ออเดอร์, proof ผ่าน/ตีกลับ, challenge (ตัวเลขใน challenge_stats)
 * - ตัวนับ request 1 ชม. ล่าสุด และตัวอย่างที่ Dashboard ควรจับได้ (challenge ถี่, IP ซ้ำ)
 * รหัสผ่านทุกบัญชี: password · สุ่มแบบกำหนด seed จึงได้ข้อมูลเดิมทุกครั้ง
 */
class DemoSeeder extends Seeder
{
    private const PASSWORD = 'password';

    private const HISTORY_ID_START = 100000;

    /** ร้านเดโม: [อีเมล, ชื่อร้าน, จังหวัด, ประเภท, เข้าร่วมกี่วันก่อน] */
    private const SHOPS = [
        'game' => ['shop.game@stealth.test', 'ร้านเกมมือสอง', 'กรุงเทพมหานคร', 'electronics', 400],
        'book' => ['shop.book@stealth.test', 'บ้านหนังสือเก่า', 'เชียงใหม่', 'books', 380],
        'wear' => ['shop.wear@stealth.test', 'ตู้เสื้อผ้าวินเทจ', 'ขอนแก่น', 'clothing', 300],
        'home' => ['shop.home@stealth.test', 'ของใช้ในบ้านราคาดี', 'ชลบุรี', 'household', 250],
    ];

    /** สินค้าในตลาด: [ร้าน, ชื่อ, ราคา, สถานะ proof, ลงขายกี่วันก่อน, มีตำหนิ] */
    private const ITEMS = [
        ['game', 'Nintendo Switch OLED สีขาว', 7900, 'proofed', 45, false],
        ['game', 'จอย PS5 DualSense สีขาว', 1650, 'proofed', 20, true],
        ['game', 'Steam Deck 256GB พร้อมเคส', 13500, 'pending', 0, false],
        ['game', 'ลำโพง JBL Flip 5', 2100, 'proofed', 60, true],
        ['game', 'คีย์บอร์ด Keychron K2 สวิตช์น้ำตาล', 1900, 'returned', 5, false],
        ['game', 'เมาส์ Logitech G Pro X Superlight', 2600, 'unproven', 0, false],
        ['game', 'iPad รุ่นที่ 9 64GB Wi-Fi', 7200, 'proofed', 12, false],
        ['book', 'ชุดหนังสือ Harry Potter 7 เล่ม (ปกอ่อน)', 1800, 'proofed', 90, true],
        ['book', 'พจนานุกรม Oxford Advanced Learner\'s', 450, 'unproven', 40, false],
        ['book', 'หนังสือเรียน Calculus ฉบับที่ 8', 650, 'proofed', 35, true],
        ['book', 'นิยายแปลชุด 5 เล่ม', 500, 'unproven', 10, false],
        ['book', 'การ์ตูน One Piece เล่ม 1–20', 2200, 'pending', 1, false],
        ['book', 'หนังสือ Clean Code', 520, 'proofed', 25, false],
        ['wear', 'แจ็กเก็ตยีนส์ Levi\'s ไซซ์ M', 1400, 'proofed', 15, true],
        ['wear', 'รองเท้า Nike Air Force 1 เบอร์ 42', 2300, 'proofed', 8, false],
        ['wear', 'กระเป๋าผ้า Porter มือสอง', 1700, 'returned', 6, true],
        ['wear', 'เสื้อฮู้ด Uniqlo สีเทา ไซซ์ L', 390, 'unproven', 50, false],
        ['wear', 'นาฬิกา Casio G-Shock DW-5600', 2500, 'proofed', 70, false],
        ['wear', 'เสื้อเชิ้ตลินินสีขาว', 450, 'pending', 1, false],
        ['home', 'หม้อทอดไร้น้ำมัน Philips 2.0L', 1900, 'proofed', 33, false],
        ['home', 'เครื่องชงกาแฟแคปซูล Nespresso', 2700, 'proofed', 18, true],
        ['home', 'พัดลมตั้งโต๊ะ Xiaomi', 890, 'unproven', 4, false],
        ['home', 'โคมไฟตั้งโต๊ะ IKEA', 350, 'proofed', 41, false],
        ['home', 'กระติกน้ำ Stanley 30oz', 950, 'proofed', 9, false],
        ['home', 'หม้อหุงข้าว Toshiba 1.8L', 1200, 'returned', 7, true],
        ['home', 'เครื่องดูดฝุ่นไร้สาย', 3200, 'pending', 0, false],
        ['game', 'หูฟัง AirPods Pro รุ่นที่ 2', 5200, 'unproven', 0, false],
    ];

    /** ของที่ขายไปแล้ว (ประวัติ 1 ปี) ต่อร้าน */
    private const SOLD = [
        'game' => ['Xbox Series S', 'กล้อง GoPro Hero 9', 'Kindle Paperwhite', 'จอ Dell 24 นิ้ว', 'Apple Watch SE', 'ลำโพง Marshall Emberton', 'Nintendo 3DS XL', 'หูฟัง Sony WF-1000XM4'],
        'book' => ['ชุดหนังสือ Sapiens', 'หนังสือ Atomic Habits', 'วรรณกรรมเยาวชนชุด 10 เล่ม', 'หนังสือ Python Crash Course', 'คู่มือสอบ TOEIC', 'การ์ตูน Slam Dunk ชุดเต็ม', 'หนังสือภาพ National Geographic'],
        'wear' => ['รองเท้า Converse Chuck 70', 'เสื้อยืดวง Vintage', 'กระเป๋า Coach มือสอง', 'แว่นกันแดด Ray-Ban', 'กางเกงยีนส์ Lee', 'เสื้อโค้ทวูล', 'รองเท้า Adidas Samba', 'หมวก New Era'],
        'home' => ['เครื่องปั่น Tefal', 'กระทะเหล็กหล่อ', 'โต๊ะพับไม้', 'เครื่องฟอกอากาศ Xiaomi', 'ชุดจานเซรามิก', 'หม้อ Le Creuset มือสอง'],
        'seller' => ['กล้อง Fujifilm X100V', 'เลนส์ Canon 85mm f/1.8', 'ขาตั้งกล้อง Manfrotto', 'กล้องฟิล์ม Pentax K1000', 'แฟลช Godox V1', 'กระเป๋ากล้อง Peak Design', 'เลนส์ Sigma 30mm f/1.4', 'กล้อง Ricoh GR III'],
    ];

    /** ผู้ซื้อเดโม: [อีเมล, ชื่อที่แสดง, Point, พฤติกรรม] (buyer@stealth.test เป็นคนที่ 8) */
    private const BUYERS = [
        ['buyer1@stealth.test', 'ผู้ซื้อ 1', 2400, 'normal'],
        ['buyer2@stealth.test', 'ผู้ซื้อ 2', 1800, 'careful'],
        ['buyer3@stealth.test', 'ผู้ซื้อ 3', 900, 'normal'],
        ['buyer4@stealth.test', 'ผู้ซื้อ 4', 3200, 'buyer'],
        ['buyer5@stealth.test', 'ผู้ซื้อ 5', 600, 'challenger'],
        ['buyer6@stealth.test', 'ผู้ซื้อ 6', 300, 'new'],
        ['buyer7@stealth.test', 'ผู้ซื้อ 7', 200, 'new'],
    ];

    /** IP ตัวอย่าง (ช่วงสำหรับเอกสาร RFC 5737) ที่สมัครหลายบัญชี */
    private const SHARED_IP = '203.0.113.45';

    private User $supervisor;

    private User $verifier;

    /** @var array<string, User> */
    private array $shops = [];

    /** @var list<User> */
    private array $buyers = [];

    private int $historyId = self::HISTORY_ID_START;

    public function __construct(
        private ImageProcessor $images,
        private StockVerifier $stockVerifier,
        private Moderation $moderation,
        private ChallengeService $challenges,
    ) {}

    public function run(): void
    {
        mt_srand(20261219);

        $this->call(ProofStockSeeder::class);

        $this->supervisor = User::where('email', 'supervisor@stealth.test')->firstOrFail();
        $this->verifier = User::where('email', 'verifier@stealth.test')->firstOrFail();

        $this->accounts();
        $listed = $this->marketItems();
        $sold = $this->history();
        $this->challengeHistory($listed, $sold);
        $this->strike();
        $this->liveChallenges();
        $this->spamSamples($listed);
        $this->requestMetrics();

        $this->command?->info('Demo: ร้าน '.count($this->shops).' · ผู้ซื้อ '.count($this->buyers).' · สินค้าในตลาด '.Item::where('status', '!=', Item::STATUS_SOLD)->count());
    }

    // ---------------------------------------------------------------- บัญชี

    private function accounts(): void
    {
        foreach (self::SHOPS as $key => [$email, $shop, $province, , $joined]) {
            $this->shops[$key] = $this->user($email, 'Demo '.$shop, [
                'shop_handle' => $shop,
                'province' => $province,
                'bio' => 'ร้านตัวอย่างสำหรับเดโม',
            ], now()->subDays($joined));
        }
        $this->shops['seller'] = User::where('email', 'seller@stealth.test')->firstOrFail();
        $this->shops['seller']->forceFill(['created_at' => now()->subDays(420)])->saveQuietly();

        foreach (self::BUYERS as $i => [$email, $name, $points, $kind]) {
            $joined = $kind === 'new' ? now()->subDays(2)->subHours($i) : now()->subDays(330 - $i * 30);
            $user = $this->user($email, 'Demo '.$name, ['display_name' => $name, 'balance' => $points], $joined);
            if ($kind === 'new') {
                $user->forceFill(['signup_ip' => self::SHARED_IP])->saveQuietly();
            }
            $this->buyers[] = $user;
        }

        $main = User::where('email', 'buyer@stealth.test')->firstOrFail();
        Profile::where('user_id', $main->id)->update(['balance' => 1500]);
        $this->buyers[] = $main;
    }

    private function user(string $email, string $name, array $profile, Carbon $joined): User
    {
        $user = User::firstOrCreate(['email' => $email], [
            'name' => $name,
            'password' => Hash::make(self::PASSWORD),
            'email_verified_at' => $joined,
        ]);
        $user->forceFill(['created_at' => $joined])->saveQuietly();
        Profile::updateOrCreate(['user_id' => $user->id], $profile);

        return $user;
    }

    private function buyer(string $kind): User
    {
        $i = array_search($kind, array_column(self::BUYERS, 3), true);

        return $this->buyers[$i];
    }

    // ---------------------------------------------------------------- สินค้าในตลาด

    /** @return list<Item> */
    private function marketItems(): array
    {
        $types = ItemType::pluck('id', 'slug');
        $items = [];

        foreach (self::ITEMS as [$shopKey, $name, $price, $proof, $age, $defects]) {
            $seller = $this->shops[$shopKey];
            $listedAt = now()->subDays($age)->subMinutes(mt_rand(10, 600));
            $existing = Item::where('user_id', $seller->id)->where('name', $name)->first();
            if ($existing) {
                $items[] = $existing;

                continue;
            }

            $item = Item::create([
                'user_id' => $seller->id,
                'item_type_id' => $types[self::SHOPS[$shopKey][3]] ?? $types->first(),
                'name' => $name,
                'price' => $price,
                'description' => 'สินค้าตัวอย่างสำหรับเดโม · สภาพดี ใช้งานปกติ',
                'status' => Item::STATUS_AVAILABLE,
                'proof_status' => Item::PROOF_UNPROVEN,
                'no_defects' => ! $defects,
            ]);
            $item->forceFill(['created_at' => $listedAt, 'updated_at' => $listedAt])->saveQuietly();

            if ($defects) {
                $item->defects()->create(['description' => 'มีรอยถลอกเล็กน้อย', 'position' => 'ด้านข้าง']);
            }
            foreach (Item::PHOTO_ANGLES as $i => $angle) {
                $path = 'items/'.Str::random(40).'.jpg';
                Storage::put($path, $this->placeholder($name, $angle, 230 - $i * 18));
                $item->images()->create(['path' => $path, 'angle' => $angle, 'sort_order' => $i]);
            }

            match ($proof) {
                'proofed' => $this->approvedProof($item, $listedAt->copy()->addHours(mt_rand(2, 30)), withPhotos: true),
                'pending' => $this->pendingProof($item),
                'returned' => $this->returnedProof($item, $listedAt->copy()->addHours(mt_rand(1, 20))),
                default => null,
            };

            $items[] = $item->refresh();
        }

        return $items;
    }

    private function newRequest(Item $item, Carbon $issued, string $status): ProofRequest
    {
        return ProofRequest::create([
            'item_id' => $item->id,
            'seller_id' => $item->user_id,
            'code' => Codes::proofCode(),
            'code_issued_at' => $issued,
            'code_expires_at' => $issued->copy()->addMinutes(ProofRequest::CODE_TTL_MINUTES),
            'status' => $status,
            'seller_confirmed_at' => $issued,
            'submitted_at' => $issued->copy()->addMinutes(mt_rand(4, 12)),
        ]);
    }

    private function approvedProof(Item $item, Carbon $issued, bool $withPhotos): void
    {
        // ร้านส่วนใหญ่เคยโดนตีกลับก่อนผ่านบ้าง
        if (mt_rand(1, 100) <= 30) {
            $this->returnedProof($item, $issued->copy()->subHours(mt_rand(20, 40)), keepItemStatus: true);
        }

        $req = $this->newRequest($item, $issued, ProofRequest::STATUS_SUBMITTED);
        if ($withPhotos) {
            $this->proofPhotos($req, $item, $issued);
        }

        $assessment = $withPhotos ? $this->stockVerifier->assess($req, 'match') : $this->fakeAssessment();
        $suggested = $assessment['score'];
        $human = $withPhotos || mt_rand(1, 100) <= 60;
        // ผู้ตรวจปรับคะแนนบ้างเป็นบางครั้ง
        $override = $human && mt_rand(1, 100) <= 25;
        $final = $override ? max(30, min(95, $suggested + (mt_rand(0, 1) ? 1 : -1) * mt_rand(4, 12))) : $suggested;
        $reviewed = $issued->copy()->addHours(mt_rand(1, 10));

        $req->forceFill([
            'status' => ProofRequest::STATUS_APPROVED,
            'auto_score' => $suggested,
            'score_breakdown' => $assessment,
            'confidence' => $final,
            'listing_match' => 'match',
            'admin_id' => $human ? $this->verifier->id : null,
            'reviewed_at' => $reviewed,
            'released_at' => $this->releaseAfter($reviewed),
        ])->save();

        ConfidenceLog::create([
            'proof_request_id' => $req->id,
            'suggested_score' => $suggested,
            'breakdown' => $assessment,
            'final_score' => $final,
            'decision' => ProofRequest::STATUS_APPROVED,
            'actor_id' => $human ? $this->verifier->id : null,
            'actor_role' => $human ? User::ROLE_VERIFIER : 'system',
            'reason' => $override ? ($final > $suggested ? 'detail_evidence' : 'doubtful') : null,
            'note' => $override && abs($final - $suggested) > 10 ? 'ตัวอย่าง: ปรับตามรายละเอียดในรูป' : null,
        ])->forceFill(['created_at' => $reviewed])->saveQuietly();

        $item->forceFill([
            'proof_status' => Item::PROOF_PROOFED,
            'proof_confidence' => $final,
            'proofed_at' => $req->released_at,
        ])->saveQuietly();
    }

    private function returnedProof(Item $item, Carbon $issued, bool $keepItemStatus = false): void
    {
        $req = $this->newRequest($item, $issued, ProofRequest::STATUS_RETURNED);
        $reviewed = $issued->copy()->addHours(mt_rand(1, 8));
        $reason = ['R1', 'R2', 'R2', 'R3', 'R4'][mt_rand(0, 4)];
        $assessment = $this->fakeAssessment(30, 52);

        $req->forceFill([
            'auto_score' => $assessment['score'],
            'score_breakdown' => $assessment,
            'reason_code' => $reason,
            'admin_note' => $reason === 'R2' ? 'ถ่ายในที่สว่างขึ้นแล้วส่งใหม่ได้เลย' : null,
            'admin_id' => $this->verifier->id,
            'reviewed_at' => $reviewed,
            'released_at' => $this->releaseAfter($reviewed),
        ])->save();

        ConfidenceLog::create([
            'proof_request_id' => $req->id,
            'suggested_score' => $assessment['score'],
            'breakdown' => $assessment,
            'final_score' => null,
            'decision' => ProofRequest::STATUS_RETURNED,
            'actor_id' => $this->verifier->id,
            'actor_role' => User::ROLE_VERIFIER,
            'reason' => $reason,
        ])->forceFill(['created_at' => $reviewed])->saveQuietly();

        if (! $keepItemStatus) {
            $item->forceFill(['proof_status' => Item::PROOF_UNPROVEN])->saveQuietly();
        }
    }

    private function pendingProof(Item $item): void
    {
        $issued = now()->subHours(mt_rand(2, 20));
        $req = $this->newRequest($item, $issued, ProofRequest::STATUS_SUBMITTED);
        $this->proofPhotos($req, $item, $issued);
        $item->forceFill(['proof_status' => Item::PROOF_PENDING])->saveQuietly();
        // ให้ระบบคิดคะแนนและตัดสินว่าต้องเข้าคิวคนหรือไม่ เหมือนผู้ขายกดส่งจริง
        $this->stockVerifier->onSubmit($req);
    }

    private function proofPhotos(ProofRequest $req, Item $item, Carbon $issued): void
    {
        foreach (ProofRequest::requiredAnglesFor($item) as $i => $angle) {
            $captured = $issued->copy()->addMinutes(2 + $i);
            $tmp = tempnam(sys_get_temp_dir(), 'demo').'.jpg';
            file_put_contents($tmp, $this->placeholder($item->name, $angle.' (live)', 205 - $i * 15));
            $result = $this->images->watermark(new UploadedFile($tmp, 'demo.jpg', 'image/jpeg', null, true), $req->code, $captured);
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
    }

    /** คะแนนสำหรับประวัติเก่าที่ไม่มีรูปเหลือแล้ว */
    private function fakeAssessment(int $min = 58, int $max = 88): array
    {
        $score = mt_rand($min, $max);

        return [
            'score' => $score,
            'factors' => ['history_only' => $score],
            'inputs' => ['note' => 'ข้อมูลเดโม (รูปเก่าถูกลบแล้ว)'],
        ];
    }

    /** รอบปล่อยผลถัดไป 09:00 / 21:00 เวลาไทย */
    private function releaseAfter(Carbon $reviewed): Carbon
    {
        $tz = (string) config('proofstock.verifier.release_timezone', 'Asia/Bangkok');
        $local = $reviewed->copy()->setTimezone($tz);
        foreach ([0, 1] as $day) {
            foreach ((array) config('proofstock.verifier.release_times', ['09:00', '21:00']) as $time) {
                [$h, $m] = array_map('intval', explode(':', $time));
                $slot = $local->copy()->addDays($day)->setTime($h, $m);
                if ($slot->gt($local)) {
                    return $slot->utc();
                }
            }
        }

        return $reviewed->copy()->addHours(12);
    }

    // ---------------------------------------------------------------- ประวัติ 1 ปี

    /** ของที่ขายไปแล้ว + ออเดอร์ @return list<array{item: Item, order: Order}> */
    private function history(): array
    {
        $types = ItemType::pluck('id', 'slug');
        $sold = [];
        $weights = ['buyer' => 5, 'normal' => 3, 'careful' => 3, 'challenger' => 1];

        foreach (self::SOLD as $shopKey => $names) {
            $seller = $this->shops[$shopKey];
            $joinedDays = (int) $seller->created_at->diffInDays(now(), true);

            foreach ($names as $n => $name) {
                if (Item::where('user_id', $seller->id)->where('name', $name)->exists()) {
                    continue;
                }

                // กระจายตลอดปี · 3 ชิ้นแรกของร้านเกิดในสัปดาห์นี้ (การ์ดธุรกรรมวันนี้/7 วัน)
                $daysAgo = match (true) {
                    $n === 0 && in_array($shopKey, ['game', 'wear'], true) => 0,
                    $n === 0 => mt_rand(1, 6),
                    default => mt_rand(8, min(360, max(9, $joinedDays - 5))),
                };
                $listedAt = now()->subDays($daysAgo + mt_rand(3, 15))->subMinutes(mt_rand(0, 900));
                $soldAt = now()->subDays($daysAgo)->subMinutes(mt_rand(5, 600));
                if ($soldAt->lte($listedAt)) {
                    $soldAt = $listedAt->copy()->addHours(5);
                }
                $price = mt_rand(4, 90) * 100;

                $item = Item::create([
                    'user_id' => $seller->id,
                    'item_type_id' => $types[self::SHOPS[$shopKey][3] ?? 'electronics'] ?? $types->first(),
                    'name' => $name,
                    'price' => $price,
                    'description' => 'สินค้าที่ขายไปแล้ว (ประวัติเดโม)',
                    'status' => Item::STATUS_SOLD,
                    'no_defects' => mt_rand(0, 1) === 1,
                ]);
                $item->forceFill(['created_at' => $listedAt, 'updated_at' => $soldAt])->saveQuietly();

                if (mt_rand(1, 100) <= 70) {
                    $this->approvedProof($item, $listedAt->copy()->addHours(mt_rand(1, 20)), withPhotos: false);
                } elseif (mt_rand(1, 100) <= 40) {
                    $this->returnedProof($item, $listedAt->copy()->addHours(mt_rand(1, 20)));
                }

                $buyer = $this->weightedBuyer($weights, 3);
                $order = Order::create([
                    'order_number' => 'DEMO-'.strtoupper(Str::random(8)),
                    'buyer_id' => $buyer->id,
                    'seller_id' => $seller->id,
                    'item_id' => $item->id,
                    'item_name' => $name,
                    'item_price' => $price,
                    'points_used' => 0,
                    'total' => $price,
                    'status' => match (true) {
                        $daysAgo <= 1 => Order::STATUS_PENDING,
                        $daysAgo <= 6 => Order::STATUS_SHIPPING,
                        default => Order::STATUS_COMPLETED,
                    },
                ]);
                $order->forceFill(['created_at' => $soldAt, 'updated_at' => $soldAt])->saveQuietly();

                $sold[] = ['item' => $item->refresh(), 'order' => $order];
            }
        }

        return $sold;
    }

    /** สุ่มผู้ซื้อตามพฤติกรรม · $main = น้ำหนักของ buyer@stealth.test */
    private function weightedBuyer(array $weights, int $main = 1): User
    {
        $pool = [];
        foreach (self::BUYERS as $i => [, , , $kind]) {
            $pool = array_merge($pool, array_fill(0, $weights[$kind] ?? 0, $i));
        }
        $pool = array_merge($pool, array_fill(0, $main, count(self::BUYERS)));

        return $this->buyers[$pool[mt_rand(0, count($pool) - 1)]];
    }

    /** @param list<Item> $listed @param list<array{item: Item, order: Order}> $sold */
    private function challengeHistory(array $listed, array $sold): void
    {
        if (ChallengeStat::where('challenge_id', '>=', self::HISTORY_ID_START)->exists()) {
            return;
        }

        $rows = [];

        // ก่อนซื้อ ผู้ซื้อมัก challenge ก่อน (ของที่พิสูจน์แล้ว)
        foreach ($sold as ['item' => $item, 'order' => $order]) {
            if ($item->proof_status !== Item::PROOF_PROOFED) {
                continue;
            }
            $buyer = $this->buyers[array_search($order->buyer_id, array_map(fn ($b) => $b->id, $this->buyers), true)];
            $index = array_search($buyer->email, array_column(self::BUYERS, 0), true);
            $kind = $index === false ? 'normal' : self::BUYERS[$index][3];
            if (mt_rand(1, 100) <= ($kind === 'buyer' ? 35 : 70)) {
                $rows[] = $this->statRow($item, $buyer, $order->created_at->copy()->subHours(mt_rand(6, 60)), $this->outcome('before_buy'));
            }
            // คนอื่นที่ challenge แล้วไม่ได้ซื้อ
            foreach (range(1, mt_rand(0, 2)) as $_) {
                $other = $this->weightedBuyer(['challenger' => 6, 'careful' => 3, 'normal' => 2]);
                if ($other->id !== $buyer->id) {
                    $rows[] = $this->statRow($item, $other, $order->created_at->copy()->subDays(mt_rand(1, 4)), $this->outcome('any'));
                }
            }
        }

        // ของที่ยังขายอยู่ (พิสูจน์แล้ว)
        foreach ($listed as $item) {
            if ($item->proof_status !== Item::PROOF_PROOFED) {
                continue;
            }
            $age = max(1, (int) $item->created_at->diffInDays(now(), true));
            foreach (range(1, mt_rand(0, 3)) as $_) {
                $buyer = $this->weightedBuyer(['challenger' => 5, 'careful' => 3, 'normal' => 2, 'buyer' => 1]);
                $rows[] = $this->statRow($item, $buyer, now()->subDays(mt_rand(1, $age))->subHours(mt_rand(0, 20)), $this->outcome('any'));
            }
        }

        // ผู้ซื้อสาย challenge: เยอะแต่ซื้อน้อย
        $challenger = $this->buyer('challenger');
        $proofedSold = array_values(array_filter($sold, fn ($s) => $s['item']->proof_status === Item::PROOF_PROOFED));
        foreach (range(1, 18) as $_) {
            $s = $proofedSold[mt_rand(0, count($proofedSold) - 1)];
            $rows[] = $this->statRow($s['item'], $challenger, $s['order']->created_at->copy()->subDays(mt_rand(1, 5)), $this->outcome('any'));
        }

        foreach (array_chunk($rows, 100) as $chunk) {
            ChallengeStat::insert($chunk);
        }
    }

    private function outcome(string $when): string
    {
        $r = mt_rand(1, 100);
        if ($when === 'before_buy') {
            return $r <= 92 ? Challenge::STATUS_PASSED : Challenge::STATUS_WITHDRAWN;
        }

        return match (true) {
            $r <= 68 => Challenge::STATUS_PASSED,
            $r <= 76 => Challenge::STATUS_FAILED,
            $r <= 87 => Challenge::STATUS_EXPIRED,
            $r <= 95 => Challenge::STATUS_WITHDRAWN,
            default => Challenge::STATUS_REJECTED,
        };
    }

    private function statRow(Item $item, User $buyer, Carbon $opened, string $outcome): array
    {
        $answered = in_array($outcome, [Challenge::STATUS_PASSED, Challenge::STATUS_FAILED], true);
        $responseSeconds = $answered ? mt_rand(4, 270) * 60 : null;
        $responded = $answered ? $opened->copy()->addSeconds($responseSeconds) : null;
        $resolved = match ($outcome) {
            Challenge::STATUS_EXPIRED => $opened->copy()->addHours(Challenge::responseHours()),
            Challenge::STATUS_WITHDRAWN, Challenge::STATUS_REJECTED => $opened->copy()->addMinutes(mt_rand(20, 200)),
            default => $responded->copy()->addMinutes(mt_rand(5, 600)),
        };
        $fee = mt_rand(1, 100) <= 15 ? max(20, (int) ceil($item->price * 0.003)) : 0;
        $feeStatus = match (true) {
            $fee === 0 => ChallengeStat::FEE_REFUNDED,
            $outcome === Challenge::STATUS_PASSED => mt_rand(0, 1) ? ChallengeStat::FEE_CREDITED : ChallengeStat::FEE_KEPT,
            $outcome === Challenge::STATUS_REJECTED => ChallengeStat::FEE_KEPT,
            default => ChallengeStat::FEE_REFUNDED,
        };

        return [
            'challenge_id' => $this->historyId++,
            'item_id' => $item->id,
            'buyer_id' => $buyer->id,
            'seller_id' => $item->user_id,
            'outcome' => $outcome,
            'buyer_verdict' => match ($outcome) {
                Challenge::STATUS_PASSED => mt_rand(1, 100) <= 85 ? 'match' : 'auto',
                Challenge::STATUS_FAILED => 'mismatch',
                default => null,
            },
            'photo_count' => mt_rand(1, 3),
            'opened_at' => $opened,
            'responded_at' => $responded,
            'response_seconds' => $responseSeconds,
            'resolved_at' => $resolved,
            'fee_points' => $fee,
            'fee_status' => $feeStatus,
            'fee_settled_at' => $fee > 0 ? $resolved : null,
            'created_at' => $opened,
            'updated_at' => $resolved,
        ];
    }

    // ---------------------------------------------------------------- สถานการณ์ที่ใช้เดโม

    /** ร้านของใช้ในบ้าน: Flag ที่ Supervisor ยืนยันแล้ว → strike 1 (เตือน) */
    private function strike(): void
    {
        $shop = $this->shops['home'];
        if ($shop->strikes()->exists()) {
            return;
        }

        $item = Item::where('user_id', $shop->id)->where('name', 'โคมไฟตั้งโต๊ะ IKEA')->first();
        $flag = Flag::create([
            'seller_id' => $shop->id,
            'item_id' => $item?->id,
            'proof_request_id' => $item?->proofRequests()->latest('id')->value('id'),
            'source' => Flag::SOURCE_VERIFIER,
            'reason_code' => 'F3',
            'note' => '(ตัวอย่าง) รูปซ้ำกับประกาศของร้านอื่น',
            'reporter_id' => $this->verifier->id,
        ]);
        $flag->forceFill(['created_at' => now()->subDays(12)])->saveQuietly();

        $this->moderation->confirm($flag, $this->supervisor, 'ตรวจแล้วรูปซ้ำจริง (ข้อมูลเดโม)');
    }

    /** challenge ที่กำลังเปิดอยู่ ให้ลองตอบได้ทันที */
    private function liveChallenges(): void
    {
        $samples = [
            ['careful', 'game', 'Nintendo Switch OLED สีขาว', 'ถ่ายด้านล่างให้เห็นเลข serial', 2],
            ['normal', 'wear', 'นาฬิกา Casio G-Shock DW-5600', 'ถ่ายด้านหลังตัวเรือนให้เห็นรหัสรุ่น', 1],
        ];

        foreach ($samples as [$kind, $shopKey, $itemName, $text, $photos]) {
            $item = Item::where('user_id', $this->shops[$shopKey]->id)->where('name', $itemName)->first();
            $buyer = $this->buyer($kind);
            if (! $item || ! $item->isListed() || Challenge::where('item_id', $item->id)->where('buyer_id', $buyer->id)->exists()) {
                continue;
            }
            $this->challenges->create($item, $buyer, $text, $photos);
        }
    }

    /** ตัวอย่างที่ Dashboard ควรจับได้: ผู้ซื้อ challenge ถี่ใน 1 ชม. (แล้วยกเลิก) */
    private function spamSamples(array $listed): void
    {
        $challenger = $this->buyer('challenger');
        if (Challenge::where('buyer_id', $challenger->id)->exists()) {
            return;
        }

        $targets = array_values(array_filter($listed, fn (Item $i) => $i->hasActiveProof() && $i->isListed()));
        foreach (array_slice($targets, 0, 5) as $n => $item) {
            $code = Codes::challengeCode();
            $salt = Str::random(32);
            $text = 'ขอดูรูปด้านหลังอีกครั้ง';
            $opened = now()->subMinutes(50 - $n * 9);

            $c = Challenge::create([
                'item_id' => $item->id,
                'buyer_id' => $challenger->id,
                'seller_id' => $item->user_id,
                'code' => $code,
                'request_text' => $text,
                'photo_count' => 1,
                'angles' => array_slice(Challenge::SHOT_SLOTS, 0, 1),
                'salt' => $salt,
                'commitment_hash' => Challenge::computeRequestCommitment($code, $text, 1, $salt),
                'status' => Challenge::STATUS_WITHDRAWN,
                'result_visible_until' => now()->addHours(Challenge::resultVisibleHours()),
                'fee_points' => 0,
            ]);
            $c->forceFill(['created_at' => $opened, 'updated_at' => $opened->copy()->addMinutes(4)])->saveQuietly();

            ChallengeStat::create([
                'challenge_id' => $c->id,
                'item_id' => $item->id,
                'buyer_id' => $challenger->id,
                'seller_id' => $item->user_id,
                'outcome' => Challenge::STATUS_WITHDRAWN,
                'photo_count' => 1,
                'opened_at' => $opened,
                'resolved_at' => $opened->copy()->addMinutes(4),
                'fee_points' => 0,
                'fee_status' => ChallengeStat::FEE_REFUNDED,
            ]);
        }
    }

    /** request ต่อนาที 60 นาทีล่าสุด (มีช่วงพีคช่วงหนึ่ง) */
    private function requestMetrics(): void
    {
        $now = now()->startOfMinute();
        $rows = [];
        for ($i = 60; $i >= 1; $i--) {
            $minute = $now->copy()->subMinutes($i);
            $base = mt_rand(40, 110);
            $rows[] = [
                'minute' => $minute->toDateTimeString(),
                'hits' => $i >= 22 && $i <= 26 ? $base + mt_rand(250, 420) : $base,
            ];
        }
        DB::table('request_metrics')->upsert($rows, ['minute'], ['hits']);
    }

    /** รูปตัวอย่าง (GD) — ไม่มี EXIF */
    private function placeholder(string $name, string $label, int $shade): string
    {
        $img = imagecreatetruecolor(720, 720);
        imagefill($img, 0, 0, imagecolorallocate($img, $shade, $shade, $shade - 6));
        imagefilledrectangle($img, 200, 200, 520, 520, imagecolorallocate($img, 25, 25, 25));
        $text = strtoupper($label);
        imagestring($img, 5, (int) (360 - strlen($text) * 4.5), 350, $text, imagecolorallocate($img, 240, 240, 240));
        ob_start();
        imagejpeg($img, null, 85);
        imagedestroy($img);

        return (string) ob_get_clean();
    }
}
