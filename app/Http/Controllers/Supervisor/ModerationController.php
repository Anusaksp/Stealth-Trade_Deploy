<?php

namespace App\Http\Controllers\Supervisor;

use App\Http\Controllers\Controller;
use App\Http\Controllers\ProofController;
use App\Models\Challenge;
use App\Models\ConfidenceLog;
use App\Models\Flag;
use App\Models\Item;
use App\Models\ProofRequest;
use App\Models\Strike;
use App\Models\User;
use App\Notifications\StealthNotice;
use App\Services\ChallengeService;
use App\Services\Moderation;
use App\Support\Angles;
use App\Support\Anon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Supervisor (คนเท่านั้น): ยืนยัน/ยกเลิก Flag, ตัดสินชาเลนจ์ที่ไม่ผ่าน, ดูสถิติ override ของผู้ตรวจ
 * เห็นร้านเป็นรหัสนิรนาม ไม่เห็นอีเมล และไม่เห็นตัวตนผู้ซื้อที่รายงาน
 */
class ModerationController extends Controller
{
    public function index(): Response
    {
        $open = Flag::open()
            ->with(['item.images', 'seller'])
            // ระงับร้านอยู่ขึ้นก่อน แล้วเก่าสุดก่อน
            ->orderByDesc('holds_shop')
            ->orderBy('created_at')
            ->get()
            ->map(fn (Flag $f) => $this->summary($f));

        $recent = Flag::whereIn('status', [Flag::STATUS_CONFIRMED, Flag::STATUS_DISMISSED])
            ->with(['item.images', 'seller', 'strike'])
            ->latest('decided_at')
            ->limit(15)
            ->get()
            ->map(fn (Flag $f) => $this->summary($f));

        // ชาเลนจ์ไม่ผ่าน → ป้ายถูกพักไว้ รอตัดสิน (ไม่ส่งข้อมูลผู้ซื้อ)
        $failed = Challenge::with('item')
            ->where('status', Challenge::STATUS_FAILED)
            ->whereHas('item', fn ($q) => $q->whereNotNull('proof_suspended_at'))
            ->latest('responded_at')
            ->get()
            ->map(fn (Challenge $c) => [
                'id' => $c->id,
                'label' => $c->label(),
                'item_name' => $c->item?->name,
                'seller_code' => Anon::sellerCode($c->seller_id),
                'responded_at' => $c->responded_at?->toISOString(),
                'angles' => Angles::describe($c->angles ?? []),
                'photos' => ProofController::photoMap($c),
                'request_text' => $c->request_text,
                'why' => $c->buyer_verdict === 'mismatch' ? 'ผู้ซื้อบอกว่ารูปไม่ตรงคำขอ' : 'ระบบตรวจรหัสหรือเวลาไม่ผ่าน',
            ]);

        // ผู้ขายรายงานคำขอไม่เหมาะสม → นาฬิกาหยุด รอตัดสิน (ผู้ซื้อเป็นนิรนาม)
        $reported = Challenge::with('item')
            ->where('status', Challenge::STATUS_REPORTED)
            ->orderBy('reported_at')
            ->get()
            ->map(fn (Challenge $c) => [
                'id' => $c->id,
                'label' => $c->label(),
                'item_name' => $c->item?->name,
                'seller_code' => Anon::sellerCode($c->seller_id),
                'request_text' => $c->request_text,
                'photo_count' => $c->photo_count,
                'report_note' => $c->report_note,
                'reported_at' => $c->reported_at?->toISOString(),
                'paused_seconds' => $c->paused_seconds,
            ]);

        return Inertia::render('Supervisor/Index', [
            'flags' => $open,
            'recent' => $recent,
            'failedChallenges' => $failed,
            'reportedChallenges' => $reported,
            'overrides' => $this->overrideStats(),
            'policy' => [
                'window_days' => config('proofstock.moderation.strike_window_days'),
                'hold_hours' => config('proofstock.moderation.hold_decide_hours'),
                'warn_percent' => config('proofstock.moderation.override_warn_percent'),
            ],
        ]);
    }

    public function show(Flag $flag): Response
    {
        $flag->load(['item.images', 'item.itemType', 'seller', 'proofRequest', 'strike']);
        $seller = $flag->seller;
        $item = $flag->item;
        $req = $flag->proofRequest;

        $activeStrikes = $seller?->activeStrikeCount() ?? 0;
        $banAt = config('proofstock.moderation.ban_at');
        $next = min($activeStrikes + 1, $banAt);
        $nextEffect = $next >= $banAt ? Strike::EFFECT_BAN : ($next === 2 ? Strike::EFFECT_SUSPEND : Strike::EFFECT_WARN);

        $proofs = ProofRequest::where('seller_id', $flag->seller_id)->whereNotNull('reviewed_at');

        return Inertia::render('Supervisor/Show', [
            'flag' => $this->summary($flag) + [
                'note' => $flag->note,
                'decision_note' => $flag->decision_note,
            ],
            'item' => $item ? [
                'id' => $item->id,
                'name' => $item->name,
                'price' => $item->price,
                'type' => $item->itemType?->name,
                'description' => $item->description,
                'status' => $item->status,
                'images' => $item->images->pluck('path')->values(),
            ] : null,
            'proof' => $req ? [
                'label' => $req->label(),
                'status' => $req->status,
                'auto_score' => $req->auto_score,
                'proof_photos' => ProofController::photoMap($req),
                'verifier_note' => $req->admin_note,
            ] : null,
            'history' => [
                'active_strikes' => $activeStrikes,
                'total_strikes' => $seller?->strikes()->count() ?? 0,
                'flags_confirmed' => Flag::where('seller_id', $flag->seller_id)->where('status', Flag::STATUS_CONFIRMED)->count(),
                'flags_dismissed' => Flag::where('seller_id', $flag->seller_id)->where('status', Flag::STATUS_DISMISSED)->count(),
                'proofs_decided' => (clone $proofs)->count(),
                'proofs_approved' => (clone $proofs)->where('status', ProofRequest::STATUS_APPROVED)->count(),
                'returns_recent' => (clone $proofs)->where('status', ProofRequest::STATUS_RETURNED)
                    ->where('reviewed_at', '>=', now()->subDays(config('proofstock.moderation.auto_flag_days')))->count(),
                'items_listed' => Item::where('user_id', $flag->seller_id)->where('status', Item::STATUS_AVAILABLE)->count(),
                'shop_held' => (bool) $seller?->shopIsHeld(),
                'banned' => (bool) $seller?->isBanned(),
            ],
            'next' => [
                'number' => $next,
                'effect' => Strike::describeEffect($nextEffect),
                'window_days' => config('proofstock.moderation.strike_window_days'),
            ],
        ]);
    }

    public function decide(Request $request, Flag $flag, Moderation $moderation): RedirectResponse
    {
        abort_unless($flag->isOpen(), 409, 'เรื่องนี้ตัดสินไปแล้ว');

        $data = $request->validate([
            'action' => ['required', 'in:confirm,dismiss'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        $note = trim((string) ($data['note'] ?? '')) ?: null;

        if ($data['action'] === 'confirm') {
            $strike = $moderation->confirm($flag, $request->user(), $note);
            $msg = "ยืนยัน Flag แล้ว · ร้านได้ strike ครั้งที่ {$strike->number} ({$strike->effectLabel()})";
        } else {
            $moderation->dismiss($flag, $request->user(), $note);
            $msg = 'ยกเลิก Flag แล้ว · ไม่นับเป็นโทษ';
        }

        return redirect()->route('supervisor.index')->with('success', $msg);
    }

    /** ชาเลนจ์ไม่ผ่าน: คืนป้าย หรือ ถอนป้าย */
    public function resolveChallenge(Request $request, Challenge $challenge): RedirectResponse
    {
        $data = $request->validate(['action' => ['required', 'in:restore,revoke']]);
        $item = $challenge->item;
        abort_unless($item, 404);

        if ($data['action'] === 'restore') {
            $item->update(['proof_suspended_at' => null]);
        } else {
            $item->update([
                'proof_status' => Item::PROOF_REVOKED,
                'proof_confidence' => null,
                'proof_suspended_at' => null,
            ]);
            $item->user?->notify(new StealthNotice(
                'proof_revoked',
                'ป้ายพิสูจน์ของ "'.$item->name.'" ถูกถอน · พิสูจน์ใหม่ได้',
                route('items.proof.intro', $item, false),
                null,
                $item->id,
            ));
        }

        return back()->with('success', 'บันทึกแล้ว');
    }

    /** คำขอที่ผู้ขายรายงาน: เหมาะสม → ตอบต่อ · ไม่เหมาะสม → ยกเลิก */
    public function decideReport(Request $request, Challenge $challenge, ChallengeService $service): RedirectResponse
    {
        $data = $request->validate(['action' => ['required', 'in:resume,reject']]);
        $service->decideReport($challenge, $data['action'] === 'resume');

        return back()->with('success', $data['action'] === 'resume'
            ? 'ให้ผู้ขายตอบต่อแล้ว · เวลานับต่อจากเดิม'
            : 'ยกเลิกชาเลนจ์แล้ว · ไม่นับพลาดให้ผู้ขาย');
    }

    private function summary(Flag $f): array
    {
        return [
            'id' => $f->id,
            'label' => $f->label(),
            'status' => $f->status,
            'source' => $f->source,
            'source_label' => $f->sourceLabel(),
            'reason_code' => $f->reason_code,
            'reason' => $f->reasonLabel(),
            'holds_shop' => $f->holds_shop,
            'seller_code' => Anon::sellerCode($f->seller_id),
            'item_name' => $f->item?->name,
            'cover' => $f->item?->images->first()?->path,
            'created_at' => $f->created_at?->toISOString(),
            'decided_at' => $f->decided_at?->toISOString(),
            'hold_deadline' => $f->holds_shop && $f->isOpen()
                ? $f->created_at->copy()->addHours(config('proofstock.moderation.hold_decide_hours'))->toISOString()
                : null,
            'strike' => $f->relationLoaded('strike') && $f->strike ? [
                'number' => $f->strike->number,
                'effect' => $f->strike->effectLabel(),
            ] : null,
        ];
    }

    /**
     * สถิติ override ของผู้ตรวจแต่ละคน (ข้อ 7) — override = ผ่านด้วยคะแนนต่างจากที่ระบบ suggest
     * ถ้าเกิน override_warn_percent ของงาน → เตือน (สูตรหรือผู้ตรวจอาจมีปัญหา)
     */
    private function overrideStats(): array
    {
        $logs = ConfidenceLog::whereNotNull('actor_id')
            ->whereIn('decision', [ProofRequest::STATUS_APPROVED, ProofRequest::STATUS_RETURNED, ProofRequest::STATUS_FLAGGED])
            ->where('created_at', '>=', now()->subDays(30))
            ->get(['actor_id', 'decision', 'suggested_score', 'final_score']);

        $warn = config('proofstock.moderation.override_warn_percent');
        $roles = User::whereIn('id', $logs->pluck('actor_id')->unique())->get(['id', 'role'])->keyBy('id');

        return $logs->groupBy('actor_id')->map(function ($rows, $actorId) use ($warn, $roles) {
            $total = $rows->count();
            $overrides = $rows->filter(fn ($r) => $r->decision === ProofRequest::STATUS_APPROVED
                && $r->final_score !== null && $r->final_score !== $r->suggested_score)->count();
            $percent = $total ? (int) round($overrides * 100 / $total) : 0;

            return [
                'code' => 'V-'.str_pad((string) $actorId, 3, '0', STR_PAD_LEFT),
                'role' => $roles[$actorId]->role ?? null,
                'decisions' => $total,
                'approved' => $rows->where('decision', ProofRequest::STATUS_APPROVED)->count(),
                'returned' => $rows->where('decision', ProofRequest::STATUS_RETURNED)->count(),
                'flagged' => $rows->where('decision', ProofRequest::STATUS_FLAGGED)->count(),
                'overrides' => $overrides,
                'override_percent' => $percent,
                'warn' => $percent > $warn,
            ];
        })->sortByDesc('decisions')->values()->all();
    }
}
