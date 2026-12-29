<?php

namespace App\Services;

use App\Models\Challenge;
use App\Models\Order;

/** ประวัติผู้ซื้อแบบตัวเลขรวม ผู้ขายใช้ดูว่าใครขอดูแล้วซื้อจริง โดยไม่เปิดเผยตัวตนหรือสินค้าที่เคยซื้อ */
class BuyerStats
{
    /** ขออย่างน้อยเท่านี้ และซื้อไม่เกิน 1 ใน 5 ของที่ขอ = ขอบ่อยแต่ซื้อน้อย */
    private const OFTEN = 5;

    /** @param array<int> $buyerIds @return array<int,array{challenges:int,orders:int,shop_orders:int,browser:bool}> */
    public static function for(array $buyerIds, int $sellerId): array
    {
        $ids = array_values(array_unique($buyerIds));
        $count = fn ($query) => $query->whereIn('buyer_id', $ids)->selectRaw('buyer_id, count(*) as total')
            ->groupBy('buyer_id')->pluck('total', 'buyer_id');

        // สินค้าถูกขายหรือลบก่อนตอบ ไม่ใช่ความผิดผู้ซื้อ จึงไม่นับ
        $challenges = $count(Challenge::query()->where('status', '!=', Challenge::CANCELLED));
        $orders = $count(Order::query());
        $shop = $count(Order::query()->where('seller_id', $sellerId));

        $out = [];
        foreach ($ids as $id) {
            $asked = (int) ($challenges[$id] ?? 0);
            $bought = (int) ($orders[$id] ?? 0);
            $out[$id] = [
                'challenges' => $asked,
                'orders' => $bought,
                'shop_orders' => (int) ($shop[$id] ?? 0),
                'browser' => $asked >= self::OFTEN && $bought * 5 <= $asked,
            ];
        }

        return $out;
    }
}
