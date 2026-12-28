<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\Order;
use App\Models\WalletTransaction;
use App\Notifications\AppNotice;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    public function checkout(Item $item): Response|RedirectResponse
    {
        $user = auth()->user();
        if ($item->user_id === $user->id || $item->status !== Item::STATUS_AVAILABLE) {
            return redirect()->route('items.show', $item);
        }
        session(['checkout_item' => $item->id]);

        return Inertia::render('Orders/Checkout', [
            'item' => $item->load(['images', 'itemType', 'user.profile'])->card(),
            'addresses' => $user->addresses()->orderByDesc('is_default')->latest()->get(),
            'balance' => $user->profile?->balance ?? 0,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'item_id' => ['required', 'integer', 'exists:items,id'],
            'address_id' => ['required', 'integer', 'exists:addresses,id'],
            'accept' => ['accepted'],
        ]);
        $me = $request->user();

        $address = Address::findOrFail($data['address_id']);
        abort_unless($address->user_id === $me->id, 403);
        $me->profile()->firstOrCreate(['user_id' => $me->id]);

        $order = DB::transaction(function () use ($data, $me, $address) {
            // ล็อกสินค้าก่อนเสมอ คนที่กดพร้อมกันจะเห็นสถานะขายแล้ว
            $item = Item::whereKey($data['item_id'])->lockForUpdate()->firstOrFail();
            abort_if($item->user_id === $me->id, 403, 'ไม่สามารถซื้อสินค้าของตัวเองได้');
            if ($item->status !== Item::STATUS_AVAILABLE) {
                throw ValidationException::withMessages(['item_id' => 'สินค้านี้ถูกซื้อไปแล้ว']);
            }

            $profile = $me->profile()->lockForUpdate()->first();
            if ((float) $profile->balance < (float) $item->price) {
                throw ValidationException::withMessages(['balance' => 'พอยท์ไม่เพียงพอ กรุณาเติมพอยท์ก่อน']);
            }

            $order = Order::create([
                'order_number' => $this->generateOrderNumber(),
                'buyer_id' => $me->id,
                'seller_id' => $item->user_id,
                'item_id' => $item->id,
                'item_name' => $item->name,
                'item_price' => $item->price,
                'item_image' => $item->images()->first()?->path,
                'points_used' => (int) ceil((float) $item->price),
                'total' => $item->price,
                'status' => Order::STATUS_PENDING,
                'shipping_address_id' => $address->id,
            ]);
            // หักจากผู้ซื้อทันที แต่พักไว้ จนกว่าผู้ซื้อยืนยันรับของ
            $profile->decrement('balance', $item->price);
            $item->update(['status' => Item::STATUS_SOLD]);
            Challenge::where('item_id', $item->id)->where('status', Challenge::PENDING)->update(['status' => Challenge::CANCELLED]);

            return $order;
        });

        session()->forget('checkout_item');
        $order->seller->notify(new AppNotice('alert', 'package', "มีคำสั่งซื้อใหม่: {$order->item_name}",
            'ผู้ซื้อชำระเงินแล้ว กรุณาเตรียมจัดส่งสินค้า', route('account.items', ['tab' => 'orders'], false)));

        return redirect()->route('orders.success', $order);
    }

    public function success(Order $order): Response
    {
        abort_unless($order->buyer_id === auth()->id(), 403);

        $order->load(['seller.profile', 'shippingAddress']);

        return Inertia::render('Orders/Success', [
            'order' => $order->serialize(),
            'shipping_address' => $order->shippingAddress?->province,
        ]);
    }

    public function myOrders(): Response
    {
        $base = Order::where('buyer_id', auth()->id());

        $orders = (clone $base)
            ->with(['seller.profile', 'item'])
            ->latest()
            ->paginate(12)
            ->through(fn (Order $o) => $o->serialize());

        return Inertia::render('Orders/Index', [
            'orders' => $orders,
            'counts' => [
                'all' => (clone $base)->count(),
                'pending_shipment' => (clone $base)->where('status', Order::STATUS_PENDING)->count(),
                'shipping' => (clone $base)->where('status', Order::STATUS_SHIPPING)->count(),
                'completed' => (clone $base)->where('status', Order::STATUS_COMPLETED)->count(),
            ],
        ]);
    }

    /** ผู้ขายแจ้งส่งของ */
    public function advance(Order $order): RedirectResponse
    {
        abort_unless($order->seller_id === auth()->id(), 403);

        $changed = Order::whereKey($order->id)->where('status', Order::STATUS_PENDING)
            ->update(['status' => Order::STATUS_SHIPPING]);
        if ($changed) {
            $order->buyer->notify(new AppNotice('alert', 'package', "จัดส่งแล้ว: {$order->item_name}",
                'ได้รับของแล้วอย่าลืมกดยืนยันรับสินค้า', route('account.orders', [], false)));
        }

        return back()->with('success', 'แจ้งจัดส่งแล้ว');
    }

    /** ผู้ซื้อยืนยันรับของ -> ปล่อยเงินที่พักไว้ให้ผู้ขาย */
    public function receive(Order $order): RedirectResponse
    {
        abort_unless($order->buyer_id === auth()->id(), 403);

        // คำสั่งซื้อเก่าอาจหักพอยท์ไม่เต็มราคา จึงโอนไม่เกินที่หักจริง
        $amount = min((float) $order->total, (float) $order->points_used);

        $paid = DB::transaction(function () use ($order, $amount) {
            $changed = Order::whereKey($order->id)->where('status', Order::STATUS_SHIPPING)
                ->update(['status' => Order::STATUS_COMPLETED, 'completed_at' => now()]);
            if (! $changed) {
                return false;
            }
            $order->seller->profile()->firstOrCreate(['user_id' => $order->seller_id])->increment('balance', $amount);
            if ($amount > 0) {
                WalletTransaction::create([
                    'user_id' => $order->seller_id,
                    'points' => (int) floor($amount),
                    'amount' => $amount,
                    'method' => 'รายได้จาก '.$order->order_number,
                ]);
            }

            return true;
        });

        if ($paid) {
            $order->seller->notify(new AppNotice('alert', 'wallet', "ได้รับเงินแล้ว: {$order->item_name}",
                'ผู้ซื้อยืนยันรับสินค้า ฿'.number_format($amount).' เข้า Wallet แล้ว', route('wallet.index', [], false)));
        }

        return back()->with('success', 'ยืนยันรับสินค้าแล้ว');
    }

    private function generateOrderNumber(): string
    {
        do {
            $number = 'ST-'.now()->format('ymd').'-'.str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        } while (Order::where('order_number', $number)->exists());

        return $number;
    }
}
