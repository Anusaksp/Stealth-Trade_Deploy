<?php

namespace Tests\Feature;

use App\Models\HandoffToken;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\ProofPhoto;
use App\Models\ProofRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

class ProofStockTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
        $this->withoutVite();
    }

    private function listingPayload(array $override = []): array
    {
        $type = ItemType::firstOrCreate(['slug' => 'books'], ['name' => 'หนังสือ']);

        return array_merge([
            'name' => 'หนังสือหายาก',
            'price' => '450',
            'item_type_id' => $type->id,
            'description' => 'สภาพดี',
            'no_defects' => '0',
            'defects' => [['description' => 'มุมปกพับ', 'position' => 'มุมขวาบน', 'photo' => $this->jpeg()]],
            'photos' => [
                'front' => $this->jpegWithExif(),
                'back' => $this->jpeg(),
                'side' => $this->jpeg(),
            ],
        ], $override);
    }

    public function test_listing_requires_all_four_angles(): void
    {
        $seller = $this->seller();
        $payload = $this->listingPayload();
        unset($payload['photos']['back']);

        $this->actingAs($seller)->post(route('items.store'), $payload)
            ->assertSessionHasErrors('photos.back');

        $this->assertSame(0, Item::count());
    }

    public function test_listing_requires_defects_or_no_defects_flag(): void
    {
        $seller = $this->seller();

        $this->actingAs($seller)->post(route('items.store'), $this->listingPayload(['defects' => []]))
            ->assertSessionHasErrors('defects');

        $this->actingAs($seller)->post(route('items.store'), $this->listingPayload(['defects' => [], 'no_defects' => '1']))
            ->assertSessionDoesntHaveErrors();

        $this->assertSame(1, Item::count());
    }

    public function test_listing_without_defects_skips_defect_photo(): void
    {
        $seller = $this->seller();
        $payload = $this->listingPayload(['defects' => [], 'no_defects' => '1']);

        $this->actingAs($seller)->post(route('items.store'), $payload)
            ->assertSessionDoesntHaveErrors();

        $this->assertSame(['front', 'back', 'side'], Item::firstOrFail()->images()->pluck('angle')->all());
    }

    public function test_listing_accepts_any_number_of_extra_photos_after_angles(): void
    {
        $seller = $this->seller();
        $payload = $this->listingPayload(['extra_photos' => [$this->jpeg(), $this->jpeg(), $this->jpeg()]]);

        $this->actingAs($seller)->post(route('items.store'), $payload)->assertSessionDoesntHaveErrors();

        $this->assertSame(
            ['front', 'back', 'side', 'defect_serial', null, null, null],
            Item::firstOrFail()->images()->pluck('angle')->all(),
        );
    }

    public function test_listing_stores_one_photo_per_defect(): void
    {
        $seller = $this->seller();
        $payload = $this->listingPayload(['defects' => [
            ['description' => 'มุมปกพับ', 'position' => 'มุมขวาบน', 'photo' => $this->jpeg()],
            ['description' => 'รอยปากกา', 'position' => 'หน้า 12', 'photo' => $this->jpeg()],
        ]]);

        $this->actingAs($seller)->post(route('items.store'), $payload)->assertSessionDoesntHaveErrors();

        $item = Item::firstOrFail();
        $this->assertSame(2, $item->defects()->count());
        $this->assertSame(['front', 'back', 'side', 'defect_serial', 'defect'], $item->images()->pluck('angle')->all());

        // ตำหนิที่ 2 ไม่มีรูป → ไม่ผ่าน
        $payload['defects'][1]['photo'] = null;
        $this->actingAs($seller)->post(route('items.store'), $payload)->assertSessionHasErrors('defects.1.photo');
    }

    public function test_listing_with_defects_still_requires_defect_photo(): void
    {
        $seller = $this->seller();
        $payload = $this->listingPayload();
        unset($payload['defects'][0]['photo']);

        $this->actingAs($seller)->post(route('items.store'), $payload)
            ->assertSessionHasErrors('defects.0.photo');

        $this->assertSame(0, Item::count());
    }

    public function test_listing_stores_four_angles_strips_exif_and_redirects_to_proof_intro(): void
    {
        $seller = $this->seller();

        $res = $this->actingAs($seller)->post(route('items.store'), $this->listingPayload());

        $item = Item::firstOrFail();
        $res->assertRedirect(route('items.proof.intro', $item));
        $this->assertSame(Item::PROOF_UNPROVEN, $item->proof_status);
        $this->assertSame(['front', 'back', 'side', 'defect_serial'], $item->images()->pluck('angle')->all());
        $this->assertSame(1, $item->defects()->count());

        $front = Storage::get($item->images()->where('angle', 'front')->value('path'));
        $this->assertStringNotContainsString('Exif', $front);
        $this->assertStringNotContainsString('GPSLatitude', $front);
        $this->assertStringNotContainsString('SecretPhone', $front);
    }

    public function test_capture_rejects_upload_without_valid_token(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);

        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1']);

        // ไม่มี token จริง
        $this->actingAs($seller)->upload('not-a-real-token', 'front')->assertNotFound();

        $token = $this->openCamera(route('items.proof.capture', $item));

        // ไม่ได้มาจากหน้า capture ของแอป
        $this->actingAs($seller)->upload($token, 'front', [], false)->assertForbidden();

        // token ของคนอื่น
        $this->actingAs($this->seller())->upload($token, 'front')->assertForbidden();

        // มุมที่ไม่อยู่ในโจทย์
        $this->actingAs($seller)->upload($token, 'left')->assertUnprocessable();

        // ไม่ใช่ไฟล์ภาพ
        $this->actingAs($seller)->upload($token, 'front', [
            'photo' => \Illuminate\Http\UploadedFile::fake()->create('a.pdf', 10, 'application/pdf'),
        ])->assertUnprocessable();

        // token หมดอายุ
        $this->travel(16)->minutes();
        $this->actingAs($seller)->upload($token, 'front')->assertStatus(410);

        $this->assertSame(0, ProofPhoto::count());
    }

    public function test_capture_from_desktop_is_forbidden(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);
        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1']);
        $token = $this->openCamera(route('items.proof.capture', $item));

        $this->actingAs($seller)
            ->withHeaders(['User-Agent' => self::DESKTOP_UA, 'X-Capture-Client' => 'stealth-camera', 'Accept' => 'application/json'])
            ->post('/capture/'.$token, ['photo' => $this->jpeg(), 'angle' => 'front'])
            ->assertForbidden();
    }

    public function test_desktop_camera_route_shows_qr_and_handoff_is_single_use(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);
        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1']);

        $res = $this->actingAs($seller)->desktop()->get(route('items.proof.capture', $item));
        $res->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Proof/OpenOnMobile')
            ->where('expiresInMinutes', 10)
            ->has('qrUrl'));

        $qrUrl = $res->viewData('page')['props']['qrUrl'];
        $this->assertStringContainsString('/proof/'.$item->id.'/start?t=', $qrUrl);
        $this->assertSame(1, HandoffToken::count());

        // มือถือ (ยังไม่ล็อกอิน) สแกน QR
        auth()->logout();
        $path = parse_url($qrUrl, PHP_URL_PATH).'?'.parse_url($qrUrl, PHP_URL_QUERY);
        $this->mobile()->get($path)->assertRedirect('/items/'.$item->id.'/proof/capture');
        $this->assertAuthenticatedAs($seller);

        // ใช้ซ้ำไม่ได้
        auth()->logout();
        $this->mobile()->get($path)->assertStatus(410);
        $this->assertGuest();
    }

    public function test_qr_expires_after_ten_minutes(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);
        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1']);
        $qrUrl = $this->actingAs($seller)->desktop()->get(route('items.proof.capture', $item))->viewData('page')['props']['qrUrl'];

        auth()->logout();
        $this->travel(11)->minutes();
        $path = parse_url($qrUrl, PHP_URL_PATH).'?'.parse_url($qrUrl, PHP_URL_QUERY);
        $this->mobile()->get($path)->assertStatus(410);
    }

    public function test_proof_takes_two_to_six_photos_with_front_back_and_defect_required(): void
    {
        $seller = $this->seller();

        // ไม่มีตำหนิ: บังคับหน้า + หลัง ที่เหลือเลือกถ่ายเพิ่ม (รวม 5 มุม) ไม่มีช่องตำหนิ
        $clean = $this->itemFor($seller, attrs: ['no_defects' => true]);
        $this->actingAs($seller)->post(route('items.proof.start', $clean), ['confirm' => '1']);
        $token = $this->openCamera(route('items.proof.capture', $clean));
        $angles = $this->actingAs($seller)->mobile()->get(route('items.proof.capture', $clean))
            ->viewData('page')['props']['angles'];
        $this->assertSame(['front', 'back', 'side', 'side_other', 'top'], array_column($angles, 'key'));
        $this->assertSame(['front', 'back'], array_column(array_filter($angles, fn ($a) => $a['required']), 'key'));
        $this->actingAs($seller)->upload($token, 'defect_serial')->assertUnprocessable();

        // ถ่ายแค่หน้า → ส่งไม่ได้ · หน้า + หลัง (2 รูป) → ส่งได้
        $this->actingAs($seller)->upload($token, 'front')->assertCreated();
        $this->actingAs($seller)->post(route('items.proof.submit', $clean))->assertSessionHas('error');
        $this->actingAs($seller)->upload($token, 'back')->assertCreated();
        $this->actingAs($seller)->post(route('items.proof.submit', $clean))->assertSessionHasNoErrors()->assertSessionMissing('error');
        $this->assertSame(Item::PROOF_PENDING, $clean->fresh()->proof_status);

        // มีตำหนิ: บังคับรูปตำหนิด้วย (รวม 6 มุม)
        $dented = $this->itemFor($seller, attrs: ['no_defects' => false]);
        $this->actingAs($seller)->post(route('items.proof.start', $dented), ['confirm' => '1']);
        $token = $this->openCamera(route('items.proof.capture', $dented));
        $angles = $this->actingAs($seller)->mobile()->get(route('items.proof.capture', $dented))
            ->viewData('page')['props']['angles'];
        $this->assertCount(6, $angles);
        $this->actingAs($seller)->upload($token, 'front')->assertCreated();
        $this->actingAs($seller)->upload($token, 'back')->assertCreated();
        $this->actingAs($seller)->post(route('items.proof.submit', $dented))->assertSessionHas('error');
        $this->actingAs($seller)->upload($token, 'defect_serial')->assertCreated();
        $this->actingAs($seller)->post(route('items.proof.submit', $dented))->assertSessionMissing('error');
    }

    public function test_camera_page_tells_browser_to_resize_photos(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);
        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1']);

        $this->actingAs($seller)->mobile()->get(route('items.proof.capture', $item))
            ->assertInertia(fn (\Inertia\Testing\AssertableInertia $p) => $p
                ->where('resize.max_side', 1600)
                ->where('resize.max_kb', 1024));
    }

    public function test_full_proof_flow_watermarks_and_verifier_approves_once(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);

        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1'])
            ->assertRedirect(route('items.proof.capture', $item));
        $token = $this->openCamera(route('items.proof.capture', $item));
        $req = ProofRequest::firstOrFail();

        // ถ่าย 4 รูป (บังคับ 2 + เสริม 2)
        foreach (['front', 'back', 'side', 'side_other'] as $angle) {
            $this->actingAs($seller)->upload($token, $angle)->assertCreated()
                ->assertJsonPath('photo.code', $req->code);
        }

        // มุมซ้ำต้องตั้งใจถ่ายใหม่ (retake)
        $this->actingAs($seller)->upload($token, 'front')->assertUnprocessable();
        $this->actingAs($seller)->upload($token, 'front', ['retake' => '1'])->assertCreated();
        $this->assertSame(4, $req->photos()->count());

        $photo = $req->photos()->first();
        $bytes = Storage::get($photo->path);
        $this->assertSame($photo->sha256, hash('sha256', $bytes));
        $this->assertSame($req->code, $photo->watermark_code);
        $this->assertNotNull($photo->quality);

        // รูปพิสูจน์ไม่หลุดผ่าน /images สาธารณะ
        $this->get('/images/'.$photo->path)->assertNotFound();
        // ผู้ซื้อดูรูปพิสูจน์ไม่ได้
        $this->actingAs(User::factory()->create())->get(route('proof-photos.show', $photo))->assertForbidden();
        $this->actingAs($seller)->get(route('proof-photos.show', $photo))->assertOk();

        $this->actingAs($seller)->post(route('items.proof.submit', $item))
            ->assertRedirect(route('items.proof.review', $item))
            ->assertSessionHas('success', 'ส่งแล้ว ระบบจะแจ้งผลภายใน 1-2 วัน');
        $this->assertSame(Item::PROOF_PENDING, $item->fresh()->proof_status);

        // รูปทดสอบเป็นภาพดำล้วน → คุณภาพ 0 → คะแนน 20+20+0+12+5 = 57 < 60 → ส่งให้คนตรวจ
        $req->refresh();
        $this->assertSame(ProofRequest::STATUS_SUBMITTED, $req->status);
        $this->assertSame(ProofRequest::REVIEW_LOW_SCORE, $req->review_reason);
        $this->assertSame(57, $req->auto_score);

        // ผู้ใช้ทั่วไป / Platform Admin → 403
        $this->actingAs($seller)->get(route('verifier.proofs.index'))->assertForbidden();
        $this->actingAs($this->staff('admin'))->get(route('verifier.proofs.index'))->assertForbidden();

        $verifier = $this->staff('verifier');
        $this->actingAs($verifier)->get(route('proof-photos.show', $photo))->assertOk();

        $this->actingAs($verifier)->get(route('verifier.proofs.show', $req))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Verifier/Proofs/Show')
                ->where('sellerCode', fn ($code) => str_starts_with($code, '#S-'))
                ->where('watermark.matched', 4)
                ->where('assessment.factors.photos', 20)
                ->where('assessment.factors.watermark', 20));
        $verifierJson = $this->pageJson($this->actingAs($verifier)->get(route('verifier.proofs.show', $req)));
        $this->assertStringNotContainsString($seller->email, $verifierJson);
        $this->assertStringNotContainsString($seller->name, $verifierJson);

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'approve', 'listing_match' => 'match'])
            ->assertRedirect(route('verifier.proofs.index'));

        // ตัดสินแล้วแต่ยังไม่ปล่อยผล → ผู้ขายยังเห็นว่ารอ
        $this->assertSame(Item::PROOF_PENDING, $item->fresh()->proof_status);
        $this->actingAs($seller)->get(route('items.proof.review', $item))
            ->assertInertia(fn (Assert $page) => $page->where('request.status', 'waiting')->where('request.confidence', null));

        $this->artisan('proofs:release')->assertSuccessful();

        $req->refresh();
        $item->refresh();
        $this->assertSame(Item::PROOF_PROOFED, $item->proof_status);
        $this->assertSame($req->confidence, $item->proof_confidence);
        $this->assertNotNull($req->released_at);

        // ตรวจครั้งเดียว: เริ่มคำขอใหม่ไม่ได้
        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => '1'])
            ->assertRedirect(route('items.proof.intro', $item));
        $this->assertSame(1, ProofRequest::count());
    }

    public function test_return_requires_reason_code_and_lets_seller_retry(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller, Item::PROOF_PENDING);
        $req = ProofRequest::create([
            'item_id' => $item->id, 'seller_id' => $seller->id, 'code' => 'ST-AAAA-22',
            'code_issued_at' => now(), 'code_expires_at' => now()->addMinutes(15),
            'status' => ProofRequest::STATUS_SUBMITTED, 'submitted_at' => now(),
        ]);
        $verifier = $this->staff('verifier');

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'return'])
            ->assertSessionHasErrors('reason_code');
        // รหัส Flag ใช้กับการตีกลับไม่ได้
        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'return', 'reason_code' => 'F1'])
            ->assertSessionHasErrors('reason_code');
        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'return', 'reason_code' => 'R2'])
            ->assertSessionDoesntHaveErrors();

        $this->artisan('proofs:release');

        $item->refresh();
        $this->assertSame(Item::PROOF_RETURNED, $item->proof_status);
        $this->assertTrue($item->canStartProof());
        $this->actingAs($seller)->get(route('items.proof.intro', $item))
            ->assertInertia(fn (Assert $page) => $page
                ->where('latestRequest.status', 'returned')
                ->where('latestRequest.reason', 'R2 รูปเบลอหรือมืด'));
    }

    public function test_item_page_props_do_not_leak_seller_private_data(): void
    {
        $seller = $this->seller(['name' => 'สมชาย ใจดีมาก', 'email' => 'somchai.secret@example.com']);
        $seller->profile->update(['phone' => '0812345678']);
        $address = $this->addressFor($seller, '123/45 ถนนลับสุดยอด');
        $item = $this->itemFor($seller, Item::PROOF_PROOFED, ['pickup_address_id' => $address->id]);

        $buyer = User::factory()->create();

        foreach ([$this->actingAs($buyer)->get(route('items.show', $item)), $this->get(route('sellers.show', $seller))] as $res) {
            $res->assertOk();
            $json = $this->pageJson($res);
            $this->assertStringNotContainsString('somchai.secret@example.com', $json);
            $this->assertStringNotContainsString('สมชาย ใจดีมาก', $json);
            $this->assertStringNotContainsString('0812345678', $json);
            $this->assertStringNotContainsString('0899999999', $json);
            $this->assertStringNotContainsString('123/45 ถนนลับสุดยอด', $json);
        }

        $this->actingAs($buyer)->get(route('items.show', $item))
            ->assertInertia(fn (Assert $page) => $page
                ->where('item.seller_name', 'ร้านลับ'.$seller->id)
                ->where('item.location', 'เชียงใหม่')
                ->missing('item.pickup_address')
                ->where('item.proof.status', 'proofed'));
    }

    public function test_market_lists_proofed_items_first_by_confidence(): void
    {
        $seller = $this->seller();
        $unproven = $this->itemFor($seller, Item::PROOF_UNPROVEN, ['name' => 'unproven-new']);
        $low = $this->itemFor($seller, Item::PROOF_PROOFED, ['name' => 'proofed-60', 'proof_confidence' => 60]);
        $suspended = $this->itemFor($seller, Item::PROOF_PROOFED, ['name' => 'suspended-100', 'proof_confidence' => 100, 'proof_suspended_at' => now()]);
        $high = $this->itemFor($seller, Item::PROOF_PROOFED, ['name' => 'proofed-100', 'proof_confidence' => 100]);
        $pending = $this->itemFor($seller, Item::PROOF_PENDING, ['name' => 'pending-newest']);

        $res = $this->get(route('items.index'))->assertOk();
        $names = collect($res->viewData('page')['props']['items']['data'])->pluck('name')->all();

        $this->assertSame(['proofed-100', 'proofed-60'], array_slice($names, 0, 2));
        // ที่เหลือเรียงใหม่ล่าสุด และป้ายที่ถูกพักไม่ได้สิทธิ์ขึ้นก่อน
        $this->assertSame(['pending-newest', 'suspended-100', 'unproven-new'], array_slice($names, 2));

        $res->assertInertia(fn (Assert $page) => $page
            ->where('items.data.0.proof.status', 'proofed')
            ->where('items.data.0.proof.confidence', 100)
            ->where('items.data.3.proof.status', 'pending')); // ถูกพัก → แสดงเป็นรออนุมัติ

        // เลือกเรียงตามราคา → ไม่บังคับให้พิสูจน์แล้วขึ้นก่อน
        $byPrice = $this->get(route('items.index', ['sort' => 'price_asc']))->viewData('page')['props']['items']['data'];
        $this->assertCount(5, $byPrice);
    }
}
