<?php
/*
This model stores delivery city names and address details.
AI contribution: 43%; Personal effort: 57%.
I used AI to check edge cases around delivery city names and address details.
This file taught me why clear rules matter when working with delivery city names and address details.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/** A city the marketplace serves (Lubumbashi, Goma, and more later). */
class Location extends Model
{
    protected $table = 'fn_locations';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id', 'slug', 'name', 'province', 'country', 'latitude', 'longitude',
        'delivery_info', 'is_active', 'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'delivery_info' => 'array',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $location): void {
            $location->id ??= bin2hex(random_bytes(12));
            $location->slug ??= (string) str($location->name)->slug();
        });
        static::saved(static fn () => Cache::forget('locations:active'));
        static::deleted(static fn () => Cache::forget('locations:active'));
    }

    public function products(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'fn_product_locations', 'location_id', 'product_id');
    }

    /** Finds a location by id or slug. */
    public static function findByKey(?string $key): ?self
    {
        if (! $key) {
            return null;
        }

        return static::query()->where('id', $key)->orWhere('slug', strtolower($key))->first();
    }

    public function toApi(): array
    {
        return [
            '_id' => $this->id,
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'province' => $this->province,
            'country' => $this->country,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'deliveryInfo' => $this->delivery_info ?: (object) [],
            'isActive' => $this->is_active,
            'sortOrder' => $this->sort_order,
        ];
    }

    public function toSummary(): array
    {
        return ['_id' => $this->id, 'id' => $this->id, 'slug' => $this->slug, 'name' => $this->name];
    }
}