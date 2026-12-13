<?php
/*
This model stores rental listing details, prices, and locations.
AI contribution: 33%; Personal effort: 67%.
I used AI to check edge cases around rental listing details, prices, and locations.
This file taught me why clear rules matter when working with rental listing details, prices, and locations.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Cache;

class Apartment extends Model
{
    public const STATUSES = ['active', 'inactive', 'rented'];

    public const AVAILABILITY = ['now', 'soon', 'unavailable'];

    public const TYPES = ['studio', 'apartment', 'house', 'room', 'villa', 'commercial'];

    protected $table = 'fn_apartments';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'title',
        'description',
        'type',
        'location',
        'location_id',
        'neighborhood',
        'price',
        'minimum_rental_months',
        'currency',
        'size',
        'bedrooms',
        'bathrooms',
        'floor',
        'images',
        'amenities',
        'available',
        'available_date',
        'landlord',
        'featured',
        'status',
        'created_by',
        'views',
        'contact_count',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'float',
            'minimum_rental_months' => 'integer',
            'size' => 'float',
            'bedrooms' => 'integer',
            'bathrooms' => 'integer',
            'floor' => 'integer',
            'images' => 'array',
            'amenities' => 'array',
            'landlord' => 'array',
            'featured' => 'boolean',
            'available_date' => 'datetime',
            'views' => 'integer',
            'contact_count' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $apartment): void {
            $apartment->id ??= bin2hex(random_bytes(12));
            $apartment->images ??= [];
            $apartment->amenities ??= [];
            $apartment->landlord ??= [];
            $apartment->minimum_rental_months ??= 1;
            $apartment->currency = \App\Support\Money::normalizeCurrency($apartment->currency);
        });

        static::saving(function (self $apartment): void {
            $apartment->currency = \App\Support\Money::normalizeCurrency($apartment->currency);
        });

        static::saved(static fn () => Cache::forever('apartments:version', (string) microtime(true)));
        static::deleted(static fn () => Cache::forever('apartments:version', (string) microtime(true)));
    }

    public function city(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(Location::class, 'location_id');
    }

    public function inquiries(): HasMany
    {
        return $this->hasMany(ApartmentInquiry::class, 'apartment_id');
    }

    public static function cacheVersion(): string
    {
        return (string) Cache::get('apartments:version', '0');
    }
}