<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Item extends Model
{
    use SoftDeletes;

    public const STATUS_AVAILABLE = 'available';
    public const STATUS_RESERVED = 'reserved';
    public const STATUS_SOLD = 'sold';
    public const STATUS_DELETED = 'deleted';

    public const PROOF_NONE = 'none';
    public const PROOF_PENDING = 'pending';
    public const PROOF_VERIFIED = 'verified';
    public const PROOF_REJECTED = 'rejected';

    public const CONDITIONS = ['มือหนึ่ง ยังไม่แกะ', 'มือสอง เหมือนใหม่', 'มือสอง ใช้งานปกติ', 'มือสอง มีร่องรอย', 'ชำรุด / ขายเป็นอะไหล่'];

    protected $fillable = [
        'user_id',
        'item_type_id',
        'pickup_address_id',
        'name',
        'price',
        'description',
        'status',
        'condition',
        'warranty',
        'accessories',
        'ship_from_province',
        'no_defects',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'accessories' => 'array',
            'no_defects' => 'boolean',
            'proof_verified_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function itemType(): BelongsTo
    {
        return $this->belongsTo(ItemType::class);
    }

    public function pickupAddress(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'pickup_address_id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ItemImage::class)->orderBy('sort_order');
    }

    public function defects(): HasMany
    {
        return $this->hasMany(ItemDefect::class)->orderBy('id');
    }

    public function proofRequests(): HasMany
    {
        return $this->hasMany(ProofRequest::class);
    }

    public function setProof(string $status, ?int $score = null): void
    {
        $this->forceFill([
            'proof_status' => $status,
            'proof_score' => $status === self::PROOF_VERIFIED ? $score : null,
            'proof_verified_at' => $status === self::PROOF_VERIFIED ? now() : null,
        ])->save();
    }

    /** ข้อมูลย่อสำหรับการ์ดสินค้า ใช้ทุกหน้าที่แสดงรายการ */
    public function card(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'price' => $this->price,
            'status' => $this->status,
            'item_type' => $this->itemType?->name,
            'seller_name' => $this->user?->shopName(),
            'cover_image' => $this->images->first()?->path,
            'proof_status' => $this->proof_status,
            'proof_score' => $this->proof_score,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }

    public function coverImage(): ?ItemImage
    {
        return $this->images->first();
    }
}
