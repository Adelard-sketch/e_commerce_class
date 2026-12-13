<?php
/*
This model stores storefront banner text, images, and schedule.
AI contribution: 41%; Personal effort: 59%.
With AI, I checked the expected behavior around storefront banner text, images, and schedule.
I learned to keep storefront banner text, images, and schedule aligned with the rest of the app.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Banner extends Model
{
    protected $table = 'fn_banners';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'title',
        'subtitle',
        'description',
        'image',
        'button_text',
        'button_link',
        'position',
        'is_active',
        'order',
        'start_date',
        'end_date',
        'category',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'order' => 'integer',
            'start_date' => 'datetime',
            'end_date' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $banner): void {
            $banner->id ??= bin2hex(random_bytes(12));
            $banner->start_date ??= now();
        });
    }
}