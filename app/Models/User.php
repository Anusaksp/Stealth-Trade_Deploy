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
            'is_admin' => 'boolean',
        ];
    }

    public function profile(): HasOne
    {
        return $this->hasOne(Profile::class);
    }

    /** ชื่อที่แสดงต่อผู้ใช้อื่น: นามแฝงร้านก่อน แล้วจึงชื่อที่แสดง */
    public function shopName(): string
    {
        return $this->profile?->shop_handle ?: ($this->profile?->display_name ?: $this->name);
    }

    public function addresses(): HasMany
    {
        return $this->hasMany(Address::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(Item::class);
    }

    protected $fillable = [
        'name',
        'email',
        'password',
        'google_id', // เพิ่มบรรทัดนี้
    ];
}
