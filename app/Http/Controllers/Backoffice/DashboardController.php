<?php

namespace App\Http\Controllers\Backoffice;

use App\Http\Controllers\Controller;
use App\Models\Challenge;
use App\Models\ChallengeStat;
use App\Models\Item;
use App\Models\Order;
use App\Models\ProofRequest;
use App\Models\User;
use App\Support\Anon;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Dashboard หลังบ้าน (Supervisor + Platform Admin เห็นหน้าเดียวกัน)
 * การ์ดตัวเลข · TPS 1 ชม. · จับสแปม · ตาราง proof พร้อมร้าน เหตุผล และคะแนน
 * ร้านและผู้ซื้อแสดงเป็นรหัสนิรนาม ไม่มีอีเมลหรือชื่อจริง
 */
class DashboardController extends Controller
{
    public const STALE_DAYS = 30;

    private const PROOF_FILTERS = ['all', 'submitted', 'approved', 'returned', 'flagged'];

    public function index(Request $request): Response
    {
        $filter = in_array($request->query('status'), self::PROOF_FILTERS, true) ? $request->query('status') : 'all';

        return Inertia::render('Backoffice/Dashboard', [
            'cards' => $this->cards(),
            'tps' => $this->tps(),
            'spam' => $this->spam(),
            'proofs' => $this->proofTable($filter),
            'filter' => $filter,
            'generated_at' => now()->toISOString(),
        ]);
    }

    private function cards(): array
    {
        $today = $this->startOfToday();
        $pending = ProofRequest::where('status', ProofRequest::STATUS_SUBMITTED);
        $oldest = (clone $pending)->min('submitted_at');

        $listed = Item::listed();

        $buyerIds = Order::distinct()->pluck('buyer_id')
            ->merge(ChallengeStat::distinct()->pluck('buyer_id'))
            ->merge(Challenge::distinct()->pluck('buyer_id'))
            ->unique();

        $challenges30 = ChallengeStat::where('resolved_at', '>=', now()->subDays(30))
            ->whereIn('outcome', [Challenge::STATUS_PASSED, Challenge::STATUS_FAILED, Challenge::STATUS_EXPIRED]);
        $c30 = (clone $challenges30)->count();

        return [
            'proofs_pending' => (clone $pending)->count(),
            'oldest_wait_hours' => $oldest ? (int) floor(Carbon::parse($oldest)->diffInMinutes(now(), true) / 60) : null,
            'release_pending' => ProofRequest::whereIn('status', ProofRequest::RELEASABLE_STATUSES)->whereNull('released_at')->count(),
            'orders_today' => Order::where('created_at', '>=', $today)->count(),
            'orders_today_total' => (float) Order::where('created_at', '>=', $today)->sum('total'),
            'orders_7d' => Order::where('created_at', '>=', now()->subDays(7))->count(),
            'orders_7d_total' => (float) Order::where('created_at', '>=', now()->subDays(7))->sum('total'),
            'stock_available' => (clone $listed)->count(),
            'stock_stale' => (clone $listed)->where('items.created_at', '<', now()->subDays(self::STALE_DAYS))->count(),
            'stale_days' => self::STALE_DAYS,
            'stock_proofed' => (clone $listed)->where('proof_status', Item::PROOF_PROOFED)->count(),
            'buyers' => $buyerIds->count(),
            'sellers' => Item::withTrashed()->distinct()->count('user_id'),
            'users' => User::where('role', User::ROLE_USER)->count(),
            // แถว challenge ถูกลบหลังจบ 24 ชม. → ของวันนี้ยังอยู่ครบ
            'challenges_today' => Challenge::where('created_at', '>=', $today)->count(),
            'challenge_pass_percent_30d' => $c30 > 0
                ? (int) round((clone $challenges30)->where('outcome', Challenge::STATUS_PASSED)->count() * 100 / $c30)
                : null,
            'open_flags' => \App\Models\Flag::open()->count(),
        ];
    }

    /** request ต่อนาที 60 นาทีล่าสุด → TPS เฉลี่ยและสูงสุด */
    private function tps(): array
    {
        $end = now()->startOfMinute();
        $start = $end->copy()->subMinutes(59);

        $rows = DB::table('request_metrics')
            ->where('minute', '>=', $start->toDateTimeString())
            ->pluck('hits', 'minute');

        $series = [];
        for ($t = $start->copy(); $t->lte($end); $t->addMinute()) {
            $key = $t->toDateTimeString();
            $series[] = ['minute' => $t->toISOString(), 'hits' => (int) ($rows[$key] ?? 0)];
        }

        $total = array_sum(array_column($series, 'hits'));
        $peak = max(array_column($series, 'hits'));

        return [
            'series' => $series,
            'total' => $total,
            'avg_tps' => round($total / 3600, 3),
            'peak_tps' => round($peak / 60, 2),
            'last_minute' => end($series)['hits'],
        ];
    }

    private function spam(): array
    {
        // ผู้ซื้อที่ challenge มากสุดใน 1 ชม.
        $challengers = Challenge::where('created_at', '>=', now()->subHour())
            ->select('buyer_id', DB::raw('count(*) as n'))
            ->groupBy('buyer_id')
            ->orderByDesc('n')
            ->limit(5)
            ->get()
            ->map(fn ($r) => ['who' => Anon::buyerCode((int) $r->buyer_id), 'count' => (int) $r->n]);

        // ร้านที่ลงสินค้ามากสุดใน 24 ชม. (รวมที่ลบไปแล้ว)
        $listers = Item::withTrashed()
            ->where('created_at', '>=', now()->subDay())
            ->select('user_id', DB::raw('count(*) as n'))
            ->groupBy('user_id')
            ->orderByDesc('n')
            ->limit(5)
            ->get()
            ->map(fn ($r) => ['who' => Anon::sellerCode((int) $r->user_id), 'count' => (int) $r->n]);

        // บัญชีใหม่หลายบัญชีจาก IP เดียวใน 7 วัน (ซ่อนเลขท้ายของ IP)
        $ips = User::whereNotNull('signup_ip')
            ->where('created_at', '>=', now()->subDays(7))
            ->select('signup_ip', DB::raw('count(*) as n'))
            ->groupBy('signup_ip')
            ->having('n', '>=', 2)
            ->orderByDesc('n')
            ->limit(5)
            ->get()
            ->map(fn ($r) => ['who' => self::maskIp((string) $r->signup_ip), 'count' => (int) $r->n]);

        return [
            'challengers' => $challengers,
            'listers' => $listers,
            'signups_per_ip' => $ips,
        ];
    }

    private function proofTable(string $filter)
    {
        $statuses = match ($filter) {
            'submitted' => [ProofRequest::STATUS_SUBMITTED],
            'approved' => [ProofRequest::STATUS_APPROVED],
            'returned' => [ProofRequest::STATUS_RETURNED, ProofRequest::STATUS_NEEDS_MORE],
            'flagged' => [ProofRequest::STATUS_FLAGGED, ProofRequest::STATUS_REJECTED],
            default => null,
        };

        return ProofRequest::with('item')
            ->whereNotNull('submitted_at')
            ->when($statuses, fn ($q) => $q->whereIn('status', $statuses))
            ->latest('submitted_at')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (ProofRequest $r) => [
                'id' => $r->id,
                'label' => $r->label(),
                'shop' => Anon::sellerCode($r->seller_id),
                'item' => $r->item?->name,
                'status' => $r->status,
                'reason' => $r->reasonLabel() ?? ($r->status === ProofRequest::STATUS_SUBMITTED ? self::reviewReason($r->review_reason) : null),
                'note' => $r->admin_note,
                'auto_score' => $r->auto_score,
                'final_score' => $r->confidence,
                'overridden' => $r->status === ProofRequest::STATUS_APPROVED
                    && $r->auto_score !== null && $r->confidence !== null && $r->auto_score !== $r->confidence,
                'by_human' => $r->admin_id !== null,
                'submitted_at' => $r->submitted_at?->toISOString(),
                'reviewed_at' => $r->reviewed_at?->toISOString(),
            ]);
    }

    private static function reviewReason(?string $code): ?string
    {
        return match ($code) {
            ProofRequest::REVIEW_LOW_SCORE => 'คะแนนอัตโนมัติต่ำ → รอคนตรวจ',
            ProofRequest::REVIEW_WATERMARK => 'รหัสลายน้ำไม่ตรง → รอคนตรวจ',
            ProofRequest::REVIEW_NEW_SELLER => 'ร้านใหม่ → รอคนตรวจ',
            ProofRequest::REVIEW_RANDOM => 'สุ่มตรวจ → รอคนตรวจ',
            default => null,
        };
    }

    private static function maskIp(string $ip): string
    {
        if (str_contains($ip, ':')) {
            return implode(':', array_slice(explode(':', $ip), 0, 3)).':…';
        }
        $parts = explode('.', $ip);

        return count($parts) === 4 ? "{$parts[0]}.{$parts[1]}.{$parts[2]}.x" : $ip;
    }

    private function startOfToday(): Carbon
    {
        return now((string) config('proofstock.verifier.release_timezone', 'Asia/Bangkok'))->startOfDay()->utc();
    }
}
