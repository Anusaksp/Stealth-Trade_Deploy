<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user(),
                'profile' => $request->user()?->profile,
            ],
            // กล่องข้อความของระบบใน header (lazy — คำนวณเฉพาะตอน render)
            'systemInbox' => fn () => $request->user()
                ? \App\Http\Controllers\NotificationController::summary($request->user())
                : null,
            // เมนูหลังบ้านใน header — null สำหรับผู้ใช้ทั่วไป (ไม่บอกว่ามีระบบหลังบ้าน)
            'staff' => fn () => $request->user()?->isStaff()
                ? self::staffMenu($request->user())
                : null,
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
        ];
    }

    /** @return array{role: string, queue: int, moderation: int, release_pending: int} */
    public static function staffMenu(\App\Models\User $user): array
    {
        $supervisor = $user->isSupervisor();

        return [
            'role' => $user->roleName(),
            // งานรอ Stock Verifier: proof ที่ระบบส่งมาให้คนตรวจ
            'queue' => $user->canReviewProofs()
                ? \App\Models\ProofRequest::where('status', \App\Models\ProofRequest::STATUS_SUBMITTED)->count()
                : 0,
            // งานรอ Supervisor: Flag ที่ยังไม่ตัดสิน + ชาเลนจ์ไม่ผ่านที่ป้ายถูกพัก
            'moderation' => $supervisor
                ? \App\Models\Flag::open()->count()
                    + \App\Models\Challenge::where('status', \App\Models\Challenge::STATUS_FAILED)
                        ->whereHas('item', fn ($q) => $q->whereNotNull('proof_suspended_at'))->count()
                    + \App\Models\Challenge::where('status', \App\Models\Challenge::STATUS_REPORTED)->count()
                : 0,
            'release_pending' => $supervisor
                ? \App\Models\ProofRequest::whereIn('status', \App\Models\ProofRequest::RELEASABLE_STATUSES)->whereNull('released_at')->count()
                : 0,
        ];
    }
}
