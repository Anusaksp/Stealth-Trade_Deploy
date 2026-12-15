<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreItemRequest;
use App\Http\Requests\UpdateItemRequest;
use App\Models\Item;
use App\Models\ItemProof;
use App\Models\ItemType;
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ItemController extends Controller
{
    public function index(Request $request): Response
    {
        $query = Item::query()
            ->with(['images', 'itemType', 'user.profile', 'pickupAddress', 'proof'])
            ->where('status', Item::STATUS_AVAILABLE);

        $search = $request->query('search');
        $itemTypeId = $request->query('item_type_id');
        $minPrice = $request->query('min_price');
        $maxPrice = $request->query('max_price');
        $sort = $request->query('sort', 'recommended');
        $verified = $request->query('verified');
        $minConfidence = $request->query('min_confidence');

        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        if ($itemTypeId !== null && $itemTypeId !== '') {
            $query->where('item_type_id', (int) $itemTypeId);
        }

        if ($minPrice !== null && $minPrice !== '') {
            $query->where('price', '>=', (float) $minPrice);
        }

        if ($maxPrice !== null && $maxPrice !== '') {
            $query->where('price', '<=', (float) $maxPrice);
        }

        if ($verified !== null && $verified !== '' && $verified !== '0') {
            $query->whereHas('proof', fn ($p) => $p->where('status', ItemProof::STATUS_VERIFIED));
        }

        if ($minConfidence !== null && $minConfidence !== '') {
            $query->whereHas('proof', fn ($p) => $p->where('confidence_score', '>=', (int) $minConfidence));
        }

        if ($sort === 'price_asc') {
            $query->orderBy('price', 'asc');
        } elseif ($sort === 'price_desc') {
            $query->orderBy('price', 'desc');
        } elseif ($sort === 'confidence_desc') {
            $query->withAggregate('proof', 'confidence_score')
                ->orderByRaw('COALESCE(proof_confidence_score, 0) DESC');
        } else {
            $query->latest();
        }

        $items = $query
            ->paginate(48)
            ->withQueryString()
            ->through(fn (Item $item) => $this->serialize($item));

        return Inertia::render('Items/Index', [
            'items' => $items,
            'itemTypes' => ItemType::orderBy('name')->get(),
            'myItemCount' => auth()->check() ? Item::where('user_id', auth()->id())->count() : 0,
            'filters' => [
                'search' => $search,
                'item_type_id' => $itemTypeId,
                'min_price' => $minPrice,
                'max_price' => $maxPrice,
                'sort' => $sort,
                'verified' => $verified,
                'min_confidence' => $minConfidence,
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Items/Create', [
            'itemTypes' => ItemType::orderBy('name')->get(),
            'addresses' => auth()->user()->addresses()->latest()->get(),
        ]);
    }

    public function store(StoreItemRequest $request): RedirectResponse
    {
        $item = Item::create([
            'user_id' => $request->user()->id,
            'item_type_id' => $request->item_type_id,
            'pickup_address_id' => $request->pickup_address_id,
            'name' => $request->name,
            'price' => $request->price,
            'description' => $request->description,
            'status' => Item::STATUS_AVAILABLE,
        ]);

        foreach ($request->file('images', []) as $i => $file) {
            $item->images()->create([
                'path' => $file->store('items'),
                'sort_order' => $i,
            ]);
        }

        return redirect()->route('items.show', $item)->with('success', 'ลงขายสินค้าสำเร็จแล้ว');
    }

    public function show(Item $item): Response
    {
        $item->load(['images', 'itemType', 'user.profile', 'pickupAddress', 'proof']);

        $related = Item::query()
            ->with(['images', 'itemType'])
            ->where('user_id', $item->user_id)
            ->where('id', '!=', $item->id)
            ->where('status', Item::STATUS_AVAILABLE)
            ->latest()
            ->limit(4)
            ->get()
            ->map(fn (Item $i) => $this->serialize($i));

        return Inertia::render('Items/Show', [
            'item' => $this->serialize($item, true),
            'canManage' => auth()->check() && auth()->id() === $item->user_id,
            'related' => $related,
        ]);
    }

    public function edit(Item $item): Response
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->load(['images']);

        return Inertia::render('Items/Edit', [
            'item' => $this->serialize($item, true),
            'itemTypes' => ItemType::orderBy('name')->get(),
            'addresses' => auth()->user()->addresses()->latest()->get(),
        ]);
    }

    public function update(UpdateItemRequest $request, Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->update([
            'item_type_id' => $request->item_type_id,
            'pickup_address_id' => $request->pickup_address_id,
            'name' => $request->name,
            'price' => $request->price,
            'description' => $request->description,
        ]);

        // ถ้ามีรูปใหม่ให้แทนที่รูปเดิมทั้งหมด
        if ($request->hasFile('images')) {
            foreach ($item->images as $img) {
                Storage::delete($img->path);
                $img->delete();
            }
            foreach ($request->file('images') as $i => $file) {
                $item->images()->create([
                    'path' => $file->store('items'),
                    'sort_order' => $i,
                ]);
            }
        }

        return redirect()->route('items.show', $item)->with('success', 'อัปเดตสินค้าแล้ว');
    }

    public function destroy(Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->delete(); // soft delete

        return redirect()->route('account.items')->with('success', 'ลบสินค้าแล้ว');
    }

    public function updateStatus(Request $request, Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $request->validate([
            'status' => ['required', 'in:available,reserved,sold'],
        ]);

        $item->update(['status' => $request->status]);

        return back()->with('success', 'อัปเดตสถานะสินค้าแล้ว');
    }

    public function myItems(): Response
    {
        $base = Item::where('user_id', auth()->id());

        $items = (clone $base)
            ->with(['images', 'itemType', 'user.profile', 'pickupAddress', 'proof'])
            ->latest()
            ->paginate(12)
            ->through(fn (Item $item) => $this->serialize($item));

        $sellingOrders = Order::where('seller_id', auth()->id())
            ->with(['buyer.profile', 'item'])
            ->latest()
            ->get()
            ->map(fn (Order $o) => $o->serialize());

        return Inertia::render('Account/Items', [
            'items' => $items,
            'myItemCount' => (clone $base)->count(),
            'sellingOrders' => $sellingOrders,
            'counts' => [
                'all' => (clone $base)->count(),
                'available' => (clone $base)->where('status', Item::STATUS_AVAILABLE)->count(),
                'sold' => (clone $base)->where('status', Item::STATUS_SOLD)->count(),
            ],
            'unproofedCount' => (clone $base)->where(function ($q) {
                $q->whereDoesntHave('proof')
                    ->orWhereHas('proof', fn ($p) => $p->whereNotIn('status', [ItemProof::STATUS_PENDING, ItemProof::STATUS_VERIFIED]));
            })->count(),
        ]);
    }

    private function serialize(Item $item, bool $full = false): array
    {
        $data = [
            'id' => $item->id,
            'name' => $item->name,
            'price' => $item->price,
            'status' => $item->status,
            'seller_id' => $item->user_id,
            'created_at' => $item->created_at?->toISOString(),
            'item_type' => $item->itemType?->name,
            'location' => $item->pickupAddress
                ? trim(implode(' ', array_filter([$item->pickupAddress->province, $item->pickupAddress->postal_code])))
                : null,
            'images' => $item->images->map(fn ($img) => [
                'id' => $img->id,
                'path' => $img->path,
            ])->values(),
            'verification' => $item->relationLoaded('proof') && $item->proof
                ? ['status' => $item->proof->status, 'confidence' => $item->proof->confidence_score]
                : null,
        ];

        if ($full) {
            $data['description'] = $item->description;
            $data['item_type_id'] = $item->item_type_id;
            $data['pickup_address_id'] = $item->pickup_address_id;
            $data['seller_name'] = $item->user?->profile?->display_name ?: $item->user?->name;
            $data['pickup_address'] = $item->pickupAddress ? [
                'id' => $item->pickupAddress->id,
                'label' => $item->pickupAddress->label,
                'address_line' => $item->pickupAddress->address_line,
                'province' => $item->pickupAddress->province,
                'postal_code' => $item->pickupAddress->postal_code,
            ] : null;
            $data['verification'] = $item->relationLoaded('proof') && $item->proof
                ? $this->serializeVerification($item->proof)
                : null;
        } else {
            $data['seller_name'] = $item->user?->profile?->display_name ?: $item->user?->name;
        }

        return $data;
    }

    private function serializeVerification(ItemProof $proof): array
    {
        return [
            'status' => $proof->status,
            'confidence' => $proof->confidence_score,
            'verification_code' => $proof->verification_code,
            'condition' => $proof->condition,
            'defects' => $proof->defects,
            'photos' => $proof->photos ?? [],
            'reviewed_at' => $proof->reviewed_at?->toISOString(),
        ];
    }
}
