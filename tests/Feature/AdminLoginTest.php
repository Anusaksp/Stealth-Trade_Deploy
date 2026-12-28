<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminLoginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_seeded_admin_logs_in_beside_a_shop_account(): void
    {
        $this->seed(AdminSeeder::class);
        $this->seed(AdminSeeder::class); // รันซ้ำทุกครั้งที่ deploy
        $this->assertSame(1, User::count());
        $shop = User::factory()->create();

        $this->get('/admin/proofs')->assertRedirect('/admin/login');
        $this->post('/login', ['email' => $shop->email, 'password' => 'password']);
        $this->get('/admin/proofs')->assertRedirect('/admin/login');
        $this->post('/admin/login', ['username' => 'admin', 'password' => 'admin1234'])->assertRedirect('/admin/proofs');
        $this->get('/admin/proofs')->assertOk();
        $this->get('/admin/orders')->assertOk();
        $this->get('/admin/reports')->assertOk();

        auth()->shouldUse('web');
        $this->assertAuthenticatedAs($shop, 'web');
        $this->post('/admin/logout')->assertRedirect('/admin/login');
        $this->assertGuest('admin');
        $this->assertAuthenticatedAs($shop, 'web');
    }

    public function test_wrong_password_ordinary_users_and_guessing_are_refused(): void
    {
        $this->seed(AdminSeeder::class);
        $shop = User::factory()->create();
        $this->post('/admin/login', ['username' => $shop->email, 'password' => 'password'])->assertSessionHasErrors('username');
        for ($i = 0; $i < 4; $i++) {
            $this->post('/admin/login', ['username' => 'admin', 'password' => 'x']);
        }
        $this->post('/admin/login', ['username' => 'admin', 'password' => 'admin1234'])->assertSessionHasErrors('username');
        $this->assertGuest('admin');
    }

    public function test_no_admin_is_created_without_a_password(): void
    {
        config(['admin.password' => null]);
        $this->seed(AdminSeeder::class);
        $this->assertSame(0, User::count());
    }
}
