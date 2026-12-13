<?php
/*
This model stores catalog details, prices, stock, and images.
AI contribution: 30%; Personal effort: 70%.
I used AI to identify where catalog details, prices, stock, and images needs careful handling.
This work showed me why catalog details, prices, stock, and images needs careful checks.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Product extends Model
{
    protected $table = 'fn_products';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'name',
        'slug',
        'sku',
        'description',
        'short_description',
        'price',
        'original_price',
        'currency',
        'category',
        'subcategory',
        'tags',
        'image',
        'images',
        'shop',
        'rating',
        'reviews',
        'reviews_count',
        'stock',
        'stock_count',
        'in_stock',
        'inventory',
        'meta_title',
        'meta_description',
        'keywords',
        'is_active',
        'is_featured',
        'is_on_sale',
        'views',
        'purchases',
        'wishlist_count',
        'location',
        'coordinates',
        'bedrooms',
        'bathrooms',
        'area_sqm',
        'rent_period',
        'available',
        'type',
        'volume',
        'region',
        'alcohol_content',
        'created_by',
        'updated_by',
        'deleted_by',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'float',
            'original_price' => 'float',
            'tags' => 'array',
            'images' => 'array',
            'shop' => 'array',
            'rating' => 'float',
            'reviews' => 'array',
            'keywords' => 'array',
            'coordinates' => 'array',
            'area_sqm' => 'float',
            'alcohol_content' => 'float',
            'in_stock' => 'boolean',
            'is_active' => 'boolean',
            'is_featured' => 'boolean',
            'is_on_sale' => 'boolean',
            'available' => 'boolean',
            'deleted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $product): void {
            $product->id ??= bin2hex(random_bytes(12));
            $product->slug ??= str($product->name)->slug();
        });

        static::saving(function (self $product): void {
            $stock = $product->stock ?? $product->stock_count ?? 0;
            $product->stock = $stock;
            $product->stock_count = $stock;
            $product->in_stock = $stock > 0;
            $product->is_on_sale = $product->original_price !== null
                && $product->original_price > $product->price;
            $product->currency = \App\Support\Money::normalizeCurrency($product->currency);
        });

        static::saved(static fn () => Cache::forever('products:version', (string) microtime(true)));
        static::deleted(static fn () => Cache::forever('products:version', (string) microtime(true)));
    }

    public function locations(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Location::class, 'fn_product_locations', 'product_id', 'location_id')->withTimestamps();
    }

    public static function cacheVersion(): string
    {
        return (string) Cache::get('products:version', '0');
    }
}