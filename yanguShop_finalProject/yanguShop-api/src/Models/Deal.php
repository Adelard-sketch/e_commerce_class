<?php
/*
This model stores discounted product price and deal dates.
AI contribution: 42%; Personal effort: 58%.
AI helped me make the purpose of discounted product price and deal dates clearer.
I learned to keep discounted product price and deal dates easy to test and maintain.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Deal extends Model
{
    protected $table = 'fn_deals';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'title',
        'description',
        'product_id',
        'original_price',
        'deal_price',
        'discount_percentage',
        'start_date',
        'end_date',
        'is_active',
        'max_quantity',
        'sold_quantity',
        'order',
    ];

    protected function casts(): array
    {
        return [
            'original_price' => 'float',
            'deal_price' => 'float',
            'discount_percentage' => 'integer',
            'start_date' => 'datetime',
            'end_date' => 'datetime',
            'is_active' => 'boolean',
            'max_quantity' => 'integer',
            'sold_quantity' => 'integer',
            'order' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    protected static function booted(): void
    {
        static::creating(function (self $deal): void {
            $deal->id ??= bin2hex(random_bytes(12));
        });

        static::saving(function (self $deal): void {
            if ($deal->original_price > 0) {
                $deal->discount_percentage = (int) round(
                    (1 - ($deal->deal_price / $deal->original_price)) * 100
                );
            }
        });
    }
}