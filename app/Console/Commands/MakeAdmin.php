<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class MakeAdmin extends Command
{
    protected $signature = 'user:make-admin {email} {--revoke : ถอนสิทธิ์แอดมิน}';

    protected $description = 'ให้หรือถอนสิทธิ์แอดมินที่ตรวจคำขอพิสูจน์สินค้า';

    public function handle(): int
    {
        $user = User::where('email', $this->argument('email'))->first();
        if (! $user) {
            $this->error('ไม่พบผู้ใช้อีเมลนี้');

            return self::FAILURE;
        }
        $user->forceFill(['is_admin' => ! $this->option('revoke')])->save();
        $this->info($user->email.($user->is_admin ? ' เป็นแอดมินแล้ว' : ' ถูกถอนสิทธิ์แล้ว'));

        return self::SUCCESS;
    }
}
