<?php
/*
This model stores homepage category images and display order.
AI contribution: 27%; Personal effort: 73%.
I asked AI to review how this file supports homepage category images and display order.
The key lesson was to verify homepage category images and display order instead of trusting assumptions.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CategoryShowcase extends Model
{
    protected $table = 'fn_category_showcases';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'title',
        'kicker',
        'description',
        'image',
        'category',
        'span',
        'is_active',
        'order',
        'button_text',
    ];

    protected function casts(): array
    {
        return [
            'span' => 'integer',
            'is_active' => 'boolean',
            'order' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $categoryShowcase): void {
            $categoryShowcase->id ??= bin2hex(random_bytes(12));
        });
    }
}