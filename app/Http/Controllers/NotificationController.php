<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    public function index(): Response
    {
        Challenge::expireOverdue();

        return Inertia::render('Notifications/Index', [
            'notices' => auth()->user()->notifications()->limit(100)->get()->map(fn ($n) => [
                'id' => $n->id,
                ...$n->data,
                'read' => $n->read_at !== null,
                'created_at' => $n->created_at?->toISOString(),
            ]),
        ]);
    }

    public function open(string $id): RedirectResponse
    {
        $notice = auth()->user()->notifications()->findOrFail($id);
        $notice->markAsRead();

        return redirect($notice->data['url'] ?? route('notifications.index'));
    }

    public function readAll(): RedirectResponse
    {
        auth()->user()->unreadNotifications()->update(['read_at' => now()]);

        return back();
    }
}
