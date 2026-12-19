<?php

namespace Tests\Feature;

use App\Models\Challenge;
use App\Models\ConfidenceLog;
use App\Models\Flag;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Models\Strike;
use App\Models\User;
use App\Services\Moderation;
use App\Services\StockVerifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Concerns\ProofStockHelpers;
use Tests\TestCase;

/** เฟส 2: Flag, Supervisor และ strike (ข้อ 3) */
class ModerationTest extends TestCase
{
    use ProofStockHelpers, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake();
    }

    private function submitted(User $seller, array $itemAttrs = []): ProofRequest
    {
        $item = $this->itemFor($seller, Item::PROOF_PENDING, $itemAttrs);

        return ProofRequest::create([
            'item_id' => $item->id, 'seller_id' => $seller->id, 'code' => 'ST-'.$item->id.'-AA',
            'code_issued_at' => now(), 'code_expires_at' => now()->addMinutes(15),
            'status' => ProofRequest::STATUS_SUBMITTED, 'submitted_at' => now(),
        ]);
    }

    private function verifierFlags(ProofRequest $req, string $code, ?string $note = null): void
    {
        $this->actingAs($this->staff('verifier'))
            ->post(route('verifier.proofs.decide', $req), array_filter([
                'decision' => 'flag', 'reason_code' => $code, 'note' => $note,
            ]))
            ->assertRedirect(route('verifier.proofs.index'));
    }

    private function openFlag(User $seller, ?Item $item = null): Flag
    {
        return Flag::create([
            'seller_id' => $seller->id, 'item_id' => $item?->id, 'source' => Flag::SOURCE_VERIFIER, 'reason_code' => 'F1',
        ]);
    }

    public function test_verifier_flag_goes_to_supervisor_queue_without_holding_the_shop(): void
    {
        $seller = $this->seller();
        $req = $this->submitted($seller);

        $this->verifierFlags($req, 'F1');

        $flag = Flag::sole();
        $this->assertSame(Flag::STATUS_OPEN, $flag->status);
        $this->assertSame(Flag::SOURCE_VERIFIER, $flag->source);
        $this->assertSame($req->id, $flag->proof_request_id);
        $this->assertFalse($flag->holds_shop);
        $this->assertTrue($seller->fresh()->shopIsOpen());

        $this->actingAs($this->staff('supervisor'))
            ->get(route('supervisor.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Supervisor/Index')
                ->has('flags', 1)
                ->where('flags.0.reason', 'F1 ของไม่ตรงประเภท')
                ->where('flags.0.seller_code', \App\Support\Anon::sellerCode($seller->id)));
    }

    public function test_f2_and_f4_from_verifier_hold_the_whole_shop_until_supervisor_decides(): void
    {
        $seller = $this->seller();
        $other = $this->itemFor($seller, Item::PROOF_PROOFED, ['name' => 'ของชิ้นอื่นของร้าน']);
        $req = $this->submitted($seller);
        $buyer = $this->seller();

        $this->verifierFlags($req, 'F4');

        $this->assertTrue(Flag::sole()->holds_shop);
        $this->assertTrue($seller->fresh()->shopIsHeld());
        $this->assertDatabaseHas('notifications', ['notifiable_id' => $seller->id, 'type' => \App\Notifications\StealthNotice::class]);

        // สินค้าทุกชิ้นของร้านหายจากตลาด ผู้ซื้อเปิดหน้าสินค้าไม่ได้ ซื้อไม่ได้
        $this->actingAs($buyer)->get(route('items.index'))
            ->assertInertia(fn (Assert $page) => $page->has('items.data', 0));
        $this->actingAs($buyer)->get(route('items.show', $other))->assertNotFound();
        $this->actingAs($buyer)->get(route('orders.checkout', $other))->assertRedirect(route('items.show', $other));
        // เจ้าของยังเปิดดูของตัวเองได้ แต่ลงขายใหม่ไม่ได้
        $this->actingAs($seller)->get(route('items.show', $other))->assertOk();
        $this->actingAs($seller->fresh())->get(route('items.create'))->assertRedirect(route('account.items'));

        // Supervisor ยกเลิก → ร้านกลับมาเปิด
        $this->actingAs($this->staff('supervisor'))
            ->post(route('supervisor.flags.decide', Flag::sole()), ['action' => 'dismiss'])
            ->assertRedirect(route('supervisor.index'));

        $this->assertFalse($seller->fresh()->shopIsHeld());
        $this->actingAs($buyer)->get(route('items.show', $other))->assertOk();
    }

    public function test_buyer_report_never_holds_the_shop_even_for_f4(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller, Item::PROOF_PROOFED);

        $this->actingAs($this->seller())
            ->post(route('items.report', $item), ['reason_code' => 'F4'])
            ->assertSessionHasNoErrors();

        $flag = Flag::sole();
        $this->assertSame(Flag::SOURCE_BUYER, $flag->source);
        $this->assertFalse($flag->holds_shop);
        $this->assertTrue($seller->fresh()->shopIsOpen());
    }

    public function test_strikes_escalate_warn_then_suspend_then_ban(): void
    {
        $seller = $this->seller();
        $supervisor = $this->staff('supervisor');
        $mod = app(Moderation::class);

        // strike 1: เตือน + ซ่อนสินค้าที่ถูก Flag
        $first = $this->itemFor($seller, Item::PROOF_PROOFED);
        $keep = $this->itemFor($seller, Item::PROOF_PROOFED, ['name' => 'ของที่ไม่โดน']);
        $s1 = $mod->confirm($this->openFlag($seller, $first), $supervisor);
        $this->assertSame([1, Strike::EFFECT_WARN], [$s1->number, $s1->effect]);
        $this->assertSame(Item::STATUS_HIDDEN, $first->fresh()->status);
        $this->assertSame(Item::STATUS_AVAILABLE, $keep->fresh()->status);
        $this->assertTrue($seller->fresh()->canListItems());

        // strike 2: ห้ามลงขาย 7 วัน + ถอดป้าย proof ทุกชิ้น
        $second = $this->itemFor($seller, Item::PROOF_PROOFED);
        $s2 = $mod->confirm($this->openFlag($seller, $second), $supervisor);
        $this->assertSame([2, Strike::EFFECT_SUSPEND], [$s2->number, $s2->effect]);
        $seller->refresh();
        $this->assertFalse($seller->canListItems());
        $this->assertTrue($seller->listing_suspended_until->between(now()->addDays(7)->subMinute(), now()->addDays(7)->addMinute()));
        $this->assertSame(Item::PROOF_REVOKED, $keep->fresh()->proof_status);
        $this->assertTrue($keep->fresh()->canStartProof());
        $this->actingAs($seller->fresh())->get(route('items.create'))->assertRedirect(route('account.items'))
            ->assertSessionHas('error');

        // พ้น 7 วันแล้วลงขายได้อีก
        $this->travel(8)->days();
        $this->assertTrue($seller->fresh()->canListItems());

        // strike 3: แบน → สินค้าทั้งร้านหายจากตลาด เริ่ม proof ไม่ได้
        $s3 = $mod->confirm($this->openFlag($seller), $supervisor);
        $this->assertSame([3, Strike::EFFECT_BAN], [$s3->number, $s3->effect]);
        $this->assertTrue($seller->fresh()->isBanned());
        $this->actingAs($this->seller())->get(route('items.show', $keep))->assertNotFound();
        $this->actingAs($seller->fresh())
            ->post(route('items.proof.start', $keep), ['confirm' => '1'])
            ->assertRedirect(route('items.proof.intro', $keep));
        $this->assertSame(0, ProofRequest::where('item_id', $keep->id)->count());
    }

    public function test_strikes_older_than_180_days_do_not_count(): void
    {
        $seller = $this->seller();
        $supervisor = $this->staff('supervisor');
        $mod = app(Moderation::class);

        $mod->confirm($this->openFlag($seller), $supervisor);
        $mod->confirm($this->openFlag($seller), $supervisor);
        $this->travel(181)->days();

        $strike = $mod->confirm($this->openFlag($seller), $supervisor);

        $this->assertSame(1, $strike->number);
        $this->assertFalse($seller->fresh()->isBanned());
    }

    public function test_dismissing_a_proof_flag_turns_it_into_a_return_the_seller_can_retry(): void
    {
        $seller = $this->seller();
        $req = $this->submitted($seller);
        $this->verifierFlags($req, 'F3');

        // ปล่อยผลไปแล้ว → สินค้าขึ้นว่าถูก Flag
        app(StockVerifier::class)->releaseDue();
        $this->assertSame(Item::PROOF_FLAGGED, $req->item->fresh()->proof_status);

        $this->actingAs($this->staff('supervisor'))
            ->post(route('supervisor.flags.decide', Flag::sole()), ['action' => 'dismiss', 'note' => 'รูปไม่ได้ซ้ำจริง']);

        $this->assertSame(Flag::STATUS_DISMISSED, Flag::sole()->status);
        $this->assertSame(ProofRequest::STATUS_RETURNED, $req->fresh()->status);
        $this->assertSame(Item::PROOF_RETURNED, $req->item->fresh()->proof_status);
        $this->assertTrue($req->item->fresh()->canStartProof());
        $this->assertSame(0, Strike::count());
        $this->assertTrue(ConfidenceLog::where('proof_request_id', $req->id)->where('decision', 'flag_dismissed')->exists());
    }

    public function test_five_returns_in_seven_days_auto_flags_the_shop_once(): void
    {
        $seller = $this->seller();
        $verifier = $this->staff('verifier');

        foreach (range(1, 6) as $i) {
            $req = $this->submitted($seller);
            $this->actingAs($verifier)
                ->post(route('verifier.proofs.decide', $req), ['decision' => 'return', 'reason_code' => 'R2']);

            $this->assertSame($i >= 5 ? 1 : 0, Flag::where('source', Flag::SOURCE_AUTO)->count(), "หลังตีกลับครั้งที่ {$i}");
        }

        $flag = Flag::where('source', Flag::SOURCE_AUTO)->sole();
        $this->assertSame('F5', $flag->reason_code);
        $this->assertFalse($flag->holds_shop);
    }

    public function test_buyer_report_rules(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller, Item::PROOF_PROOFED);
        $buyer = $this->seller();

        // ต้องเลือกเหตุผล, F5 ต้องพิมพ์รายละเอียด
        $this->actingAs($buyer)->post(route('items.report', $item), [])->assertSessionHasErrors('reason_code');
        $this->actingAs($buyer)->post(route('items.report', $item), ['reason_code' => 'F5'])->assertSessionHasErrors('note');
        // รายงานร้านตัวเองไม่ได้
        $this->actingAs($seller)->post(route('items.report', $item), ['reason_code' => 'F1'])->assertSessionHasErrors('report');

        $this->actingAs($buyer)->post(route('items.report', $item), ['reason_code' => 'F2', 'note' => 'แพงกว่าร้านอื่น 5 เท่า'])
            ->assertSessionHasNoErrors();
        // ค้างได้ 1 เรื่องต่อร้าน
        $this->actingAs($buyer)->post(route('items.report', $item), ['reason_code' => 'F1'])->assertSessionHasErrors('report');
        $this->assertSame(1, Flag::count());

        // หน้าสินค้าบอกผู้ซื้อว่ารายงานไปแล้ว และไม่บอกร้านว่าใครรายงาน
        $this->actingAs($buyer)->get(route('items.show', $item))
            ->assertInertia(fn (Assert $page) => $page->where('report.already', true));
        $this->actingAs($this->staff('supervisor'))->get(route('supervisor.flags.show', Flag::sole()))
            ->assertOk()
            ->assertDontSee($buyer->email)
            ->assertDontSee($seller->email);
    }

    public function test_only_supervisor_can_decide_flags_and_failed_challenges(): void
    {
        $seller = $this->seller();
        $flag = $this->openFlag($seller, $this->itemFor($seller, Item::PROOF_PROOFED));
        $verifier = $this->staff('verifier');

        $this->actingAs($verifier)->get(route('supervisor.index'))->assertForbidden();
        $this->actingAs($verifier)->post(route('supervisor.flags.decide', $flag), ['action' => 'confirm'])->assertForbidden();
        $this->actingAs($this->staff('admin'))->get(route('supervisor.index'))->assertForbidden();
        $this->actingAs($seller)->get(route('supervisor.flags.show', $flag))->assertForbidden();

        $item = $this->itemFor($seller, Item::PROOF_PROOFED, ['proof_suspended_at' => now()]);
        $challenge = Challenge::create([
            'item_id' => $item->id, 'buyer_id' => $this->seller()->id, 'seller_id' => $seller->id,
            'code' => 'ST-X1-AA', 'angles' => ['front', 'back'], 'tilt' => 15, 'salt' => 's', 'commitment_hash' => str_repeat('a', 64),
            'status' => Challenge::STATUS_FAILED, 'expires_at' => now()->addHours(5), 'responded_at' => now(),
        ]);
        $this->actingAs($verifier)->post(route('supervisor.challenges.resolve', $challenge), ['action' => 'restore'])->assertForbidden();

        $supervisor = $this->staff('supervisor');
        $this->actingAs($supervisor)->post(route('supervisor.challenges.resolve', $challenge), ['action' => 'restore']);
        $this->assertNull($item->fresh()->proof_suspended_at);

        // ตัดสินซ้ำไม่ได้
        $this->actingAs($supervisor)->post(route('supervisor.flags.decide', $flag), ['action' => 'confirm']);
        $this->actingAs($supervisor)->post(route('supervisor.flags.decide', $flag), ['action' => 'confirm'])->assertStatus(409);
        $this->assertSame(1, Strike::count());
    }

    public function test_seller_cannot_unhide_an_item_hidden_by_a_confirmed_flag(): void
    {
        $seller = $this->seller();
        $item = $this->itemFor($seller, Item::PROOF_PROOFED);
        app(Moderation::class)->confirm($this->openFlag($seller, $item), $this->staff('supervisor'));

        $this->actingAs($seller)
            ->patch(route('account.items.status', $item), ['status' => 'available'])
            ->assertSessionHas('error');

        $this->assertSame(Item::STATUS_HIDDEN, $item->fresh()->status);

        $this->actingAs($seller)->get(route('account.items'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('standing.active_strikes', 1)
                ->where('standing.can_list', true));
    }
}
