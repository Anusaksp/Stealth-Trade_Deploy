<?php

namespace App\Http\Controllers;

use App\Models\Challenge;
use App\Models\Item;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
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
            'challengedItems' => $this->challengedItems(),
        ]);
    }

    /** ชาเลนจ์ที่ร้านได้รับ รวมเป็นสินค้าทีละชิ้น ชิ้นที่ยังมีคำขอรอตอบขึ้นก่อน */
    private function challengedItems(): Collection
    {
        $rows = Challenge::where('seller_id', auth()->id())
            ->selectRaw('item_id, count(*) as total, count(distinct buyer_id) as buyers, max(created_at) as latest')
            ->selectRaw('sum(case when status = ? then 1 else 0 end) as pending', [Challenge::PENDING])
            ->selectRaw('min(case when status = ? then due_at end) as due_at', [Challenge::PENDING])
            ->groupBy('item_id')->get();
        $items = Item::withTrashed()->with(['images', 'itemType', 'user.profile'])->findMany($rows->pluck('item_id'))->keyBy('id');

        return $rows->filter(fn ($r) => $items->has($r->item_id))
            ->sortBy([fn ($a, $b) => ($b->pending > 0) <=> ($a->pending > 0), fn ($a, $b) => $b->latest <=> $a->latest])
            ->map(fn ($r) => [
                ...$items[$r->item_id]->card(),
                'total' => (int) $r->total,
                'buyers' => (int) $r->buyers,
                'pending' => (int) $r->pending,
                'latest' => Carbon::parse($r->latest)->toISOString(),
                'due_at' => $r->due_at?->toISOString(),
            ])->values();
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
