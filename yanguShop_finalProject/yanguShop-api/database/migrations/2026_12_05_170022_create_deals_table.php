<?php
/*
This migration creates or updates discounted product deals.
AI contribution: 21%; Personal effort: 79%.
I asked AI to review how this file supports discounted product deals.
The key lesson was to verify discounted product deals instead of trusting assumptions.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_deals', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('product_id', 24);
            $table->decimal('original_price', 12, 2);
            $table->decimal('deal_price', 12, 2);
            $table->smallInteger('discount_percentage')->default(0);
            $table->timestamp('start_date');
            $table->timestamp('end_date');
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('max_quantity')->nullable();
            $table->unsignedInteger('sold_quantity')->default(0);
            $table->integer('order')->default(0);
            $table->timestamps();

            $table->index(['is_active', 'start_date', 'end_date', 'order']);
            $table->foreign('product_id')->references('id')->on('fnl_products')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_deals');
    }
};