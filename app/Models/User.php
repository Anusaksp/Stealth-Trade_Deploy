<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token', 'signup_ip'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'shop_held_at' => 'datetime',
            'listing_suspended_until' => 'datetime',
            'banned_at' => 'datetime',
        ];
    }

    public function profile(): HasOne
    {
        return $this->hasOne(Profile::class);
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(Item::class);
    }

    public function flags(): HasMany
    {
        return $this->hasMany(Flag::class, 'seller_id');
    }

    public function strikes(): HasMany
    {
        return $this->hasMany(Strike::class, 'seller_id');
    }

    /** strike ที่ยังนับอยู่ (ย้อนหลัง strike_window_days วัน) */
    public function activeStrikeCount(): int
    {
        return $this->strikes()
            ->where('created_at', '>=', now()->subDays(config('proofstock.moderation.strike_window_days')))
            ->count();
    }

    public function isBanned(): bool
    {
        return $this->banned_at !== null;
    }

    /** ร้านถูกระงับชั่วคราวระหว่างรอ Supervisor (Flag F2/F4) */
    public function shopIsHeld(): bool
    {
        return $this->shop_held_at !== null;
    }

    /** สินค้าของร้านนี้แสดงในตลาดได้ไหม */
    public function shopIsOpen(): bool
    {
        return ! $this->isBanned() && ! $this->shopIsHeld();
    }

    /** ลงขายใหม่ได้ไหม (ไม่แบน ไม่ถูกระงับ และพ้นช่วงห้ามลงขายจาก strike 2) */
    public function canListItems(): bool
    {
        return $this->shopIsOpen()
            && ($this->listing_suspended_until === null || $this->listing_suspended_until->isPast());
    }

    /** ข้อความสถานะร้านสำหรับผู้ขายเอง (null = ปกติ) */
    public function standingNotice(): ?string
    {
        if ($this->isBanned()) {
            return 'บัญชีนี้ถูกแบนถาวรจากการขาย เพราะได้รับ strike ครบ '.config('proofstock.moderation.ban_at').' ครั้ง ดูวิธีอุทธรณ์ในหน้า Policy';
        }
        if ($this->shopIsHeld()) {
            return 'ร้านถูกระงับชั่วคราวระหว่างรอ Supervisor ตรวจสอบ (ภายใน '.config('proofstock.moderation.hold_decide_hours').' ชม.) สินค้าจะไม่แสดงในตลาดจนกว่าจะตรวจเสร็จ';
        }
        if (! $this->canListItems()) {
            return 'ลงขายสินค้าใหม่ได้อีกครั้ง '.$this->listing_suspended_until->timezone('Asia/Bangkok')->format('j/n/Y H:i').' น. (strike ครั้งที่ 2)';
        }

        return null;
    }

    protected $attributes = ['role' => 'user'];

    public const ROLE_USER = 'user';
    public const ROLE_VERIFIER = 'verifier';
    public const ROLE_SUPERVISOR = 'supervisor';
    public const ROLE_ADMIN = 'admin';

    public const ROLES = [self::ROLE_USER, self::ROLE_VERIFIER, self::ROLE_SUPERVISOR, self::ROLE_ADMIN];

    /** role หลังบ้านที่ตรวจ proof ได้ (Supervisor ทำงานของ Verifier ได้ด้วย) */
    public const PROOF_REVIEW_ROLES = [self::ROLE_VERIFIER, self::ROLE_SUPERVISOR];

    public function roleName(): string
    {
        return $this->role ?: self::ROLE_USER;
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->roleName(), $roles, true);
    }

    /** Platform Admin — ตั้งค่าระบบ + dashboard (เห็นตัวเลขรวม) */
    public function isAdmin(): bool
    {
        return $this->hasRole(self::ROLE_ADMIN);
    }

    public function isSupervisor(): bool
    {
        return $this->hasRole(self::ROLE_SUPERVISOR);
    }

    /** Stock Verifier หรือ Supervisor */
    public function canReviewProofs(): bool
    {
        return $this->hasRole(...self::PROOF_REVIEW_ROLES);
    }

    public function isStaff(): bool
    {
        return $this->roleName() !== self::ROLE_USER;
    }

    protected $fillable = [
        'name',
        'email',
        'password',
        'google_id', // เพิ่มบรรทัดนี้
    ];
}
