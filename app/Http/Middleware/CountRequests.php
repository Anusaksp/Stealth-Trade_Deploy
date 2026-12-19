<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * นับ request ต่อนาที ไว้คิด TPS ใน Dashboard หลังบ้าน
 * นับหลังส่ง response แล้ว (terminate) จึงไม่ทำให้หน้าช้า · ถ้าเขียนไม่ได้ก็ข้ามไป
 */
class CountRequests
{
    public function handle(Request $request, Closure $next): Response
    {
        return $next($request);
    }

    public function terminate(Request $request, Response $response): void
    {
        $minute = now()->startOfMinute()->toDateTimeString();

        try {
            $updated = DB::table('request_metrics')->where('minute', $minute)->increment('hits');
            if ($updated === 0) {
                DB::table('request_metrics')->insertOrIgnore(['minute' => $minute, 'hits' => 0]);
                DB::table('request_metrics')->where('minute', $minute)->increment('hits');
            }
        } catch (\Throwable) {
            // ตารางยังไม่ migrate / DB ไม่ว่าง → ไม่ให้กระทบผู้ใช้
        }
    }
}
