<?php

namespace Tests\Feature;

use App\Models\ConfidenceLog;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Models\User;
use App\Services\ImageProcessor;
use App\Services\StockVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use LogicException;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

/** เฟส 1: Stock Verifier, สูตร % 5 ปัจจัย, log, ปล่อยผลเป็นรอบ */
class StockVerifierTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
    }

    /** คำขอที่ส่งแล้ว + รูปตามจำนวน/คุณภาพที่กำหนด (ไม่ผ่านกล้อง) */
    private function submitted(User $seller, int $photos = 4, float $quality = 0.85, array $attrs = []): ProofRequest
    {
        $item = $this->itemFor($seller, Item::PROOF_PENDING);
        $req = ProofRequest::create(array_merge([
            'item_id' => $item->id, 'seller_id' => $seller->id, 'code' => 'ST-'.strtoupper(substr(md5((string) $item->id), 0, 4)).'-11',
            'code_issued_at' => now(), 'code_expires_at' => now()->addMinutes(15),
            'status' => ProofRequest::STATUS_SUBMITTED, 'submitted_at' => now(),
        ], $attrs));

        foreach (array_slice(['front', 'back', 'side', 'side_other', 'top', 'defect'], 0, $photos) as $angle) {
            $req->photos()->create([
                'angle' => $angle, 'path' => "proofs/t/{$req->id}-{$angle}.jpg", 'watermark_code' => $req->code,
                'captured_at' => now(), 'sha256' => str_repeat('a', 64), 'quality' => $quality,
            ]);
        }

        return $req;
    }

    /** ประวัติร้าน: proof ที่ตัดสินแล้ว $approved ผ่าน + $returned ตีกลับ */
    private function history(User $seller, int $approved, int $returned = 0): void
    {
        foreach (array_merge(array_fill(0, $approved, ProofRequest::STATUS_APPROVED), array_fill(0, $returned, ProofRequest::STATUS_RETURNED)) as $status) {
            $item = $this->itemFor($seller);
            ProofRequest::create([
                'item_id' => $item->id, 'seller_id' => $seller->id, 'code' => 'ST-H'.$item->id,
                'code_issued_at' => now()->subMonth(), 'code_expires_at' => now()->subMonth(),
                'status' => $status, 'submitted_at' => now()->subMonth(), 'reviewed_at' => now()->subMonth(),
                'released_at' => now()->subMonth(),
            ]);
        }
    }

    public function test_formula_reproduces_the_92_percent_example(): void
    {
        // หูฟัง 4 รูป (20) ลายน้ำครบ (20) คุณภาพ 0.85 (17) ตรงประกาศ (25) ร้านผ่านทุกครั้ง (10) = 92
        $seller = $this->seller();
        $this->history($seller, 3);
        $req = $this->submitted($seller, 4, 0.85);

        $a = app(StockVerifier::class)->assess($req, 'match');

        $this->assertSame(['photos' => 20, 'watermark' => 20, 'quality' => 17, 'match' => 25, 'history' => 10], $a['factors']);
        $this->assertSame(92, $a['score']);
    }

    public function test_score_is_capped_at_99_and_new_seller_gets_half_history(): void
    {
        $seller = $this->seller();
        $req = $this->submitted($seller, 6, 1.0);

        $a = app(StockVerifier::class)->assess($req, 'match');
        $this->assertSame(5, $a['factors']['history']);
        $this->assertSame(95, $a['score']); // 25+20+20+25+5

        $this->history($seller, 4);
        $this->assertSame(99, app(StockVerifier::class)->assess($req, 'match')['score']); // 100 → 99
    }

    public function test_good_proof_from_established_seller_is_auto_approved_but_released_later(): void
    {
        $seller = $this->seller();
        $this->history($seller, 3);
        $req = $this->submitted($seller, 4, 0.85);

        app(StockVerifier::class)->onSubmit($req);
        $req->refresh();

        // ระบบยังเทียบรูปกับประกาศไม่ได้ → "ไม่แน่ใจ" 12 → 20+20+17+12+10 = 79
        $this->assertSame(ProofRequest::STATUS_APPROVED, $req->status);
        $this->assertNull($req->review_reason);
        $this->assertNull($req->admin_id);
        $this->assertSame(79, $req->confidence);
        $this->assertNull($req->released_at);
        $this->assertSame(Item::PROOF_PENDING, $req->item->proof_status);

        $this->assertSame(['suggested', 'approved'], ConfidenceLog::where('proof_request_id', $req->id)->orderBy('id')->pluck('decision')->all());
        $this->assertSame('system', ConfidenceLog::first()->actor_role);

        $this->artisan('proofs:release')->expectsOutput('released: 1');
        $this->assertSame(Item::PROOF_PROOFED, $req->item->fresh()->proof_status);
        $this->assertSame(79, $req->item->fresh()->proof_confidence);
        $this->assertSame(1, $seller->notifications()->count());
    }

    public function test_routing_to_humans_only_for_abnormal_cases(): void
    {
        $verifier = app(StockVerifier::class);

        // คะแนนต่ำ → คนตรวจ
        $seller = $this->seller();
        $this->history($seller, 3);
        $this->assertSame(ProofRequest::REVIEW_LOW_SCORE, $verifier->onSubmit($this->submitted($seller, 2, 0.2))->review_reason);

        // มีรูปที่รหัสลายน้ำไม่ตรง แม้คะแนนรวมยังผ่าน → คนตรวจ
        $req = $this->submitted($seller, 6, 1.0);
        $req->photos()->first()->update(['watermark_code' => 'ST-XXXX-99']);
        $this->assertSame(ProofRequest::REVIEW_WATERMARK, $verifier->onSubmit($req)->review_reason);

        // ร้านใหม่ คะแนนดี ลายน้ำครบ → ระบบตัดสินเอง ไม่บังคับให้คนตรวจ
        $fresh = $this->seller();
        $req = $verifier->onSubmit($this->submitted($fresh, 6, 1.0));
        $this->assertNull($req->review_reason);
        $this->assertSame(ProofRequest::STATUS_APPROVED, $req->status);

        // ไม่มีการสุ่ม: ส่งเคสปกติซ้ำหลายครั้งก็ไม่มีชิ้นไหนถูกส่งให้คน
        foreach (range(1, 30) as $i) {
            $this->assertNull($verifier->onSubmit($this->submitted($seller, 6, 1.0))->review_reason);
        }
    }

    public function test_override_needs_reason_and_big_override_needs_note(): void
    {
        $seller = $this->seller();
        $req = $this->submitted($seller, 4, 0.85);
        $verifier = $this->staff('verifier');
        // คะแนนแนะนำเมื่อ "ตรง": 20+20+17+25+5 = 87

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), [
            'decision' => 'approve', 'listing_match' => 'match', 'score' => 80,
        ])->assertSessionHasErrors('override_reason');

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), [
            'decision' => 'approve', 'listing_match' => 'match', 'score' => 60, 'override_reason' => 'doubtful',
        ])->assertSessionHasErrors('note');

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), [
            'decision' => 'approve', 'listing_match' => 'mismatch',
        ])->assertSessionHasErrors('listing_match');

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), [
            'decision' => 'approve', 'listing_match' => 'match', 'score' => 80, 'override_reason' => 'doubtful',
        ])->assertSessionDoesntHaveErrors();

        $req->refresh();
        $this->assertSame(80, $req->confidence);
        $this->assertSame($verifier->id, $req->admin_id);

        $log = ConfidenceLog::where('proof_request_id', $req->id)->latest('id')->first();
        $this->assertSame(87, $log->suggested_score);
        $this->assertSame(80, $log->final_score);
        $this->assertSame('verifier', $log->actor_role);
        $this->assertSame('doubtful', $log->reason);
        $this->assertTrue($log->isOverride());
        $this->assertSame(25, $log->breakdown['factors']['match']);

        // ตรวจซ้ำไม่ได้
        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'return', 'reason_code' => 'R1'])
            ->assertStatus(409);
    }

    public function test_flag_other_requires_a_note_and_blocks_new_proofs(): void
    {
        $seller = $this->seller();
        $req = $this->submitted($seller);
        $verifier = $this->staff('verifier');

        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'flag', 'reason_code' => 'F5'])
            ->assertSessionHasErrors('note');
        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'flag', 'reason_code' => 'R1'])
            ->assertSessionHasErrors('reason_code');
        $this->actingAs($verifier)->post(route('verifier.proofs.decide', $req), ['decision' => 'flag', 'reason_code' => 'F1'])
            ->assertSessionDoesntHaveErrors();

        app(StockVerifier::class)->releaseDue();

        $item = $req->item->fresh();
        $this->assertSame(Item::PROOF_FLAGGED, $item->proof_status);
        $this->assertFalse($item->canStartProof());
    }

    public function test_confidence_logs_cannot_be_edited_or_deleted(): void
    {
        $req = $this->submitted($this->seller());
        app(StockVerifier::class)->onSubmit($req);
        $log = ConfidenceLog::firstOrFail();

        try {
            $log->update(['final_score' => 99]);
            $this->fail('แก้ log ได้');
        } catch (LogicException) {
        }

        try {
            $log->delete();
            $this->fail('ลบ log ได้');
        } catch (LogicException) {
        }

        $this->assertNull($log->fresh()->final_score);
    }

    public function test_seller_never_sees_score_or_decision_before_release(): void
    {
        $seller = $this->seller();
        $this->history($seller, 3);
        $req = $this->submitted($seller, 4, 0.85);
        app(StockVerifier::class)->onSubmit($req); // ระบบให้ผ่านแล้ว แต่ยังไม่ปล่อย

        $res = $this->actingAs($seller)->get(route('items.proof.review', $req->item));
        $res->assertInertia(fn (Assert $page) => $page
            ->where('request.status', 'waiting')
            ->where('request.confidence', null)
            ->where('request.release_times', ['09:00', '21:00']));

        $json = $this->pageJson($res);
        $this->assertStringNotContainsString('auto_score', $json);
        $this->assertStringNotContainsString('review_reason', $json);
        $this->assertStringNotContainsString('approved', $json);
    }

    public function test_only_supervisor_can_release_early(): void
    {
        $seller = $this->seller();
        $this->history($seller, 3);
        $req = $this->submitted($seller, 4, 0.85);
        app(StockVerifier::class)->onSubmit($req);

        $this->actingAs($this->staff('verifier'))->post(route('verifier.proofs.release'))->assertForbidden();
        $this->assertNull($req->fresh()->released_at);

        $supervisor = $this->staff('supervisor');
        $this->actingAs($supervisor)->get(route('verifier.proofs.index'))
            ->assertInertia(fn (Assert $page) => $page->where('release.pending', 1)->where('release.can_release', true));
        $this->actingAs($supervisor)->post(route('verifier.proofs.release'))->assertSessionHas('success', 'ปล่อยผลแล้ว 1 รายการ');

        $this->assertNotNull($req->fresh()->released_at);
        $this->assertSame(Item::PROOF_PROOFED, $req->item->fresh()->proof_status);
    }

    public function test_role_cannot_be_mass_assigned_and_command_sets_it(): void
    {
        $user = User::factory()->create();
        $user->update(['role' => 'admin']);
        $this->assertSame('user', $user->fresh()->roleName());

        $this->artisan('user:role', ['email' => $user->email, 'role' => 'supervisor'])->assertSuccessful();
        $this->assertTrue($user->fresh()->isSupervisor());
        $this->artisan('user:role', ['email' => $user->email, 'role' => 'god'])->assertFailed();
    }

    public function test_quality_scores_sharp_images_above_blank_ones(): void
    {
        $images = app(ImageProcessor::class);

        $blank = imagecreatetruecolor(400, 300);
        imagefill($blank, 0, 0, imagecolorallocate($blank, 128, 128, 128));

        $sharp = imagecreatetruecolor(400, 300);
        imagefill($sharp, 0, 0, imagecolorallocate($sharp, 128, 128, 128));
        for ($x = 0; $x < 400; $x += 8) {
            imagefilledrectangle($sharp, $x, 0, $x + 3, 299, imagecolorallocate($sharp, 20, 20, 20));
        }

        $dark = imagecreatetruecolor(400, 300);

        $this->assertSame(0.4, $images->quality($blank));   // แสงดี ไม่มีขอบ
        $this->assertSame(1.0, $images->quality($sharp));   // แสงดี ขอบคม
        $this->assertSame(0.0, $images->quality($dark));    // มืดสนิท
    }
}
