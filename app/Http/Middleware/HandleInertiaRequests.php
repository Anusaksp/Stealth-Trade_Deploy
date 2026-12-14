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
            // เมนูแอดมินใน header — null สำหรับผู้ใช้ทั่วไป (ไม่บอกว่ามีระบบแอดมิน)
            'admin' => fn () => $request->user()?->isAdmin()
                ? [
                    'queue' => \App\Models\ProofRequest::where('status', \App\Models\ProofRequest::STATUS_SUBMITTED)->count()
                        + \App\Models\Challenge::where('status', \App\Models\Challenge::STATUS_FAILED)
                            ->whereHas('item', fn ($q) => $q->whereNotNull('proof_suspended_at'))->count(),
                ]
                : null,
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
        ];
    }
}
