<?php
/*
This migration creates or updates product details and inventory.
AI contribution: 35%; Personal effort: 65%.
AI helped me review the main rules behind product details and inventory.
I learned to check product details and inventory before relying on its result.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_products', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('name', 200);
            $table->string('slug')->nullable()->unique();
            $table->string('sku')->nullable()->unique();
            $table->text('description')->nullable();
            $table->string('short_description', 500)->nullable();
            $table->decimal('price', 12, 2);
            $table->decimal('original_price', 12, 2)->nullable();
            $table->string('currency', 3)->default('USD');
            $table->string('category')->index();
            $table->string('subcategory')->nullable()->index();
            $table->json('tags')->nullable();
            $table->text('image')->nullable();
            $table->json('images')->nullable();
            $table->json('shop')->nullable();
            $table->decimal('rating', 3, 2)->default(0);
            $table->json('fnl_reviews')->nullable();
            $table->unsignedInteger('reviews_count')->default(0);
            $table->unsignedInteger('stock')->default(0);
            $table->unsignedInteger('stock_count')->default(0);
            $table->boolean('in_stock')->default(true);
            $table->unsignedInteger('inventory')->default(0);
            $table->string('meta_title', 60)->nullable();
            $table->string('meta_description', 160)->nullable();
            $table->json('keywords')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->boolean('is_featured')->default(false)->index();
            $table->boolean('is_on_sale')->default(false)->index();
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('purchases')->default(0);
            $table->unsignedInteger('wishlist_count')->default(0);
            $table->string('location')->nullable()->index();
            $table->json('coordinates')->nullable();
            $table->unsignedTinyInteger('bedrooms')->nullable();
            $table->unsignedTinyInteger('bathrooms')->nullable();
            $table->decimal('area_sqm', 10, 2)->nullable();
            $table->string('rent_period')->nullable();
            $table->boolean('available')->nullable();
            $table->string('type')->nullable();
            $table->string('volume')->nullable();
            $table->string('region')->nullable()->index();
            $table->decimal('alcohol_content', 5, 2)->nullable();
            $table->string('created_by', 24)->nullable();
            $table->string('updated_by', 24)->nullable();
            $table->string('deleted_by', 24)->nullable();
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['category', 'price']);
            $table->index(['category', 'rating']);
            $table->index(['is_active', 'is_featured', 'created_at']);
            $table->index(['is_active', 'in_stock', 'price']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_products');
    }
};