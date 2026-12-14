<?php

namespace App\Http\Controllers;

use App\Models\Item;
use App\Models\User;
use App\Support\Anon;
use Inertia\Inertia;
use Inertia\Response;

class SellerController extends Controller
{
    public function show(User $user): Response
    {
        $user->load(['profile']);

        $items = Item::query()
            ->with(['images', 'itemType'])
            ->where('user_id', $user->id)
            ->where('status', Item::STATUS_AVAILABLE)
            ->latest()
            ->paginate(12)
            ->through(fn (Item $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'price' => $item->price,
                'item_type' => $item->itemType?->name,
                'cover_image' => $item->images->first()?->path,
            ]);

        $itemCount = Item::query()
            ->where('user_id', $user->id)
            ->where('status', Item::STATUS_AVAILABLE)
            ->count();

        return Inertia::render('Sellers/Show', [
            'seller' => [
                'id' => $user->id,
                // นามแฝงเท่านั้น — ไม่ส่งชื่อจริง/เบอร์ ไปให้ผู้ซื้อ
                'name' => Anon::shopName($user),
                'avatar' => $user->profile?->avatar_path,
                'bio' => $user->profile?->bio,
                'province' => $user->profile?->province,
                'member_since' => $user->created_at?->toISOString(),
                'item_count' => $itemCount,
            ],
            'items' => $items,
        ]);
    }
}
