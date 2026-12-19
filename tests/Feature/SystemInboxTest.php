<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\User;
use App\Notifications\StealthNotice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

class SystemInboxTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    private function notice(User $user, string $message = 'ระบบแจ้ง', string $url = '/account/items'): void
    {
        $user->notify(new StealthNotice('proof_reviewed', $message, $url));
    }

    public function test_header_inbox_is_shared_and_contains_only_system_notices(): void
    {
        $user = User::factory()->create();
        $this->notice($user, 'ระบบแจ้ง 1');
        $this->notice($user, 'ระบบแจ้ง 2');
        // แจ้งเตือนชนิดอื่นที่ไม่ใช่ของระบบ ต้องไม่โผล่ในกล่อง
        $user->notifications()->create([
            'id' => (string) Str::uuid(),
            'type' => 'App\\Notifications\\SomethingElse',
            'data' => ['message' => 'ข้อความจากคนอื่น'],
        ]);

        $this->actingAs($user)->get('/market')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('systemInbox.unread', 2)
                ->has('systemInbox.items', 2));

        $this->actingAs($user)->getJson(route('notifications.index'))
            ->assertOk()
            ->assertJsonPath('unread', 2)
            ->assertJsonMissing(['message' => 'ข้อความจากคนอื่น']);

    }

    public function test_guest_has_no_inbox(): void
    {
        $this->get('/market')->assertInertia(fn (Assert $page) => $page->where('systemInbox', null));
        $this->getJson(route('notifications.index'))->assertUnauthorized();
    }

    public function test_open_marks_read_and_returns_internal_url_only(): void
    {
        $user = User::factory()->create();
        $this->notice($user, 'ภายใน', '/items/1/proof');
        $this->notice($user, 'ภายนอก', 'https://evil.example/phish');
        $this->notice($user, 'protocol-relative', '//evil.example');

        $byMessage = fn ($m) => $user->notifications()->get()->first(fn ($n) => $n->data['message'] === $m);

        $this->actingAs($user)->postJson(route('notifications.open', $byMessage('ภายใน')->id))
            ->assertOk()->assertJsonPath('url', '/items/1/proof');
        $this->assertNotNull($byMessage('ภายใน')->fresh()->read_at);

        $this->actingAs($user)->postJson(route('notifications.open', $byMessage('ภายนอก')->id))->assertJsonPath('url', null);
        $this->actingAs($user)->postJson(route('notifications.open', $byMessage('protocol-relative')->id))->assertJsonPath('url', null);
    }

    public function test_cannot_open_someone_elses_notice_and_read_all_only_touches_own(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $this->notice($owner);
        $this->notice($other);
        $ownersId = $owner->notifications()->first()->id;

        $this->actingAs($other)->postJson(route('notifications.open', $ownersId))->assertNotFound();

        $this->actingAs($other)->postJson(route('notifications.readAll'))->assertOk()->assertJsonPath('unread', 0);
        $this->assertSame(1, $owner->unreadNotifications()->count());
    }

    public function test_inbox_shows_sent_challenges_for_buyer_and_received_for_seller(): void
    {
        Storage::fake();
        $seller = $this->seller(['name' => 'ชื่อจริงผู้ขาย', 'email' => 'seller.real@example.com']);
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create(['name' => 'ชื่อจริงผู้ซื้อ', 'email' => 'buyer.real@example.com']);
        $stranger = User::factory()->create();

        $this->actingAs($buyer)->post(route('challenges.store', $item), $this->challengeInput());
        $challenge = Challenge::firstOrFail();

        // ผู้ซื้อ: เห็นในแท็บ "ที่ส่ง" — ผู้ขายเป็นชื่อร้าน
        $buyerJson = $this->actingAs($buyer)->getJson(route('notifications.index'))
            ->assertJsonCount(1, 'challenges.sent')
            ->assertJsonCount(0, 'challenges.received')
            ->assertJsonPath('challenges.sent.0.status', 'pending')
            ->assertJsonPath('challenges.sent.0.counterpart', 'ร้านลับ'.$seller->id)
            ->assertJsonPath('challenges.sent.0.url', '/challenges/'.$challenge->id)
            ->getContent();
        $this->assertStringNotContainsString('seller.real@example.com', $buyerJson);
        $this->assertStringNotContainsString('ชื่อจริงผู้ขาย', $buyerJson);

        // ผู้ขาย: เห็นในแท็บ "ที่ได้รับ" — ผู้ซื้อนิรนาม ไม่มี buyer_id
        $sellerJson = $this->actingAs($seller)->getJson(route('notifications.index'))
            ->assertJsonCount(0, 'challenges.sent')
            ->assertJsonCount(1, 'challenges.received')
            ->assertJsonPath('challenges.received.0.counterpart', 'ผู้ซื้อนิรนาม')
            ->assertJsonPath('challenges.received.0.url', '/seller/challenges/'.$challenge->id)
            ->getContent();
        $this->assertStringNotContainsString('buyer.real@example.com', $sellerJson);
        $this->assertStringNotContainsString('ชื่อจริงผู้ซื้อ', $sellerJson);
        $this->assertStringNotContainsString('buyer_id', $sellerJson);

        // คนอื่นไม่เห็นเลย
        $this->actingAs($stranger)->getJson(route('notifications.index'))
            ->assertJsonCount(0, 'challenges.sent')
            ->assertJsonCount(0, 'challenges.received');

        // มีผลแล้ว → ผู้ซื้อเห็นสถานะผ่าน
        $this->answerChallenge($seller, $challenge);
        $this->actingAs($buyer)->getJson(route('notifications.index'))
            ->assertJsonPath('challenges.sent.0.status', 'answered');
        $this->actingAs($buyer)->post(route('challenges.verdict', $challenge), ['verdict' => 'match']);
        $this->actingAs($buyer)->getJson(route('notifications.index'))
            ->assertJsonPath('challenges.sent.0.status', 'passed');

        // หลัง 24 ชม. หายจากกล่องทั้งสองฝั่ง (ก่อน job ลบจริงก็ไม่แสดงแล้ว)
        $this->travel(25)->hours();
        $this->actingAs($buyer)->getJson(route('notifications.index'))->assertJsonCount(0, 'challenges.sent');
        $this->actingAs($seller)->getJson(route('notifications.index'))->assertJsonCount(0, 'challenges.received');
    }

    private function answerChallenge(User $seller, Challenge $challenge): void
    {
        $token = $this->openCamera(route('seller.challenges.capture', $challenge), $seller);
        foreach ($challenge->angles as $angle) {
            $this->actingAs($seller)->upload($token, $angle)->assertCreated();
        }
        $this->actingAs($seller)->post(route('seller.challenges.submit', $challenge));
    }

    public function test_staff_menu_is_shared_only_with_back_office_roles(): void
    {
        $verifier = User::factory()->create();
        $verifier->forceFill(['role' => 'verifier'])->save();

        $this->actingAs($verifier)->get('/market')
            ->assertInertia(fn (Assert $page) => $page->where('staff.queue', 0)->where('staff.role', 'verifier'));

        $this->actingAs(User::factory()->create())->get('/market')
            ->assertInertia(fn (Assert $page) => $page->where('staff', null));
    }
}
