<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

class HandoffStatusTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake();
    }

    public function test_desktop_qr_page_follows_phone_until_challenge_is_answered(): void
    {
        $seller = $this->seller();
        $item = $this->proofedItemWithReference($seller);
        $buyer = User::factory()->create();
        $this->actingAs($buyer)->post(route('challenges.store', $item), $this->challengeInput());
        $challenge = Challenge::firstOrFail();

        // คอม → หน้า QR พร้อมลิงก์เช็กสถานะ
        $statusUrl = null;
        $this->desktop()->actingAs($seller)->get(route('seller.challenges.capture', $challenge))
            ->assertInertia(function (Assert $page) use (&$statusUrl) {
                $page->component('Proof/OpenOnMobile')->has('statusUrl');
                $statusUrl = $page->toArray()['props']['statusUrl'];
            });

        $this->actingAs($seller)->getJson($statusUrl)
            ->assertOk()
            ->assertJson(['scanned' => false, 'taken' => 0, 'done' => false])
            ->assertJsonPath('total', count($challenge->angles));

        // มือถือถ่ายครบแล้วส่ง
        $token = $this->openCamera(route('seller.challenges.capture', $challenge), $seller);
        foreach ($challenge->angles as $angle) {
            $this->actingAs($seller)->upload($token, $angle)->assertCreated();
        }
        $this->actingAs($seller)->getJson($statusUrl)
            ->assertJsonPath('taken', count($challenge->angles))
            ->assertJsonPath('done', false);

        $this->mobile()->actingAs($seller)->post(route('seller.challenges.submit', $challenge));

        $this->actingAs($seller)->getJson($statusUrl)
            ->assertJsonPath('done', true)
            ->assertJsonPath('redirect', '/seller/challenges/'.$challenge->id);

        // คนอื่น (รวมผู้ซื้อ) เช็กไม่ได้
        $this->actingAs($buyer)->getJson($statusUrl)->assertForbidden();
    }

    public function test_proof_status_is_owner_only_and_reports_progress(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller);
        $this->actingAs($seller)->post(route('items.proof.start', $item), ['confirm' => true]);

        $this->actingAs($seller)->getJson(route('items.proof.status', $item))
            ->assertOk()
            ->assertJson(['taken' => 0, 'done' => false])
            ->assertJsonPath('redirect', '/items/'.$item->id.'/proof/review');

        $this->actingAs(User::factory()->create())->getJson(route('items.proof.status', $item))->assertForbidden();
    }
}
