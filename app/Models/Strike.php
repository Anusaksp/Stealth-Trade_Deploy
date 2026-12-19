<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** strike = Flag ที่ Supervisor ยืนยันแล้ว (นับย้อนหลัง 180 วัน) */
class Strike extends Model
{
    public const EFFECT_WARN = 'warn';
    public const EFFECT_SUSPEND = 'suspend';
    public const EFFECT_BAN = 'ban';

    protected $fillable = ['seller_id', 'flag_id', 'number', 'effect', 'issued_by'];

    protected function casts(): array
    {
        return ['number' => 'integer'];
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function flag(): BelongsTo
    {
        return $this->belongsTo(Flag::class);
    }

    public function effectLabel(): string
    {
        return self::describeEffect($this->effect);
    }

    public static function describeEffect(string $effect): string
    {
        return match ($effect) {
            self::EFFECT_WARN => 'เตือน + ซ่อนสินค้าที่ถูก Flag',
            self::EFFECT_SUSPEND => 'ห้ามลงขายใหม่ '.config('proofstock.moderation.suspend_listing_days').' วัน + ถอดป้าย proof ทุกชิ้น',
            self::EFFECT_BAN => 'แบนถาวร',
            default => $effect,
        };
    }
}
