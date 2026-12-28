<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class ProofPhoto extends Model
{
    protected $fillable = ['angle', 'path', 'code', 'taken_at'];

    protected function casts(): array
    {
        return ['taken_at' => 'datetime'];
    }

    public function photoable(): MorphTo
    {
        return $this->morphTo();
    }

    public function serialize(?string $currentCode): array
    {
        return [
            'id' => $this->id,
            'angle' => $this->angle,
            'url' => route('proof-photos.show', $this).'?v='.$this->updated_at?->timestamp,
            'code' => $this->code,
            'code_ok' => $this->code === $currentCode,
            'taken_at' => $this->taken_at?->toISOString(),
        ];
    }
}
