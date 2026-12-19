<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class ProofPhoto extends Model
{
    protected $fillable = ['photoable_type', 'photoable_id', 'angle', 'path', 'watermark_code', 'captured_at', 'sha256', 'quality'];

    protected $hidden = ['path'];

    protected function casts(): array
    {
        return ['captured_at' => 'datetime', 'quality' => 'float'];
    }

    public function photoable(): MorphTo
    {
        return $this->morphTo();
    }
}
