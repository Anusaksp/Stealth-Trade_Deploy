<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/** สร้างบัญชีแอดมิน รันซ้ำได้ และใช้เปลี่ยนรหัสผ่านตาม ADMIN_PASSWORD ได้ด้วย */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $password = config('admin.password');
        if (! $password) {
            $this->command?->warn('ยังไม่ได้ตั้ง ADMIN_PASSWORD จึงไม่ได้สร้างบัญชีแอดมิน');

            return;
        }

        // "admin" ไม่ใช่อีเมล หน้าสมัครสมาชิกจึงไม่มีทางถูกคนอื่นจองชื่อนี้ไปก่อน
        $user = User::firstOrNew(['email' => config('admin.username')]);
        $user->name = $user->name ?: 'แอดมิน';
        if (! $user->exists || ! Hash::check($password, $user->password)) {
            $user->password = $password;
        }
        $user->forceFill(['is_admin' => true])->save();
    }
}
