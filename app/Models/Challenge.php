<?php

namespace App\Models;

use App\Models\Concerns\HasCaptureCode;
use App\Notifications\AppNotice;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Challenge extends Model
{
    use HasCaptureCode;

    public const PENDING = 'pending';
    public const ANSWERED = 'answered';
    public const EXPIRED = 'expired';
    public const DECLINED = 'declined';
    public const CANCELLED = 'cancelled'; // สินค้าขายหรือถูกลบก่อนตอบ ไม่นับเป็นสถิติผู้ขาย

    /** สิทธิ์ต่อวันของผู้ซื้อ แยกตามวิธีขอ */
    public const LIMITS = ['preset' => 5, 'custom' => 3];

    /** เวลาไทยที่สิทธิ์รีเซ็ตทุกวัน (4 ทุ่ม) */
    public const RESET_HOUR = 22;

    public const PRESETS = [
        'serial' => 'ถ่ายให้เห็นเลข Serial Number',
        'power' => 'เปิดเครื่องให้เห็นหน้าจอทำงาน',
        'accessories' => 'ถ่ายคู่กับอุปกรณ์ทั้งหมดที่ได้รับ',
        'wear' => 'ถ่ายรอยหรือจุดสึกหรอใกล้ ๆ',
        'label' => 'ถ่ายป้ายรุ่นหรือฉลากสินค้า',
        'ports' => 'ถ่ายช่องเชื่อมต่อและปุ่มกด',
        'warranty' => 'ถ่ายใบเสร็จหรือใบรับประกัน (ปิดข้อมูลส่วนตัว)',
    ];

    public const DECLINE_REASONS = [
        'cannot' => 'ถ่ายตามที่ขอไม่ได้',
        'busy' => 'ไม่สะดวกถ่ายภายในเวลาที่กำหนด',
        'already' => 'มีรูปหรือข้อมูลนี้ในประกาศแล้ว',
        'unclear' => 'คำขอไม่ชัดเจน',
        'irrelevant' => 'คำขอไม่เกี่ยวกับสินค้า',
    ];

    /** ติกข้อใดข้อหนึ่ง ผู้ซื้อจะไม่ได้สิทธิ์คืน และทีมงานได้รับรายงาน */
    public const SEVERE_REASONS = [
        'fraud' => 'เจตนาฉ้อโกง',
        'sexual' => 'คุกคามทางเพศ',
        'threat' => 'ข่มขู่หรือคุกคาม',
        'abuse' => 'ใช้คำหยาบหรือดูหมิ่น',
        'privacy' => 'พยายามขอข้อมูลส่วนตัวหรือชวนซื้อขายนอกระบบ',
    ];

    public const HOURS_TO_ANSWER = 5;

    protected $fillable = [
        'item_id', 'buyer_id', 'seller_id', 'body', 'photo_count', 'status', 'due_at', 'answered_at', 'kind',
    ];

    protected function casts(): array
    {
        return [
            'code_expires_at' => 'datetime',
            'due_at' => 'datetime',
            'answered_at' => 'datetime',
            'declined_at' => 'datetime',
            'decline_reasons' => 'array',
            'refunded' => 'boolean',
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

    /** ผลชาเลนจ์เห็นได้เฉพาะผู้ขอกับผู้ขาย */
    public function allows(User $user): bool
    {
        return in_array($user->id, [$this->buyer_id, $this->seller_id], true);
    }

    /** จำนวนที่ใช้ไปในรอบนี้ ไม่นับรายการที่คืนสิทธิ์แล้ว */
    public static function used(int $buyerId, string $kind): int
    {
        $now = now('Asia/Bangkok');
        $since = $now->copy()->setTime(self::RESET_HOUR, 0);
        if ($now->lt($since)) {
            $since->subDay();
        }

        return static::where('buyer_id', $buyerId)
            ->where('kind', $kind)
            ->where('refunded', false)
            ->where('created_at', '>=', $since->utc())
            ->count();
    }

    /** @return array<string,array{left:int,limit:int}> */
    public static function quota(?int $buyerId): array
    {
        return array_map(fn (string $kind) => [
            'limit' => self::LIMITS[$kind],
            'left' => $buyerId ? max(0, self::LIMITS[$kind] - self::used($buyerId, $kind)) : self::LIMITS[$kind],
        ], ['preset' => 'preset', 'custom' => 'custom']);
    }

    /** ปิดชาเลนจ์ที่เลยกำหนด เรียกก่อนอ่านข้อมูล จึงไม่ต้องพึ่ง cron */
    public static function expireOverdue(): void
    {
        static::with(['item', 'buyer'])
            ->where('status', self::PENDING)
            ->where('due_at', '<', now())
            ->limit(100)->get()
            ->each(function (Challenge $c) {
                // update แบบมีเงื่อนไข กันแจ้งเตือนซ้ำเมื่อมีหลาย request พร้อมกัน
                $changed = static::whereKey($c->id)->where('status', self::PENDING)->update(['status' => self::EXPIRED]);
                if ($changed) {
                    $c->buyer?->notify(new AppNotice(
                        'challenge_out', 'clock',
                        "ผู้ขายไม่ได้ตอบชาเลนจ์: {$c->item->name}",
                        'เลยกำหนด 5 ชั่วโมงแล้ว ลองพิจารณาสินค้าชิ้นอื่นหรือส่งคำขอใหม่',
                        route('challenges.show', $c, false),
                    ));
                }
            });
    }

    public function serialize(): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            'photo_count' => $this->photo_count,
            'status' => $this->status,
            'code' => $this->code,
            'code_expires_at' => $this->code_expires_at?->toISOString(),
            'due_at' => $this->due_at?->toISOString(),
            'answered_at' => $this->answered_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'declined_at' => $this->declined_at?->toISOString(),
            'decline_note' => $this->decline_note,
            'decline_reasons' => array_values(array_intersect_key(
                self::DECLINE_REASONS + self::SEVERE_REASONS, array_flip($this->decline_reasons ?? []),
            )),
            'refunded' => $this->refunded,
        ];
    }
}
