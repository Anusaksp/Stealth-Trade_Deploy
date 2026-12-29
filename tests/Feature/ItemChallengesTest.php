<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Order;
use App\Models\User;
use App\Services\BuyerStats;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class ItemChallengesTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private User $buyer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        config(['inertia.testing.ensure_pages_exist' => false]);
        [$this->seller, $this->buyer] = User::factory()->count(2)->create();
        ItemType::create(['name' => 'x', 'slug' => 'x']);
    }

    private function item(string $name): Item
    {
        return Item::create(['user_id' => $this->seller->id, 'item_type_id' => ItemType::first()->id, 'name' => $name, 'price' => 10, 'status' => 'available']);
    }

    private function ask(Item $item, string $status = 'answered', ?User $buyer = null): Challenge
    {
        return Challenge::create(['item_id' => $item->id, 'buyer_id' => ($buyer ?? $this->buyer)->id, 'seller_id' => $this->seller->id, 'body' => 'ขอดู', 'status' => $status, 'due_at' => now()->addHours(5)]);
    }

    public function test_received_challenges_are_grouped_by_item_with_waiting_ones_first(): void
    {
        [$a, $b] = [$this->item('A'), $this->item('B')];
        $this->ask($a, 'pending');
        $this->ask($a, 'answered', User::factory()->create());
        $this->travel(1)->minutes();
        $this->ask($b);
        $a->delete(); // ลบสินค้าแล้วประวัติยังดูได้

        $this->actingAs($this->seller)->get('/notifications')->assertInertia(fn (AssertableInertia $p) => $p
            ->has('challengedItems', 2)
            ->where('challengedItems.0.name', 'A')->where('challengedItems.0.total', 2)
            ->where('challengedItems.0.buyers', 2)->where('challengedItems.0.pending', 1)
            ->where('challengedItems.1.pending', 0));
        $this->get("/items/{$a->id}/challenges")->assertOk();
        $this->actingAs($this->buyer)->get('/notifications')->assertInertia(fn (AssertableInertia $p) => $p->has('challengedItems', 0));
    }

    public function test_only_owner_sees_the_list_and_opening_it_marks_that_items_notices_read(): void
    {
        [$a, $b] = [$this->item('A'), $this->item('B')];
        foreach ([$a, $b] as $item) {
            $this->actingAs($this->buyer)->post("/items/{$item->id}/challenges", ['kind' => 'preset', 'preset' => 'serial', 'photo_count' => 1])->assertSessionHasNoErrors();
        }
        $this->get("/items/{$a->id}/challenges")->assertForbidden();

        $this->actingAs($this->seller)->get("/items/{$a->id}/challenges")
            ->assertInertia(fn (AssertableInertia $p) => $p->has('challenges', 1)->where('challenges.0.buyer', 'ผู้ซื้อ #B-'.$this->buyer->id))
            ->assertDontSee($this->buyer->email);
        $this->assertSame(1, $this->seller->unreadNotifications()->count());
    }

    public function test_buyer_numbers_count_real_purchases(): void
    {
        $item = $this->item('A');
        for ($i = 0; $i < 10; $i++) {
            $this->ask($item);
        }
        $this->ask($item, 'cancelled');
        $order = fn (User $seller) => Order::create(['order_number' => uniqid(), 'buyer_id' => $this->buyer->id, 'seller_id' => $seller->id, 'item_id' => $item->id, 'item_name' => 'A', 'item_price' => 10, 'total' => 10, 'status' => 'completed']);
        $order(User::factory()->create());

        $stats = fn () => BuyerStats::for([$this->buyer->id], $this->seller->id)[$this->buyer->id];
        $this->assertSame(['challenges' => 10, 'orders' => 1, 'shop_orders' => 0, 'browser' => true], $stats());
        $order($this->seller);
        $order($this->seller);
        $this->assertSame(['challenges' => 10, 'orders' => 3, 'shop_orders' => 2, 'browser' => false], $stats());
    }
}
