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
    /** เกินจำนวนที่เปิดพร้อมกันได้ → รอคิว ยังไม่ส่งให้ผู้ขาย */
    public const STATUS_QUEUED = 'queued';
    /** ผู้ขายตอบแล้ว ระบบตรวจรหัสและเวลาผ่าน รอผู้ซื้อตัดสินว่ารูปตรงคำขอไหม */
    public const STATUS_ANSWERED = 'answered';
    /** ผู้ขายรายงานคำขอไม่เหมาะสม นาฬิกาหยุด รอ Supervisor */
    public const STATUS_REPORTED = 'reported';
    /** Supervisor ยืนยันว่าคำขอไม่เหมาะสม → ยกเลิก */
    public const STATUS_REJECTED = 'rejected';

    /** ยังไม่จบ */
    public const OPEN_STATUSES = [self::STATUS_QUEUED, self::STATUS_PENDING, self::STATUS_REPORTED, self::STATUS_ANSWERED];

    /** กินช่องของสินค้า (ผู้ขายต้องตอบ) */
    public const SLOT_STATUSES = [self::STATUS_PENDING, self::STATUS_REPORTED];

    public const FINAL_STATUSES = [
        self::STATUS_PASSED, self::STATUS_FAILED, self::STATUS_EXPIRED, self::STATUS_WITHDRAWN, self::STATUS_REJECTED,
    ];

    /** ช่องรูปของคำขอแบบใหม่ (รูปที่ 1–3) */
    public const SHOT_SLOTS = ['shot_1', 'shot_2', 'shot_3'];

    protected $fillable = [
        'item_id', 'buyer_id', 'seller_id', 'code', 'request_text', 'photo_count', 'angles', 'tilt', 'salt',
        'commitment_hash', 'status', 'expires_at', 'responded_at', 'result_visible_until',
        'buyer_verdict', 'verdict_at', 'reported_at', 'report_note', 'paused_seconds', 'fee_points',
    ];

    public static function responseHours(): int
    {
        return (int) config('proofstock.challenge.response_hours', 5);
    }

    public static function resultVisibleHours(): int
    {
        return (int) config('proofstock.challenge.result_visible_hours', 24);
    }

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
            'verdict_at' => 'datetime',
            'reported_at' => 'datetime',
            'photo_count' => 'integer',
            'paused_seconds' => 'integer',
            'fee_points' => 'integer',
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

    /** challenge แบบเก่า (ระบบสุ่มมุม + องศา) */
    public static function computeCommitment(string $code, array $angles, int $tilt, string $salt): string
    {
        return hash('sha256', implode('|', [$code, implode(',', $angles), $tilt, $salt]));
    }

    /** challenge แบบใหม่: hash ของ "รหัส + คำขอ + จำนวนรูป" ผู้ซื้อตรวจได้ว่าไม่มีใครแก้คำขอระหว่างทาง */
    public static function computeRequestCommitment(string $code, string $text, int $photoCount, string $salt): string
    {
        return hash('sha256', implode('|', [$code, $text, $photoCount, $salt]));
    }

    public function isTyped(): bool
    {
        return $this->request_text !== null;
    }

    public function commitmentMatches(): bool
    {
        $expected = $this->isTyped()
            ? self::computeRequestCommitment($this->code, $this->request_text, (int) $this->photo_count, $this->salt)
            : self::computeCommitment($this->code, $this->angles ?? [], (int) $this->tilt, $this->salt);

        return hash_equals($this->commitment_hash, $expected);
    }

    public function label(): string
    {
        return 'CH-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function isOpen(): bool
    {
        return in_array($this->status, self::OPEN_STATUSES, true);
    }

    public function isResolved(): bool
    {
        return in_array($this->status, self::FINAL_STATUSES, true);
    }

    /** ผู้ซื้อต้องกดตัดสินภายในเวลานี้ */
    public function verdictDueAt(): ?\Illuminate\Support\Carbon
    {
        return $this->status === self::STATUS_ANSWERED && $this->responded_at
            ? $this->responded_at->copy()->addHours((int) config('proofstock.challenge.verdict_hours', 24))
            : null;
    }

    public function allowedAngles(): array
    {
        return $this->angles;
    }

    public function captureCode(): string
    {
        return $this->code;
    }

    public function captureDeadline(): ?\Illuminate\Support\Carbon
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
