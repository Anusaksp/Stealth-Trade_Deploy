<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * log คะแนนความมั่นใจ (ข้อ 7) — เขียนเพิ่มอย่างเดียว ห้ามแก้ ห้ามลบ
 * ทุกครั้งที่ระบบ suggest หรือผู้ตรวจตัดสิน/override จะมีแถวใหม่
 */
class ConfidenceLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'proof_request_id', 'suggested_score', 'breakdown', 'final_score', 'decision',
        'actor_id', 'actor_role', 'reason', 'note',
    ];

    protected function casts(): array
    {
        return [
            'breakdown' => 'array',
            'suggested_score' => 'integer',
            'final_score' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('confidence_logs แก้ไขไม่ได้'));
        static::deleting(fn () => throw new LogicException('confidence_logs ลบไม่ได้'));
    }

    public function proofRequest(): BelongsTo
    {
        return $this->belongsTo(ProofRequest::class);
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    /** ผู้ตรวจ override = คะแนนสุดท้ายต่างจากที่ระบบ suggest */
    public function isOverride(): bool
    {
        return $this->final_score !== null && $this->suggested_score !== null
            && $this->final_score !== $this->suggested_score;
    }
}
