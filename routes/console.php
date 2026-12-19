<?php

use Illuminate\Foundation\Inspiring;
use App\Models\User;
use App\Services\ChallengeService;
use App\Services\StockVerifier;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// ชาเลนจ์เลยเวลา 5 ชม. → expired, นับพลาด, พลาดครบ 2 → ป้ายหลุด
Artisan::command('challenges:expire', function (ChallengeService $service) {
    $this->info('expired: '.$service->expireOverdue());
})->purpose('Expire overdue proof-stock challenges');

// ลบผลชาเลนจ์ + รูป (ไฟล์จริง) ที่เลย 24 ชม.
Artisan::command('challenges:purge', function (ChallengeService $service) {
    $this->info('purged: '.$service->purgeExpiredResults());
})->purpose('Delete challenge results older than 24 hours');

Artisan::command('user:role {email} {role}', function (string $email, string $role) {
    if (! in_array($role, User::ROLES, true)) {
        $this->error('role ต้องเป็น: '.implode(', ', User::ROLES));

        return 1;
    }
    $user = User::where('email', $email)->first();
    if (! $user) {
        $this->error('ไม่พบผู้ใช้');

        return 1;
    }
    $user->forceFill(['role' => $role])->save();
    $this->info($user->email.' role='.$user->role);
})->purpose('Set a back-office role: user | verifier | supervisor | admin');

// ปล่อยผล proof ที่ตัดสินแล้วให้ผู้ขายเห็น (ปล่อยเป็นรอบ → แจ้งผู้ขายว่า "ภายใน 1-2 วัน")
Artisan::command('proofs:release', function (StockVerifier $verifier) {
    $this->info('released: '.$verifier->releaseDue());
})->purpose('Release decided proof results to sellers');

Schedule::command('challenges:expire')->everyMinute()->withoutOverlapping();
Schedule::command('challenges:purge')->hourly()->withoutOverlapping();

foreach (config('proofstock.verifier.release_times') as $time) {
    Schedule::command('proofs:release')
        ->dailyAt($time)
        ->timezone(config('proofstock.verifier.release_timezone'))
        ->withoutOverlapping();
}

// ตัวนับ request (TPS) เก็บแค่ 2 วันล่าสุด
Artisan::command('metrics:prune', function () {
    $this->info('pruned: '.\Illuminate\Support\Facades\DB::table('request_metrics')
        ->where('minute', '<', now()->subDays(2))->delete());
})->purpose('Delete request counters older than 2 days');

Schedule::command('metrics:prune')->daily();
