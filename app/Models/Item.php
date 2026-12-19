<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Item extends Model
{
    use SoftDeletes;

    public const STATUS_AVAILABLE = 'available';
    public const STATUS_RESERVED = 'reserved';
    public const STATUS_SOLD = 'sold';
    public const STATUS_DELETED = 'deleted';
    /** ผู้ขายแจ้งว่าไม่มีของแล้ว (จากชาเลนจ์) */
    public const STATUS_CLOSED = 'closed';
    /** ถูกซ่อนเพราะ Flag ที่ Supervisor ยืนยันแล้ว (ผู้ขายเปิดเองไม่ได้) */
    public const STATUS_HIDDEN = 'hidden';

    public const PROOF_UNPROVEN = 'unproven';
    public const PROOF_PENDING = 'pending';
    public const PROOF_PROOFED = 'proofed';
    public const PROOF_NEEDS_MORE = 'needs_more';
    public const PROOF_REJECTED = 'rejected';
    public const PROOF_REVOKED = 'revoked';
    /** Stock Verifier ตีกลับ — ถ่ายใหม่ได้ ไม่นับเป็นโทษ */
    public const PROOF_RETURNED = 'returned';
    /** ถูก Flag — รอ Supervisor ตัดสิน เริ่ม proof ใหม่ไม่ได้ */
    public const PROOF_FLAGGED = 'flagged';

    /** สถานะที่ผู้ขายเริ่มคำขอพิสูจน์ใหม่ได้ (ผ่านแล้วตรวจครั้งเดียว — proofed/pending/flagged ห้าม) */
    public const PROOF_STARTABLE = [
        self::PROOF_UNPROVEN, self::PROOF_NEEDS_MORE, self::PROOF_REJECTED, self::PROOF_REVOKED,
        self::PROOF_RETURNED,
    ];

    /** มุมรูปตอนลงขาย */
    public const PHOTO_ANGLES = ['front', 'back', 'side', 'defect_serial'];

    /** มุมที่ต้องมีตอนลงขายเสมอ — รูปตำหนิแนบมากับตำหนิแต่ละรายการ (1 ตำหนิ 1 รูป) */
    public const LISTING_BASE_ANGLES = ['front', 'back', 'side'];

    /** รูปตำหนิรายการแรกใช้มุม defect_serial (เทียบกับรูปพิสูจน์) รายการถัดไปใช้ defect */
    public static function defectPhotoAngle(int $index): string
    {
        return $index === 0 ? 'defect_serial' : 'defect';
    }

    /** พลาดชาเลนจ์ครบเท่านี้ → ป้ายพิสูจน์หลุด */
    public const MAX_MISSED_CHALLENGES = 2;

    protected $fillable = [
        'user_id',
        'item_type_id',
        'pickup_address_id',
        'name',
        'price',
        'description',
        'status',
        'proof_status',
        'proof_confidence',
        'proofed_at',
        'proof_suspended_at',
        'missed_challenges',
        'no_defects',
    ];

    protected $attributes = [
        'proof_status' => self::PROOF_UNPROVEN,
        'missed_challenges' => 0,
        'no_defects' => false,
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'proof_confidence' => 'integer',
            'proofed_at' => 'datetime',
            'proof_suspended_at' => 'datetime',
            'missed_challenges' => 'integer',
            'no_defects' => 'boolean',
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

    /** ชุดรูปต้นแบบ = คำขอล่าสุดที่แอดมินอนุมัติ */
    public function approvedProofRequest(): HasOne
    {
        return $this->hasOne(ProofRequest::class)
            ->where('status', ProofRequest::STATUS_APPROVED)
            ->latestOfMany('reviewed_at');
    }

    public function challenges(): HasMany
    {
        return $this->hasMany(Challenge::class);
    }

    /**
     * สินค้าที่พิสูจน์แล้ว (ป้ายยังไม่ถูกพัก) ขึ้นก่อน เรียงตามความมั่นใจมาก → น้อย
     * ที่เหลือ (ยังไม่พิสูจน์/รออนุมัติ/ถูกพัก) ต่อท้าย
     */
    public function scopeOrderByProofConfidence(Builder $query): Builder
    {
        return $query->orderByRaw(
            'CASE WHEN proof_status = ? AND proof_suspended_at IS NULL THEN COALESCE(proof_confidence, 0) ELSE -1 END DESC',
            [self::PROOF_PROOFED],
        );
    }

    /** สินค้าที่ผู้ซื้อเห็นในตลาด: เปิดขายอยู่ และร้านไม่ถูกแบน/ระงับชั่วคราว */
    public function scopeListed(Builder $query): Builder
    {
        return $query->where('items.status', self::STATUS_AVAILABLE)
            ->whereHas('user', fn (Builder $q) => $q->whereNull('banned_at')->whereNull('shop_held_at'));
    }

    public function isListed(): bool
    {
        return $this->status === self::STATUS_AVAILABLE && (bool) $this->user?->shopIsOpen();
    }

    public function coverImage(): ?ItemImage
    {
        return $this->images->first();
    }

    /** ป้าย "พิสูจน์แล้ว" แสดงต่อผู้ซื้อ (ไม่แสดงถ้าถูกพักเพราะชาเลนจ์ไม่ผ่าน) */
    public function hasActiveProof(): bool
    {
        return $this->proof_status === self::PROOF_PROOFED && $this->proof_suspended_at === null;
    }

    public function canStartProof(): bool
    {
        return in_array($this->proof_status, self::PROOF_STARTABLE, true);
    }
}
