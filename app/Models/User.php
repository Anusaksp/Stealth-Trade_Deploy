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
#[Hidden(['password', 'remember_token'])]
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
