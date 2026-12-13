<?php
/*
This model stores discount codes, limits, and redemption totals.
AI contribution: 43%; Personal effort: 57%.
AI helped me make the purpose of discount codes, limits, and redemption totals clearer.
I learned to keep discount codes, limits, and redemption totals easy to test and maintain.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Promo extends Model
{
    protected $table = 'fn_promos';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'code',
        'description',
        'discount',
        'currency',
        'discount_type',
        'discount_percent',
        'agent_id',
        'created_by',
        'active',
        'first_time_customers_only',
        'min_items',
        'max_uses',
        'usage_count',
        'starts_at',
        'ends_at',
        'assigned_to_agent',
    ];

    protected function casts(): array
    {
        return [
            'discount' => 'float',
            'discount_percent' => 'float',
            'active' => 'boolean',
            'first_time_customers_only' => 'boolean',
            'min_items' => 'integer',
            'max_uses' => 'integer',
            'usage_count' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $promo): void {
            $promo->id ??= bin2hex(random_bytes(12));
            $promo->code = strtoupper(trim($promo->code));
        });

        static::saving(function (self $promo): void {
            $promo->code = strtoupper(trim($promo->code));
        });
    }
}