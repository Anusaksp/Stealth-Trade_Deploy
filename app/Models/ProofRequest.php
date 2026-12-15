<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class ProofRequest extends Model
{
    public const STATUS_DRAFT = 'draft';
    public const STATUS_SUBMITTED = 'submitted';
    public const STATUS_APPROVED = 'approved';
    public const STATUS_NEEDS_MORE = 'needs_more';
    public const STATUS_REJECTED = 'rejected';

    /** มุมที่ต้องถ่ายตอนพิสูจน์ครั้งแรก (ตรงกับรูปตอนลงขาย) */
    public const ANGLES = ['front', 'back', 'side', 'defect_serial'];

    /** สินค้าไม่มีตำหนิ: ถ่ายด้านข้างอีกด้านแทนรูปตำหนิ / Serial */
    public const ANGLES_NO_DEFECTS = ['front', 'back', 'side', 'side_other'];

    public static function anglesFor(Item $item): array
    {
        return $item->no_defects ? self::ANGLES_NO_DEFECTS : self::ANGLES;
    }

    /** อายุรหัสยืนยัน (นาที) */
    public const CODE_TTL_MINUTES = 15;

    protected $fillable = [
        'item_id', 'seller_id', 'code', 'code_issued_at', 'code_expires_at', 'status',
        'admin_id', 'admin_note', 'confidence', 'seller_confirmed_at', 'submitted_at', 'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'code_issued_at' => 'datetime',
            'code_expires_at' => 'datetime',
            'seller_confirmed_at' => 'datetime',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'confidence' => 'integer',
        ];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class)->withTrashed();
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function photos(): MorphMany
    {
        return $this->morphMany(ProofPhoto::class, 'photoable');
    }

    public function codeExpired(): bool
    {
        return $this->code_expires_at->isPast();
    }

    /** ป้ายที่แอดมินเห็น เช่น #PR-0042 */
    public function label(): string
    {
        return 'PR-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function allowedAngles(): array
    {
        return self::anglesFor($this->item);
    }

    public function captureCode(): string
    {
        return $this->code;
    }

    public function captureDeadline(): \Illuminate\Support\Carbon
    {
        return $this->code_expires_at;
    }
}
