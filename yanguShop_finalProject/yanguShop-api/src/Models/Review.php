<?php
/*
This model stores product ratings and customer comments.
AI contribution: 44%; Personal effort: 56%.
I used AI to check edge cases around product ratings and customer comments.
This file taught me why clear rules matter when working with product ratings and customer comments.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Review extends Model
{
    protected $table = 'fn_reviews';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'product_id',
        'user_id',
        'rating',
        'title',
        'comment',
        'helpful',
        'verified',
    ];

    protected function casts(): array
    {
        return [
            'rating' => 'integer',
            'helpful' => 'integer',
            'verified' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $review): void {
            $review->id ??= bin2hex(random_bytes(12));
        });
    }
}