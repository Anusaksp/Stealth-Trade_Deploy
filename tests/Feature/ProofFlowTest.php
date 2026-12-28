<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Order;
use App\Models\ProofRequest;
use App\Models\User;
use Database\Seeders\ItemTypeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProofFlowTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private User $buyer;
    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->seed(ItemTypeSeeder::class);
        [$this->seller, $this->buyer, $this->admin] = User::factory()->count(3)->create();
        $this->admin->forceFill(['is_admin' => true])->save();
    }

    private function jpg(): UploadedFile
    {
        // JPEG เล็กที่สุดพร้อม EXIF ปลอม ไม่ต้องพึ่ง GD
        $exif = "Exif\0\0GPS-SECRET";
        $bytes = "\xFF\xD8\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr(base64_decode(
            '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='), 2);

        return UploadedFile::fake()->createWithContent('a.jpg', $bytes);
    }

    private function payload(array $over = []): array
    {
        return [...[
            'name' => 'หูฟัง Sony', 'price' => 5400, 'description' => 'สภาพดี',
            'item_type_id' => ItemType::first()->id, 'condition' => Item::CONDITIONS[2], 'warranty' => 'ไม่มีประกัน',
            'accessories' => ['กล่อง'], 'ship_from_province' => 'ชลบุรี',
            'images' => [$this->jpg(), $this->jpg()],
        ], ...$over];
    }

    private function item(): Item
    {
        $this->actingAs($this->seller)->post('/items', $this->payload())->assertSessionHasNoErrors();

        return Item::latest('id')->first();
    }

    private function shoot(string $base, array $angles): void
    {
        $code = $this->postJson("$base/code")->assertOk()->json('code');
        foreach ($angles as $angle) {
            $this->post("$base/photos", ['angle' => $angle, 'code' => $code, 'photo' => $this->jpg()], ['Accept' => 'application/json'])->assertOk();
        }
    }

    private function submitted(): array
    {
        $item = $this->item();
        $this->shoot("/items/{$item->id}/proof", ProofRequest::ANGLES);
        $this->post("/items/{$item->id}/proof/submit")->assertRedirect();

        return [$item->fresh(), ProofRequest::first()];
    }

    public function test_listing_takes_one_to_five_images(): void
    {
        $this->actingAs($this->seller);
        $jpgs = fn (int $n) => array_map(fn () => $this->jpg(), range(1, $n));
        $this->post('/items', $this->payload(['images' => []]))->assertSessionHasErrors('images');
        $this->post('/items', $this->payload(['images' => $jpgs(6)]))->assertSessionHasErrors('images');
        $this->post('/items', $this->payload(['images' => $jpgs(5)]))->assertSessionHasNoErrors();
        $item = Item::first();
        $this->assertSame(5, $item->images()->count());
        $this->assertStringNotContainsString('GPS-SECRET', Storage::get($item->images->first()->path));

        // แก้ไข: เก็บ 2 เพิ่ม 1, ห้ามเกิน 5 และห้ามเหลือ 0
        $keep = $item->images()->limit(2)->pluck('id')->all();
        $this->post("/items/{$item->id}", $this->payload(['keep' => $keep, 'images' => $jpgs(4)]))->assertSessionHasErrors('images');
        $this->post("/items/{$item->id}", $this->payload(['images' => []]))->assertSessionHasErrors('images');
        $this->post("/items/{$item->id}", $this->payload(['keep' => $keep, 'images' => $jpgs(1)]))->assertSessionHasNoErrors();
        $this->assertSame(3, $item->images()->count());
        $this->assertSame($keep, $item->images()->limit(2)->pluck('id')->all());
    }

    public function test_seller_proof_then_admin_approves(): void
    {
        [$item, $proof] = $this->submitted();
        $this->assertSame('pending', $item->proof_status);
        $this->assertSame(1, $this->admin->notifications()->count());

        $this->actingAs($this->buyer)->get("/admin/proofs/{$proof->id}")->assertRedirect('/admin/login');
        $this->actingAs($this->admin, 'admin')->get("/admin/proofs/{$proof->id}")->assertOk();
        $this->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'reject', 'match_label' => 'no'])->assertSessionHasErrors('reject_reason');
        $this->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'approve', 'match_label' => 'yes'])->assertSessionHasNoErrors();

        $item->refresh();
        $this->assertSame('verified', $item->proof_status);
        $this->assertSame($proof->score, $item->proof_score);
        // ตัดสินซ้ำไม่มีผล
        $this->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'reject', 'match_label' => 'no', 'reject_reason' => 'R4']);
        $this->assertSame('verified', $item->fresh()->proof_status);
    }

    public function test_reject_lets_seller_retry_and_editing_drops_badge(): void
    {
        [$item, $proof] = $this->submitted();
        $this->actingAs($this->admin, 'admin')->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'reject', 'match_label' => 'no', 'reject_reason' => 'R3']);
        $this->assertSame('rejected', $item->fresh()->proof_status);
        $this->actingAs($this->seller)->get("/items/{$item->id}/proof/camera")->assertOk();

        $item->setProof('verified', 80);
        $payload = $this->payload(['price' => 5000]);
        unset($payload['images']);
        $payload['keep'] = $item->images()->pluck('id')->all();
        $this->post("/items/{$item->id}", $payload)->assertSessionHasNoErrors();
        $this->assertSame('verified', $item->fresh()->proof_status);
        $this->post("/items/{$item->id}", [...$payload, 'name' => 'ของคนละชิ้น']);
        $this->assertSame('none', $item->fresh()->proof_status);
    }

    public function test_expired_code_is_refused_and_incomplete_cannot_submit(): void
    {
        $item = $this->item();
        $this->shoot("/items/{$item->id}/proof", ['front']);
        $old = ProofRequest::first()->code;
        $this->post("/items/{$item->id}/proof/submit");
        $this->assertSame('none', $item->fresh()->proof_status);

        $this->travel(16)->minutes();
        $this->post("/items/{$item->id}/proof/photos", ['angle' => 'back', 'code' => $old, 'photo' => $this->jpg()], ['Accept' => 'application/json'])->assertStatus(409);
        $this->assertNotSame($old, $this->postJson("/items/{$item->id}/proof/code")->json('code'));
        $this->assertFalse($this->postJson("/items/{$item->id}/proof/code")->json('photos.0.code_ok'));
    }

    public function test_admin_cannot_review_own_item(): void
    {
        [, $proof] = $this->submitted();
        $this->seller->forceFill(['is_admin' => true])->save();
        $this->actingAs($this->seller->fresh(), 'admin')->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'approve', 'match_label' => 'yes'])->assertForbidden();
    }

    public function test_challenge_round_trip_and_privacy(): void
    {
        $item = $this->item();
        $this->post("/items/{$item->id}/challenges", ['kind' => 'custom', 'body' => 'ถ่ายด้านล่าง', 'photo_count' => 1])->assertForbidden();

        $this->actingAs($this->buyer);
        $this->post("/items/{$item->id}/challenges", ['kind' => 'custom', 'body' => 'ขอเบอร์โทรหน่อย', 'photo_count' => 1])->assertSessionHasErrors('body');
        $this->post("/items/{$item->id}/challenges", ['kind' => 'custom', 'body' => 'ถ่ายด้านล่างให้เห็น serial', 'photo_count' => 2])->assertSessionHasNoErrors();
        $this->post("/items/{$item->id}/challenges", ['kind' => 'custom', 'body' => 'ถ่ายอีกครั้งนะ', 'photo_count' => 1])->assertSessionHasErrors('body');
        $c = Challenge::first();

        $this->actingAs($this->seller);
        $this->shoot("/challenges/{$c->id}", ['shot1']);
        $this->post("/challenges/{$c->id}/submit")->assertSessionHas('error');
        $this->shoot("/challenges/{$c->id}", ['shot2']);
        $photo = $c->photos()->first();
        $this->actingAs($this->buyer)->get("/proof-photos/{$photo->id}")->assertForbidden();
        $this->actingAs($this->seller)->post("/challenges/{$c->id}/submit");
        $this->assertSame('answered', $c->fresh()->status);

        $this->actingAs($this->buyer)->get("/proof-photos/{$photo->id}")->assertOk();
        $this->get("/challenges/{$c->id}")->assertOk();
        $this->get("/images/{$photo->path}")->assertNotFound();
        auth()->forgetGuards();
        $this->flushSession();
        $this->actingAs($this->admin, 'admin')->get("/proof-photos/{$photo->id}")->assertForbidden();
    }

    public function test_challenge_limit_and_expiry(): void
    {
        $items = [$this->item(), $this->item(), $this->item(), $this->item()];
        $this->actingAs($this->buyer);
        foreach ($items as $i => $item) {
            $r = $this->post("/items/{$item->id}/challenges", ['kind' => 'custom', 'body' => 'เปิดเครื่องให้เห็นหน้าจอ', 'photo_count' => 1]);
            $i < 3 ? $r->assertSessionHasNoErrors() : $r->assertSessionHasErrors('body');
        }
        $this->travel(301)->minutes();
        $this->get('/notifications')->assertOk();
        $this->assertSame(3, Challenge::where('status', 'expired')->count());
        $this->assertSame(3, $this->buyer->notifications()->count());
    }

    private function challenge(array $data): \Illuminate\Testing\TestResponse
    {
        return $this->actingAs($this->buyer)->post("/items/{$this->item->id}/challenges", ['photo_count' => 1, ...$data]);
    }

    private Item $item;

    public function test_preset_and_custom_quotas_are_separate_and_reset_at_ten_pm(): void
    {
        $this->travelTo(now('Asia/Bangkok')->setTime(21, 0));
        $this->item = $this->item();
        $close = fn () => Challenge::where('status', 'pending')->update(['status' => 'answered']);

        $this->challenge(['kind' => 'preset', 'preset' => 'nope'])->assertSessionHasErrors('preset');
        for ($i = 0; $i < 5; $i++) {
            $this->challenge(['kind' => 'preset', 'preset' => 'serial'])->assertSessionHasNoErrors();
            $close();
        }
        $this->challenge(['kind' => 'preset', 'preset' => 'serial'])->assertSessionHasErrors('body');
        for ($i = 0; $i < 3; $i++) {
            $this->challenge(['kind' => 'custom', 'body' => 'ขอดูมุมบนหน่อย'])->assertSessionHasNoErrors();
            $close();
        }
        $this->challenge(['kind' => 'custom', 'body' => 'ขอดูมุมบนหน่อย'])->assertSessionHasErrors('body');

        $this->travelTo(now('Asia/Bangkok')->setTime(22, 0, 1));
        $this->assertSame(5, Challenge::quota($this->buyer->id)['preset']['left']);
        $this->assertSame(3, Challenge::quota($this->buyer->id)['custom']['left']);
    }

    public function test_decline_needs_typed_reason_and_refunds_unless_severe(): void
    {
        $this->item = $this->item();
        $this->challenge(['kind' => 'preset', 'preset' => 'power']);
        $c = Challenge::first();
        $this->post("/challenges/{$c->id}/decline", ['note' => 'ไม่ได้'])->assertForbidden();

        $this->actingAs($this->seller)->post("/challenges/{$c->id}/decline", ['reasons' => ['busy']])->assertSessionHasErrors('note');
        $this->post("/challenges/{$c->id}/decline", ['note' => 'วันนี้ไม่อยู่บ้าน'])->assertSessionHasNoErrors();
        $this->assertSame('declined', $c->fresh()->status);
        $this->assertSame(5, Challenge::quota($this->buyer->id)['preset']['left']);
        $this->assertSame(0, $this->admin->notifications()->count());

        $this->challenge(['kind' => 'custom', 'body' => 'ข้อความไม่เหมาะสม']);
        $c = Challenge::latest('id')->first();
        $this->actingAs($this->seller)->post("/challenges/{$c->id}/decline", ['note' => 'พูดจาคุกคาม', 'reasons' => ['busy', 'sexual']])->assertSessionHasNoErrors();
        $this->assertSame(2, Challenge::quota($this->buyer->id)['custom']['left']);
        $this->assertSame(1, $this->admin->notifications()->count());
        $this->actingAs($this->buyer)->get("/challenges/{$c->id}")->assertOk();
    }

    public function test_checkout_holds_money_until_received(): void
    {
        $item = $this->item();
        $address = Address::create(['user_id' => $this->buyer->id, 'recipient_name' => 'ก', 'address_line' => 'ข']);
        $order = ['item_id' => $item->id, 'address_id' => $address->id, 'accept' => true];
        $this->actingAs($this->buyer);

        $this->post('/orders', $order)->assertSessionHasErrors('balance');
        $this->assertSame('available', $item->fresh()->status);

        $this->buyer->profile()->updateOrCreate([], ['balance' => 6000]);
        $this->post('/orders', $order)->assertSessionHasNoErrors();
        $this->assertEquals(600, $this->buyer->profile()->first()->balance);
        $this->post('/orders', $order)->assertSessionHasErrors('item_id');

        $o = Order::first();
        $this->patch("/orders/{$o->id}/receive");
        $this->assertSame('pending_shipment', $o->fresh()->status);
        $this->actingAs($this->seller)->patch("/orders/{$o->id}/advance");
        $this->patch("/orders/{$o->id}/receive")->assertForbidden();
        $this->actingAs($this->buyer)->patch("/orders/{$o->id}/receive");
        $this->patch("/orders/{$o->id}/receive"); // กดซ้ำต้องไม่จ่ายซ้ำ
        $this->assertEquals(5400, $this->seller->profile()->first()->balance);
    }
}
