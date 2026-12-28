<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\Order;
use App\Support\PhotoStore;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class AccountController extends Controller
{
    public function profile(): Response
    {
        return Inertia::render('Account/Profile', [
            'profile' => auth()->user()->profile,
            'summary' => [
                'orders' => Order::where('buyer_id', auth()->id())->count(),
                'challenges' => array_sum(array_map(fn ($kind) => Challenge::used(auth()->id(), $kind), array_keys(Challenge::LIMITS))),
                'challengeLimit' => array_sum(Challenge::LIMITS),
            ],
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $request->validate([
            'display_name' => ['nullable', 'string', 'max:255'],
            'shop_handle' => ['nullable', 'string', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'province' => ['nullable', 'string', 'max:255'],
            'bio' => ['nullable', 'string'],
            'avatar' => ['nullable', 'image', 'max:2048'],
        ]);

        $attributes = $request->only(['display_name', 'shop_handle', 'phone', 'province', 'bio']);

        if ($request->hasFile('avatar')) {
            if (auth()->user()->profile?->avatar_path) {
                Storage::delete(auth()->user()->profile->avatar_path);
            }
            $attributes['avatar_path'] = PhotoStore::store($request->file('avatar'), 'avatars');
        }

        auth()->user()->profile()->updateOrCreate(
            ['user_id' => auth()->id()],
            $attributes,
        );

        return back()->with('success', 'บันทึกโปรไฟล์แล้ว');
    }
}
