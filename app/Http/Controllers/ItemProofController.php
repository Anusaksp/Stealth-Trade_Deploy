<?php

namespace App\Http\Controllers;

use App\Models\Item;
use App\Models\ItemProof;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ItemProofController extends Controller
{
    private const PHOTO_SLOTS = ['front', 'back', 'side', 'detail', 'code', 'receipt', 'box', 'invoice', 'video'];

    public function show(Item $item): Response
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $item->load(['images']);
        $proof = ItemProof::where('item_id', $item->id)->first();

        return Inertia::render('Items/Proof', [
            'item' => [
                'id' => $item->id,
                'name' => $item->name,
                'price' => $item->price,
                'cover' => $item->images->first()?->path,
            ],
            'proof' => $proof ? $this->serializeProof($proof) : null,
        ]);
    }

    public function start(Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $proof = ItemProof::where('item_id', $item->id)->first();

        if ($proof && in_array($proof->status, [ItemProof::STATUS_REJECTED, ItemProof::STATUS_NEED_MORE_INFO], true)) {
            $proof->update(['status' => ItemProof::STATUS_DRAFT]);
        } elseif (! $proof) {
            ItemProof::create([
                'item_id' => $item->id,
                'user_id' => auth()->id(),
                'verification_code' => $this->generateCode(),
                'code_expires_at' => now()->addDay(),
                'status' => ItemProof::STATUS_DRAFT,
            ]);
        }

        return redirect()->route('items.proof.show', $item);
    }

    public function store(Request $request, Item $item): RedirectResponse
    {
        abort_unless($item->user_id === auth()->id(), 403);

        $data = $request->validate([
            'brand' => ['nullable', 'string', 'max:255'],
            'model' => ['nullable', 'string', 'max:255'],
            'serial_number' => ['nullable', 'string', 'max:255'],
            'condition' => ['required', 'string', 'max:255'],
            'included_items' => ['nullable', 'string'],
            'defects' => ['nullable', 'string'],
            'note' => ['nullable', 'string'],
            'photos' => ['required', 'array'],
            'photos.front' => ['required', 'array', 'min:1'],
            'photos.back' => ['required', 'array', 'min:1'],
            'photos.side' => ['required', 'array', 'min:1'],
            'photos.detail' => ['required', 'array', 'min:1'],
            'photos.code' => ['required', 'array', 'min:1'],
            'photos.front.*' => ['image', 'max:10240'],
            'photos.back.*' => ['image', 'max:10240'],
            'photos.side.*' => ['image', 'max:10240'],
            'photos.detail.*' => ['image', 'max:10240'],
            'photos.code.*' => ['image', 'max:10240'],
            'photos.receipt.*' => ['image', 'max:10240'],
            'photos.box.*' => ['image', 'max:10240'],
            'photos.invoice.*' => ['image', 'max:10240'],
            'photos.video.*' => ['mimes:mp4,mov,webm', 'max:51200'],
        ], [
            'condition.required' => 'กรุณาเลือกสภาพสินค้า',
            'photos.front.required' => 'กรุณาอัปโหลดรูปด้านหน้า',
            'photos.back.required' => 'กรุณาอัปโหลดรูปด้านหลัง',
            'photos.side.required' => 'กรุณาอัปโหลดรูปด้านข้าง',
            'photos.detail.required' => 'กรุณาอัปโหลดรูปตำหนิ / เลขซีเรียล',
            'photos.code.required' => 'กรุณาอัปโหลดรูปสินค้าคู่รหัสยืนยัน',
        ]);

        $proof = ItemProof::where('item_id', $item->id)->first();

        if (! $proof) {
            $proof = new ItemProof([
                'item_id' => $item->id,
                'user_id' => auth()->id(),
                'verification_code' => $this->generateCode(),
                'code_expires_at' => now()->addDay(),
            ]);
        }

        // ลบรูปเดิม แล้วเก็บรูปใหม่ทั้งหมด
        if ($proof->photos) {
            foreach ($proof->photos as $paths) {
                foreach ($paths as $p) {
                    Storage::delete($p);
                }
            }
        }

        $photos = [];
        foreach (self::PHOTO_SLOTS as $slot) {
            $photos[$slot] = [];
            if ($request->hasFile("photos.{$slot}")) {
                foreach ($request->file("photos.{$slot}") as $file) {
                    $photos[$slot][] = $file->store('proofs');
                }
            }
        }

        $proof->fill([
            'brand' => $data['brand'] ?? null,
            'model' => $data['model'] ?? null,
            'serial_number' => $data['serial_number'] ?? null,
            'condition' => $data['condition'],
            'included_items' => $data['included_items'] ?? null,
            'defects' => $data['defects'] ?? null,
            'note' => $data['note'] ?? null,
            'photos' => $photos,
            'confidence_score' => $this->confidence($photos),
            'status' => ItemProof::STATUS_PENDING,
            'submitted_at' => now(),
        ]);
        $proof->save();

        return redirect()->route('items.proof.show', $item)->with('success', 'ส่งคำขอพิสูจน์สินค้าแล้ว');
    }

    private function confidence(array $photos): int
    {
        $score = 0;
        foreach (['front', 'back', 'side', 'detail'] as $slot) {
            if (! empty($photos[$slot])) {
                $score += 10;
            }
        }
        if (! empty($photos['code'])) {
            $score += 30;
        }
        if (! empty($photos['receipt']) || ! empty($photos['box']) || ! empty($photos['invoice'])) {
            $score += 15;
        }

        return $score;
    }

    private function generateCode(): string
    {
        $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $letters = '';
        for ($i = 0; $i < 4; $i++) {
            $letters .= $chars[random_int(0, strlen($chars) - 1)];
        }
        $digits = str_pad((string) random_int(0, 99), 2, '0', STR_PAD_LEFT);

        return "ST-{$letters}-{$digits}";
    }

    private function serializeProof(ItemProof $proof): array
    {
        return [
            'id' => $proof->id,
            'status' => $proof->status,
            'verification_code' => $proof->verification_code,
            'code_expires_at' => $proof->code_expires_at?->toISOString(),
            'confidence_score' => $proof->confidence_score,
            'brand' => $proof->brand,
            'model' => $proof->model,
            'serial_number' => $proof->serial_number,
            'condition' => $proof->condition,
            'included_items' => $proof->included_items,
            'defects' => $proof->defects,
            'note' => $proof->note,
            'photos' => $proof->photos ?? [],
            'admin_note' => $proof->admin_note,
            'submitted_at' => $proof->submitted_at?->toISOString(),
        ];
    }
}
