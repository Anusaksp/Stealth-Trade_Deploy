<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class HandoffToken extends Model
{
    public const TTL_MINUTES = 10;

    protected $fillable = ['token_hash', 'user_id', 'item_id', 'target_path', 'expires_at', 'used_at'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'used_at' => 'datetime'];
    }

    public static function issue(User $user, Item $item, string $targetPath): array
    {
        $plain = Str::random(48);

        $token = self::create([
            'token_hash' => hash('sha256', $plain),
            'user_id' => $user->id,
            'item_id' => $item->id,
            'target_path' => $targetPath,
            'expires_at' => now()->addMinutes(self::TTL_MINUTES),
        ]);

        return [$token, $plain];
    }
}
