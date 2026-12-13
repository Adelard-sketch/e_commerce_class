<?php
/*
This migration creates or updates product reviews and customer ratings.
AI contribution: 40%; Personal effort: 60%.
I used AI to check edge cases around product reviews and customer ratings.
This file taught me why clear rules matter when working with product reviews and customer ratings.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_reviews', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('product_id', 24)->index();
            $table->string('user_id', 24)->index();
            $table->unsignedTinyInteger('rating');
            $table->string('title')->nullable();
            $table->text('comment')->nullable();
            $table->unsignedInteger('helpful')->default(0);
            $table->boolean('verified')->default(false);
            $table->timestamps();

            $table->foreign('product_id')->references('id')->on('fnl_products')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('fnl_users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_reviews');
    }
};