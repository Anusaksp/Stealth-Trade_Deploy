<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ItemProof extends Model
{
    public const STATUS_DRAFT = 'draft';
    public const STATUS_PENDING = 'pending';
    public const STATUS_VERIFIED = 'verified';
    public const STATUS_REJECTED = 'rejected';
    public const STATUS_NEED_MORE_INFO = 'need_more_info';

    protected $fillable = [
        'item_id',
        'user_id',
        'brand',
        'model',
        'serial_number',
        'condition',
        'included_items',
        'defects',
        'note',
        'photos',
        'verification_code',
        'code_expires_at',
        'confidence_score',
        'status',
        'admin_note',
        'submitted_at',
        'reviewed_at',
    ];

    protected function casts(): array
    {
        return [
            'photos' => 'array',
            'confidence_score' => 'integer',
            'code_expires_at' => 'datetime',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
