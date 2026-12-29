<?php

namespace Tests\Feature;

use App\Models\Item;
use App\Models\ItemType;
use App\Models\ProofRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class AiReviewTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private User $admin;
    private Item $item;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        config(['services.gemini.key' => 'test-key']);
        Http::preventStrayRequests();
        Sleep::fake();
        [$this->seller, $this->admin] = User::factory()->count(2)->create();
        $this->admin->forceFill(['is_admin' => true])->save();
        $type = ItemType::create(['name' => 'x', 'slug' => 'x']);
        $this->item = Item::create(['user_id' => $this->seller->id, 'item_type_id' => $type->id, 'name' => 'หูฟัง', 'price' => 10, 'status' => 'available']);
        Storage::put('items/a.jpg', $this->jpg());
        $this->item->images()->create(['path' => 'items/a.jpg']);
    }

    private function jpg(): string
    {
        return base64_decode('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=');
    }

    private function submit(array $extra = [], ?string $extraCode = null): ProofRequest
    {
        $proof = $this->item->proofRequests()->create(['seller_id' => $this->seller->id, 'status' => 'draft']);
        $proof->issueCode();
        foreach (ProofRequest::ANGLES as $a) {
            Storage::put("proofs/$a.jpg", $this->jpg());
            $proof->photos()->create(['angle' => $a, 'path' => "proofs/$a.jpg", 'code' => $proof->code, 'taken_at' => now()]);
        }
        foreach ($extra as $a) {
            Storage::put("proofs/$a.jpg", $this->jpg());
            $proof->photos()->create(['angle' => $a, 'path' => "proofs/$a.jpg", 'code' => $extraCode ?? $proof->code, 'taken_at' => now()]);
        }
        $this->actingAs($this->seller)->post("/items/{$this->item->id}/proof/submit");

        return $proof->fresh();
    }

    private function gemini(ProofRequest $proof, array $over = []): void
    {
        $answer = [...[
            'verdict' => 'approve', 'confidence' => 95, 'same_product' => true, 'different_angles' => true, 'real_object' => true,
            'suspicious' => false, 'codes' => array_fill(0, 4, $proof->code), 'match_score' => 90, 'quality_score' => 90,
            'reject_reason' => 'NONE', 'reason' => 'ตรงกับประกาศ',
        ], ...$over];
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => json_encode($answer)]]]]]])]);
        $this->postJson("/items/{$this->item->id}/proof/ai")->assertOk();
        $this->item->refresh();
        $proof->refresh();
    }

    public function test_confident_match_is_approved_and_admin_can_overturn(): void
    {
        $proof = $this->submit();
        $this->assertSame('queued', $proof->ai_status);
        $this->gemini($proof);
        $this->assertSame(['approved', 'ai', 'verified'], [$proof->status, $proof->decided_by, $this->item->proof_status]);
        Http::assertSent(fn ($r) => $r->hasHeader('x-goog-api-key', 'test-key') && ! str_contains($r->url(), 'test-key') && ! str_contains($r->body(), $this->seller->email));
        $this->postJson("/items/{$this->item->id}/proof/ai")->assertJson(['done' => false]);
        Http::assertSentCount(1);

        $this->actingAs($this->admin, 'admin')->get('/admin/proofs?tab=ai')->assertOk();
        $this->get("/admin/proofs/{$proof->id}")->assertOk();
        $this->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'reject', 'match_label' => 'no', 'reject_reason' => 'R4']);
        $this->assertSame(['rejected', 'admin', 'approve'], [$proof->fresh()->status, $proof->fresh()->decided_by, $proof->fresh()->ai_decision]);
        $this->assertSame('rejected', $this->item->fresh()->proof_status);
    }

    public function test_mismatch_is_rejected_then_appeal_goes_to_admin_once(): void
    {
        $proof = $this->submit();
        $this->gemini($proof, ['verdict' => 'reject', 'same_product' => false, 'reject_reason' => 'R4', 'match_score' => 2, 'reason' => 'เป็นขวดน้ำ']);
        $this->assertSame(['rejected', 'ai', 'R4', 'เป็นขวดน้ำ'], [$proof->status, $proof->decided_by, $proof->reject_reason, $proof->note]);

        $this->post("/items/{$this->item->id}/proof/appeal")->assertSessionHas('success');
        $this->assertSame('pending', $proof->fresh()->status);
        $this->assertSame(1, $this->admin->notifications()->count());
        $this->post("/items/{$this->item->id}/proof/appeal")->assertSessionHas('error');
        $this->actingAs($this->admin, 'admin')->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'approve', 'match_label' => 'yes']);
        $this->assertSame('verified', $this->item->fresh()->proof_status);
    }

    /** @return array<string,array{0:array}> */
    public static function doubtful(): array
    {
        return [
            'low confidence' => [['confidence' => 70]],
            'unsure' => [['verdict' => 'unsure']],
            'text tries to steer AI' => [['suspicious' => true]],
            'code not in the picture' => [['codes' => ['', '', '', '']]],
            'same angle repeated' => [['different_angles' => false]],
            'photo of a screen' => [['real_object' => false]],
            'reject without a reason' => [['verdict' => 'reject']],
            'garbage' => [['verdict' => 'ok!']],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('doubtful')]
    public function test_anything_doubtful_waits_for_admin(array $over): void
    {
        $proof = $this->submit();
        $this->gemini($proof, $over);
        $this->assertSame(['pending', null, 'pending'], [$proof->status, $proof->decided_by, $this->item->proof_status]);
        $this->assertSame(1, $this->admin->notifications()->count());
    }

    public function test_api_down_or_no_key_falls_back_to_admin(): void
    {
        $proof = $this->submit();
        Http::fake(['*' => Http::response(['error' => ['message' => 'quota']], 429)]);
        $this->postJson("/items/{$this->item->id}/proof/ai")->assertOk();
        $this->assertSame(['pending', 'failed'], [$proof->fresh()->status, $proof->fresh()->ai_status]);
        $this->assertSame(1, $this->admin->notifications()->count());

        config(['services.gemini.key' => null]);
        $proof->delete();
        $this->item->setProof('none');
        $this->assertNull($this->submit()->ai_status);
        $this->assertSame(2, $this->admin->notifications()->count());
    }

    public function test_busy_model_is_retried_then_falls_back(): void
    {
        config(['services.gemini.model' => 'main', 'services.gemini.fallback' => ['spare']]);
        $proof = $this->submit();
        $ok = json_encode(['verdict' => 'reject', 'confidence' => 96, 'suspicious' => false, 'reject_reason' => 'R4', 'reason' => 'ไม่ตรง']);
        Http::fake([
            '*/models/main:*' => Http::response(['error' => ['message' => 'high demand']], 503),
            '*/models/spare:*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => $ok]]]]]]),
        ]);
        $this->postJson("/items/{$this->item->id}/proof/ai");
        Http::assertSentCount(3);
        $this->assertSame('rejected', $proof->fresh()->status);
    }

    public function test_silent_model_is_skipped_for_the_spare(): void
    {
        config(['services.gemini.model' => 'main', 'services.gemini.fallback' => ['spare']]);
        $proof = $this->submit();
        $asked = [];
        $ok = json_encode(['verdict' => 'reject', 'confidence' => 96, 'suspicious' => false, 'reject_reason' => 'R4', 'reason' => 'ไม่ตรง']);
        Http::fake(function ($request) use (&$asked, $ok) {
            $asked[] = $main = str_contains($request->url(), '/main:');

            return $main
                ? throw new \Illuminate\Http\Client\ConnectionException('cURL error 28')
                : Http::response(['candidates' => [['content' => ['parts' => [['text' => $ok]]]]]]);
        });
        $this->postJson("/items/{$this->item->id}/proof/ai");
        $this->assertSame([true, false], $asked);
        $this->assertSame('rejected', $proof->fresh()->status);
    }

    public function test_admin_can_ask_ai_again_after_a_failed_call(): void
    {
        $proof = $this->submit();
        $proof->update(['ai_status' => 'failed']);
        $ok = json_encode(['verdict' => 'reject', 'confidence' => 96, 'suspicious' => false, 'reject_reason' => 'R4', 'reason' => 'ไม่ตรง']);
        Http::fake(['*' => Http::response(['candidates' => [['content' => ['parts' => [['text' => $ok]]]]]])]);
        $this->post("/admin/proofs/{$proof->id}/ai")->assertRedirect('/admin/login');
        $this->actingAs($this->admin, 'admin')->post("/admin/proofs/{$proof->id}/ai")->assertSessionHas('success');
        $this->assertSame(['rejected', 'ai'], [$proof->fresh()->status, $proof->fresh()->decided_by]);
        $this->post("/admin/proofs/{$proof->id}/ai")->assertStatus(409);
    }

    public function test_progress_reports_real_stage_and_only_to_people_involved(): void
    {
        config(['services.gemini.model' => 'main', 'services.gemini.fallback' => ['spare']]);
        $proof = $this->submit();
        $url = "/proof-requests/{$proof->id}/ai-status";
        $this->getJson($url)->assertJson(['status' => 'queued']);

        $seen = [];
        $ok = json_encode(['verdict' => 'reject', 'confidence' => 96, 'suspicious' => false, 'reject_reason' => 'R4', 'reason' => 'ไม่ตรง']);
        Http::fake(function ($request) use (&$seen, $ok, $proof) {
            $seen[] = app(\App\Services\AiProofJudge::class)->progress($proof->fresh())['stage'];

            return str_contains($request->url(), '/main:')
                ? Http::response([], 503)
                : Http::response(['candidates' => [['content' => ['parts' => [['text' => $ok]]]]]]);
        });
        $this->postJson("/items/{$this->item->id}/proof/ai");
        $this->assertSame(['ask', 'retry', 'spare'], $seen);
        $this->getJson($url)->assertJson(['status' => 'done']);
        $this->actingAs(User::factory()->create())->getJson($url)->assertForbidden();
    }

    public function test_interrupted_review_is_released_to_admin(): void
    {
        $proof = $this->submit();
        $proof->update(['ai_status' => 'running', 'ai_reviewed_at' => now()]);
        $this->getJson("/proof-requests/{$proof->id}/ai-status")->assertJson(['status' => 'running']);
        $this->travel(5)->minutes();
        $this->getJson("/proof-requests/{$proof->id}/ai-status")->assertJson(['status' => 'failed']);
        $this->getJson("/proof-requests/{$proof->id}/ai-status");
        $this->assertSame(1, $this->admin->notifications()->count());
    }

    public function test_top_and_bottom_are_optional_but_checked_when_sent(): void
    {
        $proof = $this->submit(['top', 'bottom']);
        $this->assertStringContainsString('4 จาก 4 ด้าน และถ่ายเพิ่ม 2', $proof->score_detail[0]['note']);
        $this->assertSame(25, $proof->score_detail[0]['got']);
        $this->gemini($proof); // AI อ่านรหัสได้แค่ 4 จาก 6 รูป
        $this->assertSame('pending', $proof->status);
        Http::assertSent(fn ($r) => str_contains($r->body(), 'LIVE PROOF photo: top') && str_contains($r->body(), 'LIVE PROOF photo: bottom'));
    }

    public function test_six_readable_photos_are_approved(): void
    {
        $proof = $this->submit(['top', 'bottom']);
        $this->gemini($proof, ['codes' => array_fill(0, 6, $proof->code)]);
        $this->assertSame('approved', $proof->status);
    }

    public function test_stale_optional_photo_is_dropped(): void
    {
        $proof = $this->submit(['top'], 'ST-OLD1-AA');
        $this->assertSame(4, $proof->photos()->count());
        $this->gemini($proof);
        $this->assertSame('approved', $proof->status);
    }

    public function test_admin_adjusts_factors_and_both_values_are_kept(): void
    {
        $proof = $this->submit();
        $this->gemini($proof, ['match_score' => 80, 'quality_score' => 50]);
        [$system, $detail] = [$proof->score, $proof->score_detail]; // 25 + 20 + 10 + 20 + 6
        $this->assertSame(81, $system);
        $url = "/admin/proofs/{$proof->id}/score";
        $this->patch($url, ['factors' => [25, 20, 18, 24, 6]])->assertRedirect('/admin/login');

        $this->actingAs($this->admin, 'admin');
        $this->patch($url, ['factors' => [25, 20, 21, 24, 6]])->assertSessionHasErrors('factors.2'); // เต็ม 20
        $this->patch($url, ['factors' => [25, 20]])->assertSessionHasErrors('factors');
        $this->patch($url, ['factors' => [25, 20, 18, 24, 6], 'note' => 'เห็นของชัด'])->assertSessionHas('success');
        $proof->refresh();
        $this->assertSame([$system, 93, [25, 20, 18, 24, 6], $this->admin->id], [$proof->score, $proof->admin_score, $proof->admin_score_detail, $proof->admin_score_by]);
        $this->assertSame($detail, $proof->score_detail);
        $this->assertSame(93, $this->item->fresh()->proof_score);

        $this->patch($url, ['factors' => [25, 20, 20, 25, 10]]);
        $this->assertSame(99, $proof->fresh()->admin_score); // เต็มทุกข้อก็ไม่เกิน 99

        $this->patch($url, ['factors' => null])->assertSessionHas('success');
        $this->assertSame([$system, null, null], [$proof->fresh()->score, $proof->fresh()->admin_score, $proof->fresh()->admin_score_detail]);
        $this->assertSame($system, $this->item->fresh()->proof_score);
    }

    public function test_score_set_while_waiting_is_used_on_approval_but_not_after_rejection(): void
    {
        $proof = $this->submit();
        $url = "/admin/proofs/{$proof->id}/score";
        $this->actingAs($this->admin, 'admin')->patch($url, ['factors' => [25, 20, 15, 20, 8]])->assertSessionHas('success');
        $this->post("/admin/proofs/{$proof->id}/decide", ['decision' => 'approve', 'match_label' => 'yes']);
        $this->assertSame(88, $this->item->fresh()->proof_score);

        $proof->update(['status' => 'rejected']);
        $this->patch($url, ['factors' => [25, 20, 20, 20, 10]])->assertSessionHas('error');
        $this->assertSame(88, $proof->fresh()->admin_score);
    }

    public function test_system_score_never_reaches_one_hundred(): void
    {
        $proof = new ProofRequest(['score_detail' => [['label' => 'a', 'got' => 100, 'max' => 100]]]);
        $this->assertSame(99, app(\App\Services\ProofScorer::class)->withAi($proof, ['quality_score' => 1, 'match_score' => 1])[0]);
    }

    public function test_daily_limit_sends_the_fourth_try_to_admin(): void
    {
        for ($i = 0; $i < 3; $i++) {
            $proof = $this->submit();
            $this->assertSame('queued', $proof->ai_status);
            $this->gemini($proof, ['verdict' => 'reject', 'reject_reason' => 'R3']);
        }
        $this->assertNull($this->submit()->ai_status);
    }

    public function test_retries_with_old_field_names_when_schema_is_refused(): void
    {
        $proof = $this->submit();
        $ok = json_encode(['verdict' => 'reject', 'confidence' => 96, 'suspicious' => false, 'reject_reason' => 'R4', 'reason' => 'ไม่ตรง']);
        Http::fakeSequence()->push(['error' => ['message' => 'unknown field']], 400)
            ->push(['candidates' => [['content' => ['parts' => [['text' => "```json\n$ok\n```"]]]]]]);
        $this->postJson("/items/{$this->item->id}/proof/ai");
        $this->assertSame('rejected', $proof->fresh()->status);
    }
}
