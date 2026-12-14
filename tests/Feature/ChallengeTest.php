<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\Item;
use App\Models\ProofPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

class ChallengeTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
        $this->withoutVite();
    }

    private function answer(User $seller, Challenge $challenge): void
    {
        $token = $this->openCamera(route('seller.challenges.capture', $challenge), $seller);
        foreach ($challenge->angles as $angle) {
            $this->actingAs($seller)->upload($token, $angle)->assertCreated();
        }
        $this->actingAs($seller)->post(route('seller.challenges.submit', $challenge))->assertSessionHasNoErrors();
    }

    public function test_buyer_can_challenge_only_once_per_item_per_24_hours(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();

        $this->actingAs($buyer)->post(route('challenges.store', $item))
            ->assertRedirect(route('challenges.show', Challenge::firstOrFail()));

        $c = Challenge::firstOrFail();
        $this->assertCount(2, $c->angles);
        $this->assertNotSame($c->angles[0], $c->angles[1]);
        $this->assertMatchesRegularExpression('/^[A-Z2-9]{2}-[A-Z2-9]{2}-[A-Z2-9]{2}$/', $c->code);
        $this->assertTrue($c->commitmentMatches());
        $this->assertTrue($c->expires_at->equalTo($c->created_at->copy()->addHours(5)));

        // รอบสองในวันเดียว (ยัง pending)
        $this->actingAs($buyer)->post(route('challenges.store', $item))->assertSessionHasErrors('challenge');

        // แม้ผลออกแล้ว ก็ยังนับสิทธิ์
        $this->answer($seller, $c);
        $this->actingAs($buyer)->post(route('challenges.store', $item))->assertSessionHasErrors('challenge');
        $this->assertSame(1, Challenge::count());

        // ผ่านไป 24 ชม. ได้สิทธิ์ใหม่
        $this->travel(25)->hours();
        $this->actingAs($buyer)->post(route('challenges.store', $item))->assertSessionHasNoErrors();
        $this->assertSame(2, Challenge::where('buyer_id', $buyer->id)->count());
    }

    public function test_cannot_challenge_unproven_or_own_item(): void
    {
        $seller = $this->seller();
        $unproven = $this->itemFor($seller);
        $proofed = $this->proofedItemWithReference($seller);

        $this->post(route('challenges.store', $proofed))->assertRedirect(route('login'));
        $this->actingAs(User::factory()->create())->post(route('challenges.store', $unproven))->assertSessionHasErrors('challenge');
        $this->actingAs($seller)->post(route('challenges.store', $proofed))->assertSessionHasErrors('challenge');

        $this->assertSame(0, Challenge::count());
    }

    public function test_challenge_expires_after_5_hours_and_two_misses_revoke_badge(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);

        $this->actingAs(User::factory()->create())->post(route('challenges.store', $item));
        $first = Challenge::firstOrFail();

        $this->travel(299)->minutes();
        $this->artisan('challenges:expire');
        $this->assertSame(Challenge::STATUS_PENDING, $first->fresh()->status);

        $this->travel(2)->minutes();
        $this->artisan('challenges:expire');
        $this->assertSame(Challenge::STATUS_EXPIRED, $first->fresh()->status);
        $this->assertSame(1, $item->fresh()->missed_challenges);
        $this->assertSame(Item::PROOF_PROOFED, $item->fresh()->proof_status);

        // หมดเวลาแล้วอัปโหลดไม่ได้
        $this->actingAs($seller)->mobile()->get(route('seller.challenges.capture', $first))->assertRedirect(route('seller.challenges.show', $first));

        // ผู้ซื้อคนที่สอง ไม่ตอบอีก → พลาดครบ 2 → ป้ายหลุด
        $this->actingAs(User::factory()->create())->post(route('challenges.store', $item));
        $this->travel(301)->minutes();
        $this->artisan('challenges:expire');

        $item->refresh();
        $this->assertSame(2, $item->missed_challenges);
        $this->assertSame(Item::PROOF_REVOKED, $item->proof_status);
        $this->assertTrue($item->canStartProof());
    }

    public function test_only_the_challenging_buyer_can_see_the_result(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();

        $this->actingAs($buyer)->post(route('challenges.store', $item));
        $challenge = Challenge::firstOrFail();
        $this->answer($seller, $challenge);
        $this->assertSame(Challenge::STATUS_PASSED, $challenge->fresh()->status);

        $this->actingAs($buyer)->get(route('challenges.show', $challenge))->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Challenges/Show')
                ->where('challenge.status', 'passed')
                ->where('challenge.revealed.commitment_ok', true));

        $this->actingAs(User::factory()->create())->get(route('challenges.show', $challenge))->assertForbidden();
        $this->actingAs($seller)->get(route('challenges.show', $challenge))->assertForbidden();

        // หน้าสินค้าของผู้ซื้อคนอื่นไม่มีผลชาเลนจ์
        $this->actingAs(User::factory()->create())->get(route('items.show', $item))
            ->assertInertia(fn (Assert $page) => $page->where('challenge.mine', null));

        // ผู้ซื้อที่กดดูรูปคำตอบได้ · คนอื่นดูไม่ได้
        $photo = $challenge->photos()->first();
        $this->actingAs($buyer)->get(route('proof-photos.show', $photo))->assertOk();
        $this->actingAs(User::factory()->create())->get(route('proof-photos.show', $photo))->assertForbidden();
    }

    public function test_seller_sees_buyer_only_as_anonymous(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create(['name' => 'นางสาวผู้ซื้อ ตัวจริง', 'email' => 'buyer.secret@example.com']);

        $this->actingAs($buyer)->post(route('challenges.store', $item));
        $challenge = Challenge::firstOrFail();

        // แจ้งเตือนผู้ขาย (ในแอป) — ไม่มีตัวตนผู้ซื้อ
        $this->assertSame(1, $seller->unreadNotifications()->count());
        $this->assertStringContainsString('ผู้ซื้อนิรนาม', $seller->unreadNotifications()->first()->data['message']);

        foreach ([route('account.items'), route('seller.challenges.show', $challenge)] as $url) {
            $json = $this->pageJson($this->actingAs($seller)->get($url)->assertOk());
            $this->assertStringNotContainsString('buyer.secret@example.com', $json);
            $this->assertStringNotContainsString('นางสาวผู้ซื้อ ตัวจริง', $json);
            $this->assertStringNotContainsString('buyer_id', $json);
        }

        $this->actingAs($seller)->get(route('seller.challenges.show', $challenge))
            ->assertInertia(fn (Assert $page) => $page->where('challenge.from', 'ผู้ซื้อนิรนาม'));

        // เปิดดูแล้ว → แจ้งเตือนถูกอ่าน
        $this->assertSame(0, $seller->unreadNotifications()->count());
    }

    public function test_results_and_photos_are_deleted_after_24_hours(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();

        $this->actingAs($buyer)->post(route('challenges.store', $item));
        $challenge = Challenge::firstOrFail();
        $this->answer($seller, $challenge);

        $paths = $challenge->photos()->get()->map(fn (ProofPhoto $p) => $p->getAttributes()['path']);
        $this->assertCount(2, $paths);
        $paths->each(fn ($p) => Storage::assertExists($p));

        $this->travel(23)->hours();
        $this->artisan('challenges:purge');
        $this->actingAs($buyer)->get(route('challenges.show', $challenge))->assertOk();

        $this->travel(2)->hours();
        // ก่อน job รันก็เปิดไม่ได้แล้ว
        $this->actingAs($buyer)->get(route('challenges.show', $challenge))->assertNotFound();

        $this->artisan('challenges:purge');
        $this->assertNull(Challenge::find($challenge->id));
        $this->assertSame(0, ProofPhoto::count());
        $paths->each(fn ($p) => Storage::assertMissing($p));
        $this->assertSame(0, $buyer->notifications()->count());
    }

    public function test_seller_can_withdraw_and_close_listing(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->post(route('challenges.store', $item));
        $challenge = Challenge::firstOrFail();

        $this->actingAs($buyer)->post(route('seller.challenges.withdraw', $challenge))->assertForbidden();
        $this->actingAs($seller)->post(route('seller.challenges.withdraw', $challenge))->assertRedirect(route('account.items'));

        $this->assertSame(Challenge::STATUS_WITHDRAWN, $challenge->fresh()->status);
        $this->assertSame(Item::STATUS_CLOSED, $item->fresh()->status);
        $this->assertSame(0, $item->fresh()->missed_challenges);
    }

    public function test_buyer_sees_answer_photos_only_for_own_resolved_challenge_within_24h(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();
        $stranger = User::factory()->create();

        $this->actingAs($buyer)->post(route('challenges.store', $item));
        $challenge = Challenge::firstOrFail();

        $token = $this->openCamera(route('seller.challenges.capture', $challenge), $seller);
        foreach ($challenge->angles as $angle) {
            $this->actingAs($seller)->upload($token, $angle)->assertCreated();
        }
        $photo = $challenge->photos()->firstOrFail();

        // ยังไม่ส่ง → ผู้ซื้อยังดูไม่ได้
        $this->actingAs($buyer)->get(route('proof-photos.show', $photo))->assertForbidden();

        $this->mobile()->actingAs($seller)->post(route('seller.challenges.submit', $challenge));

        // มีผลแล้ว → หน้าผลมีรายการรูป (ไม่มี path ไฟล์) และเปิดรูปได้
        $page = $this->actingAs($buyer)->get(route('challenges.show', $challenge))
            ->assertInertia(fn (Assert $p) => $p->has('challenge.photos', count($challenge->angles))
                ->where('challenge.photos.0.url', '/proof-photos/'.$challenge->photos()->get()
                    ->sortBy(fn ($x) => array_search($x->angle, $challenge->angles, true))->first()->id));
        $this->assertStringNotContainsString('proofs/', $this->pageJson($page));

        $this->actingAs($buyer)->get(route('proof-photos.show', $photo))
            ->assertOk()->assertHeader('Content-Type', 'image/jpeg');

        // คนอื่นดูไม่ได้ · รูปต้นแบบของคำขอพิสูจน์ผู้ซื้อก็ดูไม่ได้
        $this->actingAs($stranger)->get(route('proof-photos.show', $photo))->assertForbidden();
        Storage::put('proofs/ref.jpg', 'x');
        $reference = ProofPhoto::create([
            'photoable_type' => \App\Models\ProofRequest::class,
            'photoable_id' => $item->approvedProofRequest->id,
            'angle' => 'front',
            'path' => 'proofs/ref.jpg',
            'watermark_code' => 'ST-TEST',
            'captured_at' => now(),
            'sha256' => hash('sha256', 'x'),
        ]);
        $this->actingAs($buyer)->get(route('proof-photos.show', $reference))->assertForbidden();

        // เลย 24 ชม. → ดูไม่ได้แล้ว (ก่อน job ลบไฟล์จริง)
        $this->travel(25)->hours();
        $this->actingAs($buyer)->get(route('proof-photos.show', $photo))->assertForbidden();
    }
}
