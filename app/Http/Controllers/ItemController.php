<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreItemRequest;
use App\Http\Requests\UpdateItemRequest;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Order;
use App\Models\ProofRequest;
use App\Models\User;
use App\Notifications\AppNotice;
use App\Services\SellerStats;
use App\Support\PhotoStore;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ItemController extends Controller
{
    private const PAGE = 24;

    public function home(): Response
    {
        $available = fn () => Item::with(['images', 'itemType', 'user.profile'])
            ->where('status', Item::STATUS_AVAILABLE);

        $verified = $available()->where('proof_status', Item::PROOF_VERIFIED)
            ->orderByDesc('proof_verified_at')->limit(8)->get();
        $items = $verified->isNotEmpty() ? $verified : $available()->latest()->limit(8)->get();

        return Inertia::render('Homepage', [
            'items' => $items->map->card()->values(),
            'hasVerified' => $verified->isNotEmpty(),
            'categories' => ItemType::orderBy('sort_order')->get(['id', 'name', 'slug']),
        ]);
    }

    public function index(Request $request): Response
    {
        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'item_type_id' => ['nullable', 'integer'],
            'min_price' => ['nullable', 'numeric'],
            'max_price' => ['nullable', 'numeric'],
            'condition' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'in:recommended,latest,price_asc,price_desc'],
            'verified' => ['nullable', 'boolean'],
            'limit' => ['nullable', 'integer'],
        ]);
        $sort = $f['sort'] ?? 'recommended';
        $limit = min(480, max(self::PAGE, (int) ($f['limit'] ?? self::PAGE)));

        $query = Item::query()->where('status', Item::STATUS_AVAILABLE)
            ->when($f['search'] ?? null, function ($q, $s) {
                $like = '%'.mb_strtolower($s).'%';
                $q->where(fn ($q) => $q->whereRaw('lower(name) like ?', [$like])
                    ->orWhereRaw('lower(description) like ?', [$like]));
            })
            ->when($f['item_type_id'] ?? null, fn ($q, $v) => $q->where('item_type_id', $v))
            ->when(isset($f['min_price']), fn ($q) => $q->where('price', '>=', $f['min_price']))
            ->when(isset($f['max_price']), fn ($q) => $q->where('price', '<=', $f['max_price']))
            ->when($f['condition'] ?? null, fn ($q, $v) => $q->where('condition', $v))
            ->when($request->boolean('verified'), fn ($q) => $q->where('proof_status', Item::PROOF_VERIFIED));

        $total = (clone $query)->count();

        match ($sort) {
            'price_asc' => $query->orderBy('price'),
            'price_desc' => $query->orderByDesc('price'),
            'latest' => $query->latest(),
            // แนะนำ = พิสูจน์แล้วขึ้นก่อน เรียงตามความมั่นใจ
            default => $query->orderByRaw('case when proof_status = ? then 0 else 1 end', [Item::PROOF_VERIFIED])
                ->orderByRaw('coalesce(proof_score, 0) desc')->latest(),
        };

        return Inertia::render('Items/Index', [
            'items' => $query->with(['images', 'itemType', 'user.profile'])->orderByDesc('id')
                ->limit($limit)->get()->map->card()->values(),
            'total' => $total,
            'limit' => $limit,
            'pageSize' => self::PAGE,
            'itemTypes' => ItemType::orderBy('sort_order')->get(['id', 'name']),
            'conditions' => Item::CONDITIONS,
            'filters' => [
                'search' => $f['search'] ?? '',
                'item_type_id' => $f['item_type_id'] ?? '',
                'min_price' => $f['min_price'] ?? '',
                'max_price' => $f['max_price'] ?? '',
                'condition' => $f['condition'] ?? '',
                'sort' => $sort,
                'verified' => $request->boolean('verified'),
            ],
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Items/Create', $this->formOptions());
    }

    public function store(StoreItemRequest $request): RedirectResponse
    {
        $item = DB::transaction(function () use ($request) {
            $item = Item::create([
                ...$request->itemAttributes(),
                'user_id' => $request->user()->id,
                'status' => Item::STATUS_AVAILABLE,
            ]);
            $this->addImages($item, $request);

            return $item;
        });

        // ขั้นตอนที่ 2: พิสูจน์สินค้า
        return redirect()->route('proofs.show', $item)->with('success', 'ลงขายสินค้าแล้ว ถ่ายรูปพิสูจน์ต่อเพื่อรับป้ายพิสูจน์แล้ว');
    }

    public function show(Item $item): Response
    {
        Challenge::expireOverdue();
        $item->load(['images', 'itemType', 'user.profile', 'pickupAddress', 'defects']);
        $me = auth()->user();
        $mine = $me?->id === $item->user_id;

        $related = Item::with(['images', 'itemType', 'user.profile'])
            ->where('user_id', $item->user_id)->whereKeyNot($item->id)
            ->where('status', Item::STATUS_AVAILABLE)
            ->latest()->limit(4)->get()->map->card()->values();

        return Inertia::render('Items/Show', [
            'item' => $this->detail($item),
            'seller' => [
                'id' => $item->user_id,
                'name' => $item->user?->shopName(),
                'avatar' => $item->user?->profile?->avatar_path,
                'on_time' => SellerStats::onTimeRate($item->user_id),
            ],
            'canManage' => $mine,
            'related' => $related,
            'challenge' => [
                'quota' => Challenge::quota($me?->id),
                'presets' => Challenge::PRESETS,
                'mine' => $me && ! $mine
                    ? Challenge::where('item_id', $item->id)->where('buyer_id', $me->id)->latest()->limit(5)->get()->map->serialize()
                    : [],
            ],
        ]);
    }

    public function edit(Item $item): Response
    {
        abort_unless($item->user_id === auth()->id(), 403);
        $item->load(['images', 'defects', 'itemType', 'pickupAddress', 'user.profile']);

        return Inertia::render('Items/Edit', ['item' => $this->detail($item), ...$this->formOptions()]);
    }

    public function update(UpdateItemRequest $request, Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $reset = DB::transaction(function () use ($request, $item) {
            $item->fill($request->itemAttributes());
            // ป้ายพิสูจน์ผูกกับของชิ้นเดิม แก้สาระสำคัญเมื่อไรต้องพิสูจน์ใหม่
            $changed = $item->isDirty(['name', 'item_type_id', 'condition']);
            $item->save();

            // รูปเดิมที่ไม่ได้ส่งกลับมา = ผู้ขายกดลบ
            foreach ($item->images()->whereNotIn('id', $request->validated('keep') ?? [])->get() as $gone) {
                Storage::delete($gone->path);
                $gone->delete();
                $changed = true;
            }
            $changed = $this->addImages($item, $request) || $changed;

            if ($changed && $item->proof_status !== Item::PROOF_NONE) {
                $item->proofRequests()->where('status', ProofRequest::PENDING)->update(['status' => ProofRequest::DRAFT]);
                $item->setProof(Item::PROOF_NONE);

                return true;
            }

            return false;
        });

        return redirect()->route('items.show', $item)->with('success', $reset
            ? 'บันทึกแล้ว ข้อมูลสำคัญเปลี่ยน กรุณาพิสูจน์สินค้าใหม่'
            : 'อัปเดตสินค้าแล้ว');
    }

    public function destroy(Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->proofRequests()->where('status', ProofRequest::PENDING)->update(['status' => ProofRequest::DRAFT]);
        Challenge::where('item_id', $item->id)->where('status', Challenge::PENDING)->update(['status' => Challenge::CANCELLED]);
        $item->delete(); // soft delete

        return redirect()->route('account.items')->with('success', 'ลบสินค้าแล้ว');
    }

    public function updateStatus(Request $request, Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);
        $request->validate(['status' => ['required', 'in:available,reserved,sold']]);

        if ($request->status !== Item::STATUS_SOLD && Order::where('item_id', $item->id)->exists()) {
            return back()->with('error', 'สินค้านี้มีคำสั่งซื้อแล้ว เปิดขายใหม่ไม่ได้');
        }

        $item->update(['status' => $request->status]);
        if ($request->status === Item::STATUS_SOLD) {
            Challenge::where('item_id', $item->id)->where('status', Challenge::PENDING)->update(['status' => Challenge::CANCELLED]);
        }

        return back()->with('success', 'อัปเดตสถานะสินค้าแล้ว');
    }

    public function report(Request $request, Item $item): RedirectResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'max:300']]);

        User::where('is_admin', true)->get()->each->notify(new AppNotice(
            'alert', 'flag', "รายงานปัญหา: {$item->name}", $data['reason'], route('items.show', $item, false),
        ));

        return back()->with('success', 'ส่งรายงานให้ทีมงานแล้ว ขอบคุณที่ช่วยแจ้ง');
    }

    public function myItems(): Response
    {
        Challenge::expireOverdue();
        $id = auth()->id();

        $items = Item::where('user_id', $id)
            ->with(['images', 'itemType', 'user.profile'])
            ->latest()->get();
        $challenged = Challenge::where('seller_id', $id)->selectRaw('item_id, count(*) as total')->groupBy('item_id')->pluck('total', 'item_id');

        return Inertia::render('Account/Items', [
            'items' => $items->map(fn (Item $i) => [...$i->card(), 'challenges' => (int) ($challenged[$i->id] ?? 0)])->values(),
            'stats' => SellerStats::overview($id),
            'sellingOrders' => Order::where('seller_id', $id)->with(['seller.profile'])
                ->latest()->get()->map->serialize(),
        ]);
    }

    private function formOptions(): array
    {
        return [
            'itemTypes' => ItemType::orderBy('sort_order')->get(['id', 'name']),
            'conditions' => Item::CONDITIONS,
        ];
    }

    /** เพิ่มรูปใหม่ต่อท้ายรูปเดิม รูปแรกเป็นรูปหลัก @return bool มีรูปใหม่หรือไม่ */
    private function addImages(Item $item, Request $request): bool
    {
        $files = $request->file('images', []);
        $next = (int) $item->images()->max('sort_order') + 1;
        foreach (array_values($files) as $i => $file) {
            $item->images()->create(['path' => PhotoStore::store($file, 'items'), 'sort_order' => $next + $i]);
        }

        return $files !== [];
    }

    private function detail(Item $item): array
    {
        return [
            ...$item->card(),
            'description' => $item->description,
            'item_type_id' => $item->item_type_id,
            'condition' => $item->condition,
            'warranty' => $item->warranty,
            'accessories' => $item->accessories ?? [],
            // เปิดเผยเพียงจังหวัด ไม่ส่งที่อยู่เต็มออกไปหน้าสาธารณะ
            'ship_from_province' => $item->ship_from_province ?: $item->pickupAddress?->province,
            'proof_verified_at' => $item->proof_verified_at?->toISOString(),
            'images' => $item->images->map->only(['id', 'path', 'angle'])->values(),
            'defects' => $item->defects->map->only(['id', 'description', 'position', 'image_path'])->values(),
        ];
    }
}
