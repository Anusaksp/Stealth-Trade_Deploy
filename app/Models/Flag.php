<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * Flag = สงสัยว่าผู้ขายตั้งใจโกง (ต่างจาก "ตีกลับ" ที่ไม่นับโทษ)
 * Supervisor (คนเท่านั้น) ยืนยัน → นับ strike หรือยกเลิก
 */
class Flag extends Model
{
    public const STATUS_OPEN = 'open';
    public const STATUS_CONFIRMED = 'confirmed';
    public const STATUS_DISMISSED = 'dismissed';

    /** Stock Verifier (คน) Flag จากหน้าตรวจ proof */
    public const SOURCE_VERIFIER = 'verifier';
    /** ผู้ซื้อกด "รายงานร้านนี้" */
    public const SOURCE_BUYER = 'buyer';
    /** ระบบ Flag เอง (ถูกตีกลับถี่) */
    public const SOURCE_AUTO = 'auto';

    protected $fillable = [
        'seller_id', 'item_id', 'proof_request_id', 'source', 'reason_code', 'note',
        'reporter_id', 'holds_shop', 'status', 'decided_by', 'decided_at', 'decision_note',
    ];

    protected $attributes = [
        'status' => self::STATUS_OPEN,
        'holds_shop' => false,
    ];

    protected function casts(): array
    {
        return [
            'holds_shop' => 'boolean',
            'decided_at' => 'datetime',
        ];
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class)->withTrashed();
    }

    public function proofRequest(): BelongsTo
    {
        return $this->belongsTo(ProofRequest::class);
    }

    public function strike(): HasOne
    {
        return $this->hasOne(Strike::class);
    }

    public function scopeOpen(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_OPEN);
    }

    public function isOpen(): bool
    {
        return $this->status === self::STATUS_OPEN;
    }

    public function label(): string
    {
        return 'FL-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function reasonLabel(): string
    {
        return self::describeReason($this->reason_code);
    }

    public static function describeReason(?string $code): string
    {
        $label = config('proofstock.flag_reasons')[$code] ?? null;

        return $label ? "{$code} {$label}" : (string) $code;
    }

    public function sourceLabel(): string
    {
        return match ($this->source) {
            self::SOURCE_VERIFIER => 'Stock Verifier',
            self::SOURCE_BUYER => 'ผู้ซื้อรายงาน',
            self::SOURCE_AUTO => 'ระบบ (ตีกลับถี่)',
            default => $this->source,
        };
    }
}
