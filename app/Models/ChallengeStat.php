<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * ตัวเลขของ challenge ที่จบแล้ว — อยู่ต่อหลังลบรูปและผล (24 ชม.) เพื่อทำสถิติย้อนหลัง
 * ไม่มีข้อความคำขอหรือรูป เก็บเฉพาะตัวเลขและสถานะ
 */
class ChallengeStat extends Model
{
    public const FEE_HELD = 'held';
    public const FEE_REFUNDED = 'refunded';
    public const FEE_CREDITED = 'credited';
    public const FEE_KEPT = 'kept';

    protected $fillable = [
        'challenge_id', 'item_id', 'buyer_id', 'seller_id', 'outcome', 'buyer_verdict', 'photo_count',
        'opened_at', 'responded_at', 'response_seconds', 'resolved_at',
        'fee_points', 'fee_status', 'fee_settled_at',
    ];

    protected function casts(): array
    {
        return [
            'opened_at' => 'datetime',
            'responded_at' => 'datetime',
            'resolved_at' => 'datetime',
            'fee_settled_at' => 'datetime',
            'fee_points' => 'integer',
            'response_seconds' => 'integer',
            'photo_count' => 'integer',
        ];
    }
}
