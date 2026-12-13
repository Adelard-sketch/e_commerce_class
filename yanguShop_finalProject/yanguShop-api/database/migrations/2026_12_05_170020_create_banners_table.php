<?php
/*
This migration creates or updates storefront banners.
AI contribution: 36%; Personal effort: 64%.
AI suggestions helped me keep the handling of storefront banners consistent.
A useful lesson was to test storefront banners with good and bad inputs.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_banners', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('title');
            $table->string('subtitle')->nullable();
            $table->text('description')->nullable();
            $table->text('image');
            $table->string('button_text')->default('Shop Now');
            $table->string('button_link')->default('/shop');
            $table->string('position', 10)->default('center');
            $table->boolean('is_active')->default(true);
            $table->integer('order')->default(0);
            $table->timestamp('start_date')->nullable();
            $table->timestamp('end_date')->nullable();
            $table->string('category')->nullable();
            $table->timestamps();

            $table->index(['is_active', 'order']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_banners');
    }
};