<?php

namespace App\Http\Controllers;

use App\Models\Item;
use App\Models\User;
use App\Services\SellerStats;
use Inertia\Inertia;
use Inertia\Response;

class SellerController extends Controller
{
    public function show(User $user): Response
    {
        $user->load(['profile']);

        $items = Item::query()
            ->with(['images', 'itemType', 'user.profile'])
            ->where('user_id', $user->id)
            ->where('status', Item::STATUS_AVAILABLE)
            ->latest()
            ->paginate(12)
            ->through(fn (Item $item) => $item->card());

        $itemCount = Item::query()
            ->where('user_id', $user->id)
            ->where('status', Item::STATUS_AVAILABLE)
            ->count();

        return Inertia::render('Sellers/Show', [
            'seller' => [
                'id' => $user->id,
                'name' => $user->shopName(),
                'on_time' => SellerStats::onTimeRate($user->id),
                'verified_count' => Item::where('user_id', $user->id)->where('status', Item::STATUS_AVAILABLE)->where('proof_status', Item::PROOF_VERIFIED)->count(),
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
