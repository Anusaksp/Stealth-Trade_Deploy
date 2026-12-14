<?php

use Illuminate\Foundation\Inspiring;
use App\Models\User;
use App\Services\ChallengeService;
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

Artisan::command('user:admin {email} {--revoke}', function (string $email) {
    $user = User::where('email', $email)->first();
    if (! $user) {
        $this->error('ไม่พบผู้ใช้');

        return 1;
    }
    $user->forceFill(['is_admin' => ! $this->option('revoke')])->save();
    $this->info($user->email.' is_admin='.($user->is_admin ? 'true' : 'false'));
})->purpose('Grant or revoke proof-review admin');

Schedule::command('challenges:expire')->everyMinute()->withoutOverlapping();
Schedule::command('challenges:purge')->hourly()->withoutOverlapping();
