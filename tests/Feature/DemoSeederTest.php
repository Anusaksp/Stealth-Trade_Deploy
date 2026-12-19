<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\Item;
use App\Models\Order;
use App\Models\User;
use App\Services\Stats;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** เฟส 5: ข้อมูลเดโม (ฐานข้อมูลในหน่วยความจำของเทส + ดิสก์จำลอง) */
class DemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_demo_data_covers_the_dashboard(): void
    {
        Storage::fake();
        $this->seed(DemoSeeder::class);

        // บัญชีตามบทบาท
        foreach (['admin', 'supervisor', 'verifier'] as $role) {
            $this->assertTrue(User::where('email', "{$role}@stealth.test")->firstOrFail()->hasRole($role));
        }

        // ผู้ขาย 5 ร้าน ร้านหนึ่งโดน strike · ผู้ซื้อ 8 คน · สินค้าในตลาด 30 ชิ้น
        $sellers = User::whereHas('items', fn ($q) => $q->where('status', '!=', Item::STATUS_SOLD))->get();
        $this->assertCount(5, $sellers);
        $this->assertSame(1, $sellers->filter(fn (User $u) => $u->activeStrikeCount() > 0)->count());
        $this->assertSame(8, User::where('email', 'like', 'buyer%@stealth.test')->count());
        $this->assertSame(30, Item::where('status', '!=', Item::STATUS_SOLD)->count());

        // ประวัติราว 1 ปี
        $this->assertTrue(Order::min('created_at') < now()->subDays(300));
        $this->assertGreaterThan(80, ChallengeStat::count());
        $this->assertGreaterThan(0, Order::where('created_at', '>=', now()->subDays(7))->count());

        // challenge ที่เปิดอยู่ให้ลองตอบ และตัวอย่างที่ Dashboard ควรจับได้
        $this->assertSame(2, Challenge::where('status', Challenge::STATUS_PENDING)->count());
        $this->assertGreaterThanOrEqual(4, Challenge::where('created_at', '>=', now()->subHour())->count());
        $this->assertSame(2, User::where('signup_ip', '203.0.113.45')->count());

        // สถิติผู้ซื้อมีทั้งผู้ซื้อใหม่และสาย challenge
        $labels = User::where('email', 'like', 'buyer%@stealth.test')->get()
            ->map(fn (User $u) => app(Stats::class)->buyer($u->id));
        $this->assertTrue($labels->contains('is_new', true));
        $this->assertTrue($labels->contains(fn ($s) => $s['challenges'] >= 20 && $s['rate'] < 10));

        // หน้า Dashboard เปิดได้กับข้อมูลชุดนี้
        $this->withoutVite();
        $this->actingAs(User::where('email', 'admin@stealth.test')->first())
            ->get(route('backoffice.dashboard'))->assertOk();
    }
}
