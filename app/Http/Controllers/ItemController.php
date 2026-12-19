<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreItemRequest;
use App\Http\Requests\UpdateItemRequest;
use App\Models\Challenge;
use App\Models\Item;
use App\Models\ItemType;
use App\Models\Order;
use App\Models\ProofRequest;
use App\Services\ChallengeService;
use App\Services\ImageProcessor;
use App\Support\Anon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
            ->with(['images', 'itemType', 'user.profile', 'pickupAddress'])
            // ร้านที่ถูกแบน/ระงับชั่วคราวไม่แสดงในตลาด
            ->listed();

        $search = $request->query('search');
        $itemTypeId = $request->query('item_type_id');
        $minPrice = $request->query('min_price');
        $maxPrice = $request->query('max_price');
        $sort = $request->query('sort', 'recommended');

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

        if ($sort === 'price_asc') {
            $query->orderBy('price', 'asc');
        } elseif ($sort === 'price_desc') {
            $query->orderBy('price', 'desc');
        } else {
            // แนะนำ: พิสูจน์แล้วขึ้นก่อน (ความมั่นใจมาก → น้อย) แล้วค่อยใหม่ล่าสุด
            $query->orderByProofConfidence()->latest()->orderByDesc('id');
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
            ],
        ]);
    }

    public function create(): Response|RedirectResponse
    {
        if ($blocked = $this->listingBlocked()) {
            return $blocked;
        }

        return Inertia::render('Items/Create', [
            'itemTypes' => ItemType::orderBy('name')->get(),
            'addresses' => auth()->user()->addresses()->latest()->get(),
        ]);
    }

    public function store(StoreItemRequest $request, ImageProcessor $images): RedirectResponse
    {
        if ($blocked = $this->listingBlocked()) {
            return $blocked;
        }

        $noDefects = $request->boolean('no_defects');

        // re-encode ก่อนเปิด transaction — ถ้ารูปเสีย ไม่ต้องสร้างสินค้าครึ่ง ๆ กลาง ๆ
        $angles = Item::LISTING_BASE_ANGLES;
        $encoded = [];
        foreach ($angles as $angle) {
            $encoded[$angle] = $this->sanitizeOrFail($images, $request->file("photos.$angle"), "photos.$angle");
        }
        $defects = [];
        if (! $noDefects) {
            foreach (array_values((array) $request->input('defects', [])) as $i => $d) {
                $defects[] = [
                    'description' => $d['description'],
                    'position' => $d['position'] ?? null,
                    'photo' => $this->sanitizeOrFail($images, $request->file("defects.$i.photo"), "defects.$i.photo"),
                ];
            }
        }
        $extras = [];
        foreach ((array) $request->file('extra_photos', []) as $i => $file) {
            $extras[] = $this->sanitizeOrFail($images, $file, "extra_photos.$i");
        }

        $item = DB::transaction(function () use ($request, $noDefects, $angles, $encoded, $defects, $extras) {
            $item = Item::create([
                'user_id' => $request->user()->id,
                'item_type_id' => $request->item_type_id,
                'pickup_address_id' => $request->pickup_address_id,
                'name' => $request->name,
                'price' => $request->price,
                'description' => $request->description,
                'status' => Item::STATUS_AVAILABLE,
                'proof_status' => Item::PROOF_UNPROVEN,
                'no_defects' => $noDefects,
            ]);

            $order = 0;
            $addImage = function (string $bytes, ?string $angle) use ($item, &$order) {
                $path = 'items/'.Str::random(40).'.jpg';
                Storage::put($path, $bytes);
                $item->images()->create(['path' => $path, 'angle' => $angle, 'sort_order' => $order++]);
            };

            foreach ($angles as $angle) {
                $addImage($encoded[$angle], $angle);
            }

            // ตำหนิ 1 รายการ = 1 รูป ต่อจากรูปตามมุม
            foreach ($defects as $i => $d) {
                $item->defects()->create(['description' => $d['description'], 'position' => $d['position']]);
                $addImage($d['photo'], Item::defectPhotoAngle($i));
            }

            // รูปเพิ่มเติม ต่อท้ายสุด (angle = null)
            foreach ($extras as $bytes) {
                $addImage($bytes, null);
            }

            return $item;
        });

        return redirect()->route('items.proof.intro', $item)->with('listed', $item->name);
    }

    /** strike 2 (ห้ามลงขาย 7 วัน), ร้านถูกระงับชั่วคราว หรือถูกแบน → ลงขายใหม่ไม่ได้ */
    private function listingBlocked(): ?RedirectResponse
    {
        $user = auth()->user();

        return $user->canListItems()
            ? null
            : redirect()->route('account.items')->with('error', $user->standingNotice());
    }

    private function sanitizeOrFail(ImageProcessor $images, ?UploadedFile $file, string $field): string
    {
        try {
            return $images->sanitize($file);
        } catch (\Throwable) {
            throw \Illuminate\Validation\ValidationException::withMessages([$field => 'อ่านไฟล์รูปนี้ไม่ได้ ลองเลือกรูปอื่น']);
        }
    }

    public function show(Item $item, ChallengeService $challenges): Response
    {
        $item->load(['images', 'itemType', 'user.profile', 'pickupAddress', 'defects']);
        $viewer = auth()->user();
        $isOwner = $viewer && $viewer->id === $item->user_id;

        // สินค้าที่ถูกซ่อนจาก Flag หรือร้านถูกแบน/ระงับ → ผู้ซื้อเปิดไม่ได้ (เจ้าของและทีมหลังบ้านยังเห็น)
        if (! $isOwner && ! $viewer?->isStaff()
            && ($item->status === Item::STATUS_HIDDEN || ! $item->user?->shopIsOpen())) {
            abort(404);
        }

        $related = Item::query()
            ->with(['images', 'itemType', 'user.profile', 'pickupAddress'])
            ->where('user_id', $item->user_id)
            ->where('id', '!=', $item->id)
            ->listed()
            ->latest()
            ->limit(4)
            ->get()
            ->map(fn (Item $i) => $this->serialize($i));

        // ชาเลนจ์ของ "ผู้ชมคนนี้" เท่านั้น — ห้ามส่งผลชาเลนจ์ของคนอื่น
        $mine = null;
        if ($viewer && ! $isOwner) {
            $mine = Challenge::where('item_id', $item->id)
                ->where('buyer_id', $viewer->id)
                ->where(fn ($q) => $q->whereIn('status', Challenge::OPEN_STATUSES)
                    ->orWhere('result_visible_until', '>', now()))
                ->latest('id')
                ->first();
        }

        $reason = $isOwner ? null : $challenges->ineligibleReason($item, $viewer);

        // ปุ่ม "รายงานร้านนี้" — ผู้ซื้อที่ล็อกอินแล้ว รายงานค้างได้ 1 เรื่องต่อร้าน
        $reported = $viewer && ! $isOwner && \App\Models\Flag::open()
            ->where('seller_id', $item->user_id)
            ->where('reporter_id', $viewer->id)
            ->where('source', \App\Models\Flag::SOURCE_BUYER)
            ->exists();

        return Inertia::render('Items/Show', [
            'item' => $this->serialize($item, true, $isOwner),
            'canManage' => $isOwner,
            'related' => $related,
            'challenge' => [
                'can_challenge' => ! $isOwner && $reason === null,
                'reason' => $reason,
                'logged_in' => (bool) $viewer,
                'quote' => $viewer && ! $isOwner ? $challenges->quote($item, $viewer) : null,
                'mine' => $mine ? [
                    'id' => $mine->id,
                    'status' => $mine->status,
                ] : null,
                'response_hours' => Challenge::responseHours(),
                'rules' => [
                    'request_min' => (int) config('proofstock.challenge.request_min'),
                    'request_max' => (int) config('proofstock.challenge.request_max'),
                    'photos_min' => (int) config('proofstock.challenge.photos_min'),
                    'photos_max' => (int) config('proofstock.challenge.photos_max'),
                    'per_item_per_day' => (int) config('proofstock.challenge.per_item_per_day'),
                    'open_per_item' => (int) config('proofstock.challenge.open_per_item'),
                    'verdict_hours' => (int) config('proofstock.challenge.verdict_hours'),
                ],
            ],
            'report' => [
                'can_report' => (bool) $viewer && ! $isOwner,
                'already' => $reported,
                'reasons' => config('proofstock.report_reasons'),
            ],
        ]);
    }

    public function edit(Item $item): Response
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->load(['images']);

        return Inertia::render('Items/Edit', [
            'item' => $this->serialize($item, true, true),
            'itemTypes' => ItemType::orderBy('name')->get(),
            'addresses' => auth()->user()->addresses()->latest()->get(),
        ]);
    }

    public function update(UpdateItemRequest $request, Item $item, ImageProcessor $images): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->update([
            'item_type_id' => $request->item_type_id,
            'pickup_address_id' => $request->pickup_address_id,
            'name' => $request->name,
            'price' => $request->price,
            'description' => $request->description,
        ]);

        // ถ้ามีรูปใหม่ให้แทนที่รูปเดิมทั้งหมด (re-encode ลบ EXIF/GPS)
        // TODO: หน้าแก้ไขยังเป็นรูปแบบเดิม (ไม่แยก 4 มุม) — ควรย้ายไปใช้ช่อง 4 มุมเหมือนหน้าลงขาย
        if ($request->hasFile('images')) {
            $encoded = [];
            foreach ($request->file('images') as $i => $file) {
                $encoded[$i] = $this->sanitizeOrFail($images, $file, "images.$i");
            }
            foreach ($item->images as $img) {
                Storage::delete($img->path);
                $img->delete();
            }
            foreach ($encoded as $i => $bytes) {
                $path = 'items/'.Str::random(40).'.jpg';
                Storage::put($path, $bytes);
                $item->images()->create([
                    'path' => $path,
                    'angle' => Item::PHOTO_ANGLES[$i] ?? null,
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

        if ($item->status === Item::STATUS_HIDDEN) {
            return back()->with('error', 'สินค้านี้ถูกซ่อนเพราะ Flag ที่ Supervisor ยืนยันแล้ว เปลี่ยนสถานะเองไม่ได้');
        }

        $request->validate([
            'status' => ['required', 'in:available,reserved,sold'],
        ]);

        $item->update(['status' => $request->status]);

        return back()->with('success', 'อัปเดตสถานะสินค้าแล้ว');
    }

    public function myItems(): Response
    {
        $user = auth()->user();
        $base = Item::where('user_id', $user->id);

        $items = (clone $base)
            ->with(['images', 'itemType', 'user.profile', 'pickupAddress'])
            ->latest()
            ->paginate(12)
            ->through(fn (Item $item) => $this->serialize($item, false, true));

        $sellingOrders = Order::where('seller_id', $user->id)
            ->with(['buyer.profile', 'item'])
            ->latest()
            ->get()
            ->map(fn (Order $o) => $o->serialize());

        // ชาเลนจ์ที่ต้องตอบ — ผู้ซื้อเป็น "ผู้ซื้อนิรนาม" ไม่ส่ง buyer_id
        $pendingChallenges = Challenge::with('item')
            ->where('seller_id', $user->id)
            ->where('status', Challenge::STATUS_PENDING)
            ->where('expires_at', '>', now())
            ->orderBy('expires_at')
            ->get()
            ->map(fn (Challenge $c) => [
                'id' => $c->id,
                'label' => $c->label(),
                'item_name' => $c->item?->name,
                'expires_at' => $c->expires_at->toISOString(),
            ]);

        $unprovenStatuses = Item::PROOF_STARTABLE;

        return Inertia::render('Account/Items', [
            'items' => $items,
            'myItemCount' => (clone $base)->count(),
            'sellingOrders' => $sellingOrders,
            'pendingChallenges' => $pendingChallenges,
            'sellerStats' => app(\App\Services\Stats::class)->seller($user->id),
            // สถานะร้าน (strike / ระงับ / แบน) — ผู้ขายเห็นเฉพาะของตัวเอง
            'standing' => [
                'notice' => $user->standingNotice(),
                'active_strikes' => $user->activeStrikeCount(),
                'can_list' => $user->canListItems(),
                'window_days' => config('proofstock.moderation.strike_window_days'),
                'ban_at' => config('proofstock.moderation.ban_at'),
            ],
            'reviewQueueCount' => $user->canReviewProofs()
                ? ProofRequest::where('status', ProofRequest::STATUS_SUBMITTED)->count()
                : null,
            'unprovenCount' => (clone $base)
                ->where('status', Item::STATUS_AVAILABLE)
                ->whereIn('proof_status', $unprovenStatuses)
                ->count(),
            'counts' => [
                'all' => (clone $base)->count(),
                'available' => (clone $base)->where('status', Item::STATUS_AVAILABLE)->count(),
                'sold' => (clone $base)->where('status', Item::STATUS_SOLD)->count(),
                'unproven' => (clone $base)->whereIn('proof_status', $unprovenStatuses)->count(),
                'pending' => (clone $base)->where('proof_status', Item::PROOF_PENDING)->count(),
                'proofed' => (clone $base)->where('proof_status', Item::PROOF_PROOFED)->count(),
            ],
        ]);
    }

    /** สถานะพิสูจน์ที่ "ผู้ซื้อ" เห็น: unproven | pending | proofed */
    public static function publicProofStatus(Item $item): string
    {
        if ($item->hasActiveProof()) {
            return 'proofed';
        }
        if ($item->proof_status === Item::PROOF_PENDING || $item->proof_suspended_at !== null) {
            return 'pending';
        }

        return 'unproven';
    }

    /**
     * whitelist เท่านั้น — ผู้ซื้อห้ามเห็นชื่อจริง อีเมล เบอร์ ที่อยู่ของผู้ขาย
     * $owner = true เฉพาะเจ้าของสินค้า (เห็นที่อยู่จุดส่งของตัวเอง + สถานะพิสูจน์ภายใน)
     */
    private function serialize(Item $item, bool $full = false, bool $owner = false): array
    {
        $data = [
            'id' => $item->id,
            'name' => $item->name,
            'price' => $item->price,
            'status' => $item->status,
            'seller_id' => $item->user_id,
            'seller_name' => Anon::shopName($item->user),
            'created_at' => $item->created_at?->toISOString(),
            'item_type' => $item->itemType?->name,
            // ระดับจังหวัดเท่านั้น
            'location' => $item->pickupAddress?->province,
            'images' => $item->images->map(fn ($img) => [
                'id' => $img->id,
                'path' => $img->path,
                'angle' => $img->angle,
            ])->values(),
            'proof' => [
                'status' => self::publicProofStatus($item),
                'confidence' => $item->hasActiveProof() ? $item->proof_confidence : 0,
                'proofed_at' => $item->hasActiveProof() ? $item->proofed_at?->toISOString() : null,
            ],
        ];

        if ($owner) {
            $data['proof']['internal_status'] = $item->proof_status;
            $data['proof']['can_start'] = $item->canStartProof();
        }

        if ($full) {
            $data['description'] = $item->description;
            $data['item_type_id'] = $item->item_type_id;
            $data['no_defects'] = $item->no_defects;
            $data['defects'] = $item->relationLoaded('defects')
                ? $item->defects->map(fn ($d) => ['description' => $d->description, 'position' => $d->position])->values()
                : [];

            if ($owner) {
                $data['pickup_address_id'] = $item->pickup_address_id;
                $data['pickup_address'] = $item->pickupAddress ? [
                    'id' => $item->pickupAddress->id,
                    'label' => $item->pickupAddress->label,
                    'address_line' => $item->pickupAddress->address_line,
                    'province' => $item->pickupAddress->province,
                    'postal_code' => $item->pickupAddress->postal_code,
                ] : null;
            }
        }

        return $data;
    }
}
