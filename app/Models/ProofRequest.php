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
    /** ตีกลับ (R1–R5) — ส่งไม่ครบ/ไม่ชัด ไม่นับเป็นโทษ ถ่ายใหม่ได้ */
    public const STATUS_RETURNED = 'returned';
    /** Flag (F1–F5) — สงสัยว่าตั้งใจโกง รอ Supervisor */
    public const STATUS_FLAGGED = 'flagged';
    /** สถานะเดิมก่อนมี Stock Verifier (เก็บไว้ให้ข้อมูลเก่าอ่านได้) */
    public const STATUS_NEEDS_MORE = 'needs_more';
    public const STATUS_REJECTED = 'rejected';

    /** ตัดสินแล้ว (โดยระบบหรือคน) */
    public const DECIDED_STATUSES = [
        self::STATUS_APPROVED, self::STATUS_RETURNED, self::STATUS_FLAGGED,
        self::STATUS_NEEDS_MORE, self::STATUS_REJECTED,
    ];

    /** ผลที่ปล่อยเป็นรอบ */
    public const RELEASABLE_STATUSES = [self::STATUS_APPROVED, self::STATUS_RETURNED, self::STATUS_FLAGGED];

    public const REVIEW_LOW_SCORE = 'low_score';
    public const REVIEW_WATERMARK = 'watermark';
    // เลิกใช้แล้ว (20 ธ.ค. 69: ไม่สุ่ม ไม่บังคับตรวจร้านใหม่) เก็บไว้ให้คำขอเก่ายังแสดงเหตุผลได้
    public const REVIEW_NEW_SELLER = 'new_seller';
    public const REVIEW_RANDOM = 'random_sample';

    /** มุมเดิม (ก่อนเฟส 3 บังคับ 4 มุม) — เก็บไว้ให้ข้อมูลเก่าอ่านได้ */
    public const ANGLES = ['front', 'back', 'side', 'defect_serial'];

    public const ANGLES_NO_DEFECTS = ['front', 'back', 'side', 'side_other'];

    /** มุมที่บังคับ: หน้า + หลัง และรูปตำหนิถ้าสินค้ามีตำหนิ */
    public static function requiredAnglesFor(Item $item): array
    {
        $required = config('proofstock.proof_photos.required', ['front', 'back']);
        if (! $item->no_defects) {
            $required[] = config('proofstock.proof_photos.defect_angle', 'defect_serial');
        }

        return array_values($required);
    }

    /** มุมที่ถ่ายได้ทั้งหมด (บังคับ + เลือกเพิ่ม) ไม่เกิน max */
    public static function anglesFor(Item $item): array
    {
        $all = array_values(array_unique(array_merge(
            self::requiredAnglesFor($item),
            config('proofstock.proof_photos.optional', ['side', 'side_other', 'top']),
        )));

        return array_slice($all, 0, (int) config('proofstock.proof_photos.max', 6));
    }

    /** อายุรหัสยืนยัน (นาที) */
    public const CODE_TTL_MINUTES = 15;

    protected $fillable = [
        'item_id', 'seller_id', 'code', 'code_issued_at', 'code_expires_at', 'status',
        'admin_id', 'admin_note', 'confidence', 'seller_confirmed_at', 'submitted_at', 'reviewed_at',
        'auto_score', 'score_breakdown', 'review_reason', 'reason_code', 'listing_match', 'released_at',
    ];

    protected function casts(): array
    {
        return [
            'code_issued_at' => 'datetime',
            'code_expires_at' => 'datetime',
            'seller_confirmed_at' => 'datetime',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'released_at' => 'datetime',
            'confidence' => 'integer',
            'auto_score' => 'integer',
            'score_breakdown' => 'array',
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

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_id');
    }

    public function confidenceLogs(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(ConfidenceLog::class)->orderBy('id');
    }

    public function photos(): MorphMany
    {
        return $this->morphMany(ProofPhoto::class, 'photoable');
    }

    public function isDecided(): bool
    {
        return in_array($this->status, self::DECIDED_STATUSES, true);
    }

    /** ต้องรอคนตรวจ (ระบบส่งเข้าคิว) */
    public function awaitingHuman(): bool
    {
        return $this->status === self::STATUS_SUBMITTED;
    }

    /**
     * สถานะที่ผู้ขายเห็น — ผลจริงซ่อนไว้จนกว่าจะปล่อยรอบ (09:00 / 21:00)
     * draft | waiting | approved | returned | flagged | needs_more | rejected
     */
    public function sellerStatus(): string
    {
        if ($this->status === self::STATUS_DRAFT) {
            return 'draft';
        }
        if (in_array($this->status, self::RELEASABLE_STATUSES, true) && $this->released_at === null) {
            return 'waiting';
        }

        return $this->status === self::STATUS_SUBMITTED ? 'waiting' : $this->status;
    }

    /** ป้ายเหตุผล เช่น "R2 รูปเบลอหรือมืด" */
    public function reasonLabel(): ?string
    {
        return self::describeReason($this->reason_code);
    }

    public static function describeReason(?string $code): ?string
    {
        if (! $code) {
            return null;
        }
        $label = config('proofstock.return_reasons.'.$code) ?? config('proofstock.flag_reasons.'.$code);

        return $label ? $code.' '.$label : $code;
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

    public function requiredAngles(): array
    {
        return self::requiredAnglesFor($this->item);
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
