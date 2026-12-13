<?php
/*
This migration creates or updates promo codes and discount limits.
AI contribution: 33%; Personal effort: 67%.
AI helped me compare possible approaches to promo codes and discount limits.
I learned that clear handling of promo codes and discount limits makes changes safer.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_promos', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('code')->unique();
            $table->text('description')->nullable();
            $table->decimal('discount', 12, 2)->default(0);
            $table->string('discount_type', 20)->default('percentage');
            $table->decimal('discount_percent', 8, 2)->default(0);
            $table->string('agent_id', 24)->nullable()->index();
            $table->string('created_by', 24)->nullable();
            $table->boolean('active')->default(true)->index();
            $table->boolean('first_time_customers_only')->default(false);
            $table->unsignedInteger('min_items')->default(1);
            $table->integer('max_uses')->default(-1);
            $table->unsignedInteger('usage_count')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->string('assigned_to_agent', 24)->nullable()->index();
            $table->timestamps();

            $table->index(['active', 'starts_at', 'ends_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_promos');
    }
};