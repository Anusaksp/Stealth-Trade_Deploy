<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Challenge extends Model
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_PASSED = 'passed';
    public const STATUS_FAILED = 'failed';
    public const STATUS_EXPIRED = 'expired';
    public const STATUS_WITHDRAWN = 'withdrawn';

    /** มุมที่ระบบสุ่มให้ถ่ายตอนชาเลนจ์ */
    public const ANGLE_POOL = ['front', 'back', 'side', 'top', 'left', 'right'];

    public const TILTS = [15, 30, 45, 60];

    public const RESPONSE_HOURS = 5;

    public const RESULT_VISIBLE_HOURS = 24;

    protected $fillable = [
        'item_id', 'buyer_id', 'seller_id', 'code', 'angles', 'tilt', 'salt', 'commitment_hash',
        'status', 'expires_at', 'responded_at', 'result_visible_until',
    ];

    /** ห้ามหลุดไป JSON โดยไม่ตั้งใจ — ส่งออกผ่าน presenter แบบ whitelist เท่านั้น */
    protected $hidden = ['buyer_id', 'salt'];

    protected function casts(): array
    {
        return [
            'angles' => 'array',
            'tilt' => 'integer',
            'expires_at' => 'datetime',
            'responded_at' => 'datetime',
            'result_visible_until' => 'datetime',
        ];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class)->withTrashed();
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function photos(): MorphMany
    {
        return $this->morphMany(ProofPhoto::class, 'photoable');
    }

    public static function computeCommitment(string $code, array $angles, int $tilt, string $salt): string
    {
        return hash('sha256', implode('|', [$code, implode(',', $angles), $tilt, $salt]));
    }

    public function commitmentMatches(): bool
    {
        return hash_equals(
            $this->commitment_hash,
            self::computeCommitment($this->code, $this->angles, $this->tilt, $this->salt),
        );
    }

    public function label(): string
    {
        return 'CH-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function isResolved(): bool
    {
        return ! $this->isPending();
    }

    public function allowedAngles(): array
    {
        return $this->angles;
    }

    public function captureCode(): string
    {
        return $this->code;
    }

    public function captureDeadline(): \Illuminate\Support\Carbon
    {
        return $this->expires_at;
    }

    /** ย่อ hash แบบ 9f3a·e71c·…·c1 */
    public function shortCommitment(): string
    {
        $h = $this->commitment_hash;

        return substr($h, 0, 4).'·'.substr($h, 4, 4).'·…·'.substr($h, -2);
    }
}
