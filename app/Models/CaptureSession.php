<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Str;

class CaptureSession extends Model
{
    public const TTL_MINUTES = 15;

    protected $fillable = ['token_hash', 'user_id', 'capturable_type', 'capturable_id', 'expires_at'];

    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function capturable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * ออก token ใหม่ ผูกกับ user + ProofRequest/Challenge
     * คืน [session, plain token] — plain token ไม่ถูกเก็บใน DB
     */
    public static function issue(User $user, ProofRequest|Challenge $capturable): array
    {
        $plain = Str::random(48);
        $deadline = $capturable->captureDeadline();
        $expires = now()->addMinutes(self::TTL_MINUTES);
        if ($deadline->lt($expires)) {
            $expires = $deadline->copy();
        }

        $session = self::create([
            'token_hash' => hash('sha256', $plain),
            'user_id' => $user->id,
            'capturable_type' => $capturable->getMorphClass(),
            'capturable_id' => $capturable->getKey(),
            'expires_at' => $expires,
        ]);

        return [$session, $plain];
    }

    public static function findByToken(string $plain): ?self
    {
        return self::where('token_hash', hash('sha256', $plain))->first();
    }
}
