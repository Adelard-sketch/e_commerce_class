<?php
/*
This helper formats product details returned by the API.
AI contribution: 35%; Personal effort: 65%.
I used AI to check edge cases around product details returned by the API.
This file taught me why clear rules matter when working with product details returned by the API.
*/

namespace App\Support;

use App\Models\Product;

class ProductResource
{
    public static function make(Product $product, ?string $locationId = null): array
    {
        $fields = [
            'name', 'slug', 'sku', 'description', 'price', 'currency', 'category',
            'subcategory', 'tags', 'image', 'images', 'shop', 'rating', 'reviews',
            'stock', 'inStock', 'inventory', 'keywords', 'isActive', 'isFeatured',
            'isOnSale', 'views', 'purchases', 'location', 'coordinates', 'bedrooms',
            'bathrooms', 'available', 'type', 'volume', 'region',
        ];
        $data = ['_id' => $product->id];

        foreach ($fields as $field) {
            $column = match ($field) {
                'shortDescription' => 'short_description',
                'originalPrice' => 'original_price',
                'reviewsCount' => 'reviews_count',
                'stockCount' => 'stock_count',
                'inStock' => 'in_stock',
                'metaTitle' => 'meta_title',
                'metaDescription' => 'meta_description',
                'isActive' => 'is_active',
                'isFeatured' => 'is_featured',
                'isOnSale' => 'is_on_sale',
                'wishlistCount' => 'wishlist_count',
                'areaSqm' => 'area_sqm',
                'rentPeriod' => 'rent_period',
                'alcoholContent' => 'alcohol_content',
                default => $field,
            };
            $data[$field] = $product->getAttribute($column);
        }

        foreach ([
            'shortDescription' => 'short_description',
            'originalPrice' => 'original_price',
            'reviewsCount' => 'reviews_count',
            'stockCount' => 'stock_count',
            'metaTitle' => 'meta_title',
            'metaDescription' => 'meta_description',
            'keywords' => 'keywords',
            'isActive' => 'is_active',
            'isFeatured' => 'is_featured',
            'isOnSale' => 'is_on_sale',
            'views' => 'views',
            'purchases' => 'purchases',
            'wishlistCount' => 'wishlist_count',
            'areaSqm' => 'area_sqm',
            'rentPeriod' => 'rent_period',
            'alcoholContent' => 'alcohol_content',
        ] as $field => $column) {
            $data[$field] = $product->getAttribute($column);
        }

        // Lost or empty pictures show the "No picture yet" image instead of an empty box
        // (ImageStore, changed with Claude, Anthropic AI, 13 December 2026).
        $data['image'] = \App\Services\ImageStore::displayUrl($data['image'] ?? null);
        $data['images'] = \App\Services\ImageStore::present($data['images'] ?? []);

        $originalPrice = $product->original_price;
        $data['discountPercentage'] = $originalPrice > $product->price
            ? (int) round((($originalPrice - $product->price) / $originalPrice) * 100)
            : 0;
        $data['averageRating'] = $product->reviews_count > 0
            ? number_format($product->rating / $product->reviews_count, 1, '.', '')
            : 0;
        $data['isInStock'] = $product->stock > 0;
        if ($product->relationLoaded('locations')) {
            $locations = $product->locations;
            $data['locations'] = $locations->map(static fn ($l): array => ['_id' => $l->id, 'slug' => $l->slug, 'name' => $l->name])->values()->all();
            // available | unconfirmed (no city assigned yet) | unavailable, for the shopper's city
            $data['availability'] = $locationId === null ? null
                : ($locations->isEmpty() ? 'unconfirmed' : ($locations->contains('id', $locationId) ? 'available' : 'unavailable'));
        }
        $data['createdAt'] = $product->created_at;
        $data['updatedAt'] = $product->updated_at;

        return $data;
    }
}