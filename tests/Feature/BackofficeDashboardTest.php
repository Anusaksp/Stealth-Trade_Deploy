<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\Item;
use App\Models\Order;
use App\Models\ProofRequest;
use App\Models\User;
use App\Services\Stats;
use App\Support\Anon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

/** เฟส 4: สถิติผู้ซื้อ/ผู้ขาย และ Dashboard หลังบ้าน */
class BackofficeDashboardTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
        $this->withoutVite();
    }

    private function stat(User $buyer, Item $item, string $outcome, array $extra = []): ChallengeStat
    {
        static $id = 1000;

        return ChallengeStat::create(array_merge([
            'challenge_id' => $id++,
            'item_id' => $item->id,
            'buyer_id' => $buyer->id,
            'seller_id' => $item->user_id,
            'outcome' => $outcome,
            'photo_count' => 1,
            'opened_at' => now()->subHours(3),
            'resolved_at' => now()->subHour(),
            'fee_points' => 0,
            'fee_status' => ChallengeStat::FEE_REFUNDED,
        ], $extra));
    }

    private function order(User $buyer, Item $item): Order
    {
        return Order::create([
            'order_number' => 'T-'.uniqid(), 'buyer_id' => $buyer->id, 'seller_id' => $item->user_id,
            'item_id' => $item->id, 'item_name' => $item->name, 'item_price' => $item->price,
            'total' => $item->price, 'status' => 'pending_shipment',
        ]);
    }

    public function test_buyer_stats_show_count_and_percent(): void
    {
        $seller = $this->seller();
        $buyer = User::factory()->create();
        $items = collect(range(1, 4))->map(fn () => $this->itemFor($seller, Item::PROOF_PROOFED));

        // ต่ำกว่า 3 ครั้ง = ผู้ซื้อใหม่
        $this->stat($buyer, $items[0], Challenge::STATUS_PASSED);
        $this->assertSame('ผู้ซื้อใหม่', app(Stats::class)->buyer($buyer->id)['label']);

        foreach ($items->slice(1) as $item) {
            $this->stat($buyer, $item, Challenge::STATUS_PASSED);
        }
        $this->order($buyer, $items[0]);

        $s = app(Stats::class)->buyer($buyer->id);
        $this->assertSame(4, $s['challenges']);
        $this->assertSame(1, $s['purchases']);
        $this->assertSame(25, $s['rate']);
        $this->assertSame('challenge 4 ครั้ง · ซื้อ 1 ครั้ง (25%)', $s['label']);
    }

    public function test_seller_sees_buyer_stats_on_challenge(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->post(route('challenges.store', $item), $this->challengeInput())->assertSessionHasNoErrors();
        $c = Challenge::firstOrFail();

        $this->actingAs($seller)->get(route('seller.challenges.show', $c))
            ->assertInertia(fn (Assert $p) => $p->where('buyerStats.challenges', 1)
                ->where('buyerStats.label', 'ผู้ซื้อใหม่')
                ->missing('buyerStats.buyer_id'));
    }

    public function test_seller_stats(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller, Item::PROOF_PROOFED);
        $buyer = User::factory()->create();

        foreach ([[ProofRequest::STATUS_APPROVED, 80], [ProofRequest::STATUS_APPROVED, 60], [ProofRequest::STATUS_RETURNED, null]] as $i => [$status, $conf]) {
            ProofRequest::create([
                'item_id' => $item->id, 'seller_id' => $seller->id, 'code' => 'ST-X-'.$i,
                'code_issued_at' => now(), 'code_expires_at' => now(), 'status' => $status,
                'submitted_at' => now()->subDay(), 'confidence' => $conf,
            ]);
        }
        $this->stat($buyer, $item, Challenge::STATUS_PASSED, ['responded_at' => now(), 'response_seconds' => 600]);
        $this->stat($buyer, $item, Challenge::STATUS_FAILED, ['responded_at' => now(), 'response_seconds' => 1800]);
        $this->stat($buyer, $item, Challenge::STATUS_EXPIRED);
        $this->stat($buyer, $item, Challenge::STATUS_WITHDRAWN); // ไม่นับ

        $s = app(Stats::class)->seller($seller->id);
        $this->assertSame(3, $s['proofs_submitted']);
        $this->assertSame(2, $s['proofs_approved']);
        $this->assertSame(1, $s['proofs_returned']);
        $this->assertSame(70, $s['avg_confidence']);
        $this->assertSame(3, $s['challenges']);
        $this->assertSame(67, $s['on_time_percent']);
        $this->assertSame(20, $s['avg_response_minutes']);

        $this->actingAs($seller)->get(route('account.items'))
            ->assertInertia(fn (Assert $p) => $p->where('sellerStats.proofs_submitted', 3));
    }

    public function test_dashboard_is_for_supervisor_and_admin_only(): void
    {
        $this->get(route('backoffice.dashboard'))->assertRedirect(route('login'));
        $this->actingAs(User::factory()->create())->get(route('backoffice.dashboard'))->assertForbidden();
        $this->actingAs($this->staff('verifier'))->get(route('backoffice.dashboard'))->assertForbidden();
        $this->actingAs($this->staff('supervisor'))->get(route('backoffice.dashboard'))->assertOk();
        $this->actingAs($this->staff('admin'))->get(route('backoffice.dashboard'))->assertOk();
    }

    public function test_dashboard_numbers(): void
    {
        $seller = $this->seller();
        $buyer = User::factory()->create();
        $fresh = $this->itemFor($seller, Item::PROOF_PROOFED);
        $old = $this->itemFor($seller, Item::PROOF_UNPROVEN);
        $old->forceFill(['created_at' => now()->subDays(40)])->save();
        $this->order($buyer, $fresh);

        $pending = ProofRequest::create([
            'item_id' => $old->id, 'seller_id' => $seller->id, 'code' => 'ST-P-1',
            'code_issued_at' => now(), 'code_expires_at' => now(), 'status' => ProofRequest::STATUS_SUBMITTED,
            'submitted_at' => now()->subHours(5), 'auto_score' => 41, 'review_reason' => ProofRequest::REVIEW_LOW_SCORE,
        ]);
        ProofRequest::create([
            'item_id' => $fresh->id, 'seller_id' => $seller->id, 'code' => 'ST-P-2',
            'code_issued_at' => now(), 'code_expires_at' => now(), 'status' => ProofRequest::STATUS_RETURNED,
            'reason_code' => 'R2', 'auto_score' => 50, 'confidence' => null, 'admin_note' => 'รหัสไม่ชัด',
            'submitted_at' => now()->subHour(), 'reviewed_at' => now(),
        ]);

        // บัญชีใหม่ 2 บัญชีจาก IP เดียว
        User::factory()->count(2)->create()->each(fn ($u) => $u->forceFill(['signup_ip' => '10.1.2.3'])->save());

        DB::table('request_metrics')->insert(['minute' => now()->startOfMinute()->toDateTimeString(), 'hits' => 120]);

        $this->actingAs($this->staff('admin'))->get(route('backoffice.dashboard'))
            ->assertInertia(fn (Assert $p) => $p->component('Backoffice/Dashboard')
                ->where('cards.proofs_pending', 1)
                ->where('cards.oldest_wait_hours', 5)
                ->where('cards.orders_today', 1)
                ->where('cards.stock_available', 2)
                ->where('cards.stock_stale', 1)
                ->where('cards.buyers', 1)
                ->where('cards.sellers', 1)
                ->has('tps.series', 60)
                ->where('tps.peak_tps', 2)
                ->where('spam.signups_per_ip.0.who', '10.1.2.x')
                ->where('spam.signups_per_ip.0.count', 2)
                ->where('spam.listers.0.who', Anon::sellerCode($seller))
                ->has('proofs.data', 2)
                ->where('proofs.data.0.shop', Anon::sellerCode($seller))
                ->where('proofs.data.0.status', 'returned')
                ->where('proofs.data.0.note', 'รหัสไม่ชัด')
                ->where('proofs.data.1.reason', 'คะแนนอัตโนมัติต่ำ → รอคนตรวจ')
                ->where('proofs.data.1.auto_score', 41));

        // กรองตามสถานะ
        $this->actingAs($this->staff('supervisor'))->get(route('backoffice.dashboard', ['status' => 'submitted']))
            ->assertInertia(fn (Assert $p) => $p->has('proofs.data', 1)->where('proofs.data.0.id', $pending->id));

        // ไม่มีอีเมลหลุดไปหน้านี้
        $html = $this->actingAs($this->staff('admin'))->get(route('backoffice.dashboard'))->getContent();
        $this->assertStringNotContainsString($seller->email, $html);
        $this->assertStringNotContainsString('10.1.2.3', $html);
    }

    public function test_requests_are_counted_and_signup_ip_saved(): void
    {
        $this->get('/');
        $this->get('/');
        $this->assertSame(2, (int) DB::table('request_metrics')->sum('hits'));

        $this->post(route('register'), [
            'name' => 'Test', 'email' => 'new@example.test',
            'password' => 'password123', 'password_confirmation' => 'password123',
        ]);
        $this->assertSame('127.0.0.1', User::where('email', 'new@example.test')->value('signup_ip'));
    }
}
