<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Inertia\Inertia;
use Inertia\Response;

/** คนกลางจัดส่ง: ที่เดียวในระบบที่เห็นที่อยู่ผู้ซื้อ เพราะผู้ขายจะไม่เห็น */
class ShippingController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Orders', [
            'orders' => Order::with(['shippingAddress', 'seller.profile'])
                ->whereIn('status', [Order::STATUS_PENDING, Order::STATUS_SHIPPING])
                ->oldest()->limit(200)->get()
                ->map(fn (Order $o) => [
                    ...$o->serialize(),
                    'address' => $o->shippingAddress?->only(['recipient_name', 'phone', 'address_line', 'province', 'postal_code']),
                ]),
        ]);
    }
}
