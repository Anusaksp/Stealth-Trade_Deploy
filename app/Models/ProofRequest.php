<?php

namespace App\Models;

use App\Models\Concerns\HasCaptureCode;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProofRequest extends Model
{
    use HasCaptureCode;

    public const DRAFT = 'draft';
    public const PENDING = 'pending';
    public const APPROVED = 'approved';
    public const REJECTED = 'rejected';

    /** บังคับถ่ายครบ */
    public const ANGLES = ['front', 'back', 'left', 'right'];

    /** ถ่ายเพิ่มได้ ไม่บังคับ */
    public const EXTRA_ANGLES = ['top', 'bottom'];

    public const ALL_ANGLES = [...self::ANGLES, ...self::EXTRA_ANGLES];

    public const REASONS = [
        'R1' => 'รูปไม่ครบมุม',
        'R2' => 'รหัสลายน้ำไม่ตรง',
        'R3' => 'รูปไม่ชัด',
        'R4' => 'ของไม่ตรงกับประกาศ',
        'R5' => 'สงสัยใช้รูปซ้ำ',
    ];

    protected $fillable = [
        'item_id', 'seller_id', 'status', 'score', 'score_detail', 'submitted_at',
        'reviewer_id', 'reviewed_at', 'match_label', 'reject_reason', 'note',
        'ai_status', 'ai_decision', 'ai_confidence', 'ai_reason', 'ai_reviewed_at', 'decided_by', 'appealed_at',
    ];

    protected function casts(): array
    {
        return [
            'code_expires_at' => 'datetime',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'score_detail' => 'array',
            'ai_reviewed_at' => 'datetime',
            'appealed_at' => 'datetime',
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

    /** ผลล่าสุดที่ AI ตัดสินและยังมีผลกับสินค้าอยู่ (แอดมินกลับผลได้ / ผู้ขายขอให้ตรวจซ้ำได้) */
    public function isLiveAiDecision(): bool
    {
        $live = [self::APPROVED => Item::PROOF_VERIFIED, self::REJECTED => Item::PROOF_REJECTED][$this->status] ?? null;

        return $this->decided_by === 'ai'
            && $live !== null
            && ! $this->item->trashed()
            && $this->item->proof_status === $live
            && ! static::where('item_id', $this->item_id)->where('id', '>', $this->id)->where('status', '!=', self::DRAFT)->exists();
    }

    public function reviewable(): bool
    {
        return $this->status === self::PENDING || $this->isLiveAiDecision();
    }

    public function number(): string
    {
        return '#PR-'.str_pad((string) $this->id, 4, '0', STR_PAD_LEFT);
    }

    public function allows(User $user): bool
    {
        return $user->is_admin || $this->seller_id === $user->id;
    }

    public function serialize(): array
    {
        return [
            'id' => $this->id,
            'number' => $this->number(),
            'status' => $this->status,
            'score' => $this->score,
            'code' => $this->code,
            'code_expires_at' => $this->code_expires_at?->toISOString(),
            'submitted_at' => $this->submitted_at?->toISOString(),
            'reviewed_at' => $this->reviewed_at?->toISOString(),
            'reject_reason' => $this->reject_reason ? self::REASONS[$this->reject_reason] ?? null : null,
            'note' => $this->note,
            'decided_by' => $this->decided_by,
            'ai_status' => $this->ai_status,
            'appealed' => $this->appealed_at !== null,
            'photos' => $this->photos->map(fn (ProofPhoto $p) => $p->serialize($this->code))->values(),
        ];
    }
}
