<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\Item;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

/** เฟส 3: ผู้ซื้อตัดสิน, ค่า Point, คิว 3 รายการ, ผู้ขายรายงานคำขอ */
class ChallengeRulesTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
        $this->withoutVite();
    }

    private function challenge(User $buyer, Item $item): Challenge
    {
        $this->actingAs($buyer)->post(route('challenges.store', $item), $this->challengeInput())->assertSessionHasNoErrors();

        return Challenge::where('buyer_id', $buyer->id)->latest('id')->firstOrFail();
    }

    private function sellerAnswers(User $seller, Challenge $challenge): void
    {
        $token = $this->openCamera(route('seller.challenges.capture', $challenge), $seller);
        foreach ($challenge->angles as $angle) {
            $this->actingAs($seller)->upload($token, $angle)->assertCreated();
        }
        $this->actingAs($seller)->post(route('seller.challenges.submit', $challenge))->assertSessionHasNoErrors();
    }

    public function test_buyer_judges_the_photos(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();

        $c = $this->challenge($buyer, $item);
        $this->sellerAnswers($seller, $c);
        $this->assertSame(Challenge::STATUS_ANSWERED, $c->fresh()->status);

        // ผู้ซื้อเห็นคำขอ รูป และผลตรวจรหัส ก่อนตัดสิน
        $this->actingAs($buyer)->get(route('challenges.show', $c))
            ->assertInertia(fn (Assert $p) => $p->where('challenge.status', 'answered')
                ->where('challenge.request_text', $c->request_text)
                ->has('challenge.photos', 2)
                ->where('challenge.checks.commitment', true)
                ->where('challenge.revealed.commitment_ok', true));

        // คนอื่น/ผู้ขายตัดสินแทนไม่ได้
        $this->actingAs($seller)->post(route('challenges.verdict', $c), ['verdict' => 'match'])->assertForbidden();

        // ไม่ตรง → ไม่ผ่าน ป้ายถูกพัก และไปอยู่ในคิว Supervisor
        $this->actingAs($buyer)->post(route('challenges.verdict', $c), ['verdict' => 'mismatch']);
        $c->refresh();
        $this->assertSame(Challenge::STATUS_FAILED, $c->status);
        $this->assertSame('mismatch', $c->buyer_verdict);
        $this->assertNotNull($item->fresh()->proof_suspended_at);
        $this->actingAs($this->staff('supervisor'))->get(route('supervisor.index'))
            ->assertInertia(fn (Assert $p) => $p->has('failedChallenges', 1)
                ->where('failedChallenges.0.why', 'ผู้ซื้อบอกว่ารูปไม่ตรงคำขอ'));

        // ตัดสินซ้ำไม่ได้
        $this->actingAs($buyer)->post(route('challenges.verdict', $c), ['verdict' => 'match'])->assertStatus(409);
    }

    public function test_no_verdict_within_24_hours_counts_as_passed(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $c = $this->challenge(User::factory()->create(), $item);
        $this->sellerAnswers($seller, $c);

        $this->travel(23)->hours();
        $this->artisan('challenges:expire');
        $this->assertSame(Challenge::STATUS_ANSWERED, $c->fresh()->status);

        $this->travel(2)->hours();
        $this->artisan('challenges:expire');
        $this->assertSame(Challenge::STATUS_PASSED, $c->fresh()->status);
        $this->assertSame('auto', $c->fresh()->buyer_verdict);
        $this->assertSame(0, $item->fresh()->missed_challenges);
    }

    public function test_three_free_challenges_a_day_then_points_fee(): void
    {
        $seller = $this->seller();
        $buyer = User::factory()->create();
        $items = collect(range(1, 5))->map(fn () => $this->proofedItemWithReference($seller));
        // ราคา 50,000 → 0.3% = 150 Points · ราคา 2,500 → 7.5 → ขั้นต่ำ 20 · ราคา 500,000 → 1,500 → เพดาน 500
        $items[3]->update(['price' => 50000]);
        $items[4]->update(['price' => 500000]);

        foreach ($items->take(3) as $item) {
            $this->assertSame(0, $this->challenge($buyer, $item)->fee_points);
        }

        // ครั้งที่ 4: Points ไม่พอ → ส่งไม่ได้
        $this->actingAs($buyer)->get(route('items.show', $items[3]))
            ->assertInertia(fn (Assert $p) => $p->where('challenge.quote.free_left', 0)->where('challenge.quote.fee', 150));
        $this->actingAs($buyer)->post(route('challenges.store', $items[3]), $this->challengeInput())
            ->assertSessionHasErrors('challenge');
        $this->assertSame(3, Challenge::count());

        $this->giveBalance($buyer, 1000);
        $paid = $this->challenge($buyer, $items[3]);
        $this->assertSame(150, $paid->fee_points);
        $this->assertEquals(850, $this->balanceOf($buyer));
        $this->assertSame(500, app(\App\Services\ChallengeService::class)->feeFor($items[4]));
        $this->assertSame(20, app(\App\Services\ChallengeService::class)->feeFor($items[0]));

        // ผู้ขายไม่ตอบ → คืน Point (และได้สิทธิ์ฟรีคืนสำหรับรายการฟรี)
        $this->travel(301)->minutes();
        $this->artisan('challenges:expire');
        $this->assertEquals(1000, $this->balanceOf($buyer));
        $this->assertSame(ChallengeStat::FEE_REFUNDED, ChallengeStat::where('challenge_id', $paid->id)->value('fee_status'));
    }

    public function test_paid_challenge_that_passes_becomes_a_discount_if_bought_within_7_days(): void
    {
        $seller = $this->seller();
        $buyer = User::factory()->create();
        $this->giveBalance($buyer, 1000);
        $item = $this->proofedItemWithReference($seller);
        $item->update(['price' => 50000]);
        $others = collect(range(1, 3))->map(fn () => $this->proofedItemWithReference($seller));
        $others->each(fn ($i) => $this->challenge($buyer, $i)); // ใช้สิทธิ์ฟรีหมด

        $paid = $this->challenge($buyer, $item);
        $this->assertSame(150, $paid->fee_points);
        $this->sellerAnswers($seller, $paid);
        $this->actingAs($buyer)->post(route('challenges.verdict', $paid), ['verdict' => 'match']);
        $this->assertSame(ChallengeStat::FEE_HELD, ChallengeStat::where('challenge_id', $paid->id)->value('fee_status'));
        $this->assertEquals(850, $this->balanceOf($buyer));

        // หน้า checkout แสดงส่วนลด · ซื้อแล้ว Points ค่าชาเลนจ์กลับมาก่อนตัดเงิน
        $this->actingAs($buyer)->get(route('orders.checkout', $item))
            ->assertInertia(fn (Assert $p) => $p->where('challengeCredit', 150));
        $address = $this->addressFor($buyer);
        $this->actingAs($buyer)->post(route('orders.store'), ['item_id' => $item->id, 'address_id' => $address->id]);
        $this->assertSame(ChallengeStat::FEE_CREDITED, ChallengeStat::where('challenge_id', $paid->id)->value('fee_status'));
        // 850 + 150 คืน = 1,000 → หักทั้งหมดเป็นค่าสินค้า
        $this->assertEquals(0, $this->balanceOf($buyer));
        $this->assertSame(1000, (int) \App\Models\Order::firstOrFail()->points_used);
    }

    public function test_held_fee_is_kept_after_7_days(): void
    {
        $seller = $this->seller();
        $buyer = User::factory()->create();
        $this->giveBalance($buyer, 500);
        collect(range(1, 3))->each(fn () => $this->challenge($buyer, $this->proofedItemWithReference($seller)));
        $item = $this->proofedItemWithReference($seller);
        $paid = $this->challenge($buyer, $item);
        $this->sellerAnswers($seller, $paid);
        $this->actingAs($buyer)->post(route('challenges.verdict', $paid), ['verdict' => 'match']);

        $this->travel(8)->days();
        $this->artisan('challenges:expire');
        $this->assertSame(ChallengeStat::FEE_KEPT, ChallengeStat::where('challenge_id', $paid->id)->value('fee_status'));
        $this->assertSame(0, app(\App\Services\ChallengeService::class)->pendingCredit($buyer, $item));
    }

    public function test_fourth_open_challenge_on_an_item_waits_in_queue(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyers = collect(range(1, 4))->map(fn () => User::factory()->create());

        $open = $buyers->take(3)->map(fn ($b) => $this->challenge($b, $item));
        $queued = $this->challenge($buyers[3], $item);

        $this->assertSame(Challenge::STATUS_QUEUED, $queued->status);
        $this->assertNull($queued->expires_at);
        $this->assertSame(3, $seller->unreadNotifications()->count());

        // ผู้ซื้อเห็นลำดับคิว · ผู้ขายยังไม่เห็น
        $this->actingAs($buyers[3])->get(route('challenges.show', $queued))
            ->assertInertia(fn (Assert $p) => $p->where('challenge.status', 'queued')->where('challenge.queue_position', 1));
        $this->actingAs($seller)->get(route('seller.challenges.show', $queued))->assertNotFound();
        $this->actingAs($seller)->getJson(route('notifications.index'))->assertJsonCount(3, 'challenges.received');

        // ผู้ขายตอบ 1 รายการ → คิวขึ้นมา เริ่มนับ 5 ชม.
        $this->sellerAnswers($seller, $open[0]);
        $queued->refresh();
        $this->assertSame(Challenge::STATUS_PENDING, $queued->status);
        $this->assertTrue($queued->expires_at->between(now()->addHours(5)->subMinute(), now()->addHours(5)->addMinute()));
        $this->assertSame(4, $seller->fresh()->unreadNotifications()->count());
    }

    public function test_closing_the_listing_cancels_the_queue_and_refunds(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyers = collect(range(1, 4))->map(fn () => User::factory()->create());
        $open = $buyers->take(3)->map(fn ($b) => $this->challenge($b, $item));
        $queued = $this->challenge($buyers[3], $item);

        $this->actingAs($seller)->post(route('seller.challenges.withdraw', $open[0]))->assertRedirect(route('account.items'));

        $this->assertSame(0, Challenge::whereIn('status', Challenge::OPEN_STATUSES)->count());
        $this->assertSame(Challenge::STATUS_WITHDRAWN, $queued->fresh()->status);
    }

    public function test_seller_reports_request_and_supervisor_decides(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $supervisor = $this->staff('supervisor');

        // รายงาน → นาฬิกาหยุด
        $c = $this->challenge(User::factory()->create(), $item);
        $this->travel(1)->hours();
        $this->actingAs($seller)->post(route('seller.challenges.report', $c), ['note' => 'ขอให้ถ่ายของที่ไม่เกี่ยวกับสินค้า'])
            ->assertRedirect(route('seller.challenges.show', $c));
        $c->refresh();
        $this->assertSame(Challenge::STATUS_REPORTED, $c->status);
        $this->assertEqualsWithDelta(4 * 3600, $c->paused_seconds, 5);

        // เลยเวลาเดิมไปแล้วก็ไม่หมดอายุ (หยุดนับ) และเปิดกล้องตอบไม่ได้
        $this->travel(5)->hours();
        $this->artisan('challenges:expire');
        $this->assertSame(Challenge::STATUS_REPORTED, $c->fresh()->status);
        $this->actingAs($seller)->mobile()->get(route('seller.challenges.capture', $c))->assertRedirect(route('seller.challenges.show', $c));

        // Supervisor เห็นในคิว (ผู้ซื้อนิรนาม) แล้วให้ตอบต่อ → เวลาที่เหลือนับต่อ
        $this->actingAs($supervisor)->get(route('supervisor.index'))
            ->assertInertia(fn (Assert $p) => $p->has('reportedChallenges', 1)
                ->where('reportedChallenges.0.report_note', 'ขอให้ถ่ายของที่ไม่เกี่ยวกับสินค้า'));
        $this->actingAs($supervisor)->post(route('supervisor.challenges.report', $c), ['action' => 'resume']);
        $c->refresh();
        $this->assertSame(Challenge::STATUS_PENDING, $c->status);
        $this->assertTrue($c->expires_at->between(now()->addHours(4)->subMinute(), now()->addHours(4)->addMinute()));

        // อีกรายการ: Supervisor เห็นว่าไม่เหมาะสม → ยกเลิก ไม่นับพลาด
        $other = $this->challenge(User::factory()->create(), $item);
        $this->actingAs($seller)->post(route('seller.challenges.report', $other), ['note' => 'ขอดูหน้าคนขาย']);
        $this->actingAs($supervisor)->post(route('supervisor.challenges.report', $other), ['action' => 'reject']);
        $this->assertSame(Challenge::STATUS_REJECTED, $other->fresh()->status);
        $this->assertSame(0, $item->fresh()->missed_challenges);

        // ผู้ใช้ทั่วไปตัดสินแทน Supervisor ไม่ได้
        $this->actingAs($seller)->post(route('supervisor.challenges.report', $c), ['action' => 'reject'])->assertForbidden();
    }
}
