<?php

namespace App\Support;

use App\Models\User;

/**
 * นามแฝง/รหัสนิรนาม — หลัก ZKP: เปิดเผยแค่ข้อสรุป ไม่เปิดเผยตัวตน
 * ห้ามใช้ users.name (ชื่อจริง) แสดงต่ออีกฝ่ายเด็ดขาด
 */
class Anon
{
    /** รหัสผู้ขายที่แอดมินเห็น เช่น #S-7F3A (hash ของ user id + app key ตัด 4 ตัว) */
    public static function sellerCode(User|int $user): string
    {
        return '#S-'.self::hash('seller', $user);
    }

    /** รหัสผู้ซื้อ (ใช้ให้ผู้ขายแยกออเดอร์/แชทได้ โดยไม่รู้ว่าเป็นใคร) */
    public static function buyerCode(User|int $user): string
    {
        return '#B-'.self::hash('buyer', $user);
    }

    /** ชื่อร้าน/นามแฝงที่ผู้ซื้อเห็น */
    public static function shopName(?User $user): string
    {
        if (! $user) {
            return 'ผู้ขายนิรนาม';
        }

        $profile = $user->relationLoaded('profile') ? $user->profile : $user->profile()->first();

        return $profile?->shop_handle
            ?: ($profile?->display_name ?: 'ผู้ขาย '.self::sellerCode($user));
    }

    /** ชื่อผู้ซื้อที่ผู้ขายเห็น */
    public static function buyerName(?User $user): string
    {
        return $user ? 'ผู้ซื้อนิรนาม '.self::buyerCode($user) : 'ผู้ซื้อนิรนาม';
    }

    private static function hash(string $role, User|int $user): string
    {
        $id = $user instanceof User ? $user->getKey() : $user;

        return strtoupper(substr(hash_hmac('sha256', $role.':'.$id, (string) config('app.key')), 0, 4));
    }
}
