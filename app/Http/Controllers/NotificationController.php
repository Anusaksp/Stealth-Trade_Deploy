<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\User;
use App\Support\Anon;
use App\Notifications\StealthNotice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;

/**
 * กล่องข้อความของระบบใน header — แสดงเฉพาะแจ้งเตือนอัตโนมัติจากระบบ (StealthNotice)
 * ไม่มีข้อความจากผู้ใช้อื่น (แชทอยู่ที่ /conversations) และไม่มีตัวตนของอีกฝ่าย
 */
class NotificationController extends Controller
{
    public const LIMIT = 15;

    public static function summary(User $user): array
    {
        $base = $user->notifications()->where('type', StealthNotice::class);

        return [
            'unread' => (clone $base)->whereNull('read_at')->count(),
            'items' => (clone $base)->latest()->limit(self::LIMIT)->get()
                ->map(fn (DatabaseNotification $n) => [
                    'id' => $n->id,
                    'kind' => $n->data['kind'] ?? 'system',
                    'message' => $n->data['message'] ?? '',
                    'read' => $n->read_at !== null,
                    'created_at' => $n->created_at?->toISOString(),
                ])->values(),
            'challenges' => [
                'sent' => self::sentChallenges($user),
                'received' => self::receivedChallenges($user),
            ],
        ];
    }

    /**
     * ฝั่งผู้ซื้อ: ชาเลนจ์ที่ฉันส่งไป (เห็นเฉพาะของตัวเอง · ผลหายไปเองหลัง 24 ชม.)
     * ผู้ขายแสดงเป็นชื่อร้าน/นามแฝงเท่านั้น
     */
    private static function sentChallenges(User $user)
    {
        return self::visible(Challenge::where('buyer_id', $user->id))
            ->with('item.user.profile')
            ->get()
            ->map(fn (Challenge $c) => self::row($c, [
                'counterpart' => Anon::shopName($c->item?->user),
                'url' => route('challenges.show', $c, false),
            ]));
    }

    /**
     * ฝั่งผู้ขาย: ชาเลนจ์ที่ส่งมาถึงฉัน — ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" เสมอ (ไม่ส่ง buyer_id)
     */
    private static function receivedChallenges(User $user)
    {
        // ที่ยังอยู่ในคิวยังไม่ส่งให้ผู้ขาย
        return self::visible(Challenge::where('seller_id', $user->id)->where('status', '!=', Challenge::STATUS_QUEUED))
            ->with('item')
            ->get()
            ->map(fn (Challenge $c) => self::row($c, [
                'counterpart' => 'ผู้ซื้อนิรนาม',
                'url' => route('seller.challenges.show', $c, false),
            ]));
    }

    /** ที่ยังรอ + ที่มีผลแล้วแต่ยังไม่เลย 24 ชม. — รอตอบขึ้นก่อน */
    private static function visible($query)
    {
        return $query
            ->where(fn ($q) => $q->whereIn('status', Challenge::OPEN_STATUSES)
                ->orWhere('result_visible_until', '>', now()))
            ->orderByRaw('CASE WHEN status IN (?, ?) THEN 0 ELSE 1 END', [Challenge::STATUS_PENDING, Challenge::STATUS_ANSWERED])
            ->latest('id')
            ->limit(self::LIMIT);
    }

    private static function row(Challenge $c, array $extra): array
    {
        return [
            'id' => $c->id,
            'label' => $c->label(),
            'item_name' => $c->item?->name,
            'status' => $c->status,
            'expires_at' => $c->expires_at?->toISOString(),
            'responded_at' => $c->responded_at?->toISOString(),
            'result_visible_until' => $c->result_visible_until?->toISOString(),
            ...$extra,
        ];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json(self::summary($request->user()));
    }

    public function readAll(Request $request): JsonResponse
    {
        $request->user()->unreadNotifications()->where('type', StealthNotice::class)->update(['read_at' => now()]);

        return response()->json(self::summary($request->user()));
    }

    /** เปิดข้อความ → อ่านแล้ว แล้วคืนลิงก์ภายในเว็บ (กัน open redirect) */
    public function open(Request $request, string $id): JsonResponse
    {
        $n = $request->user()->notifications()->where('type', StealthNotice::class)->findOrFail($id);
        $n->markAsRead();

        $url = (string) ($n->data['url'] ?? '');
        if (! str_starts_with($url, '/') || str_starts_with($url, '//')) {
            $url = null;
        }

        return response()->json(['url' => $url]);
    }
}
