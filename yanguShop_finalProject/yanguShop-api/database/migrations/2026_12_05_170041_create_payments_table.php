<?php
/*
This migration creates or updates payment records.
AI contribution: 37%; Personal effort: 63%.
AI helped me make the purpose of payment records clearer.
I learned to keep payment records easy to test and maintain.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_payments', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('order_id', 24)->nullable()->index();
            $table->string('user_id', 24)->nullable()->index();
            $table->string('provider')->nullable();
            $table->string('provider_ref')->nullable()->unique();
            $table->json('provider_data')->nullable();
            $table->string('currency', 3)->default('UGX');
            $table->decimal('amount', 12, 2);
            $table->string('method')->nullable();
            $table->string('status', 30)->default('initiated')->index();
            $table->timestamps();

            $table->foreign('order_id')->references('id')->on('fnl_orders')->nullOnDelete();
            $table->foreign('user_id')->references('id')->on('fnl_users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_payments');
    }
};