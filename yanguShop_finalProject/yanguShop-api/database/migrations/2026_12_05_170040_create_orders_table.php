<?php
/*
This migration creates or updates customer orders and item totals.
AI contribution: 40%; Personal effort: 60%.
I used AI to identify where customer orders and item totals needs careful handling.
This work showed me why customer orders and item totals needs careful checks.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_orders', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('order_number')->unique();
            $table->string('user_id', 24)->index();
            $table->json('guest_info')->nullable();
            $table->json('items');
            $table->decimal('subtotal', 12, 2);
            $table->decimal('tax', 12, 2)->default(0);
            $table->decimal('tax_rate', 6, 3)->default(0);
            $table->decimal('shipping', 12, 2)->default(0);
            $table->decimal('discount', 12, 2)->default(0);
            $table->decimal('total', 12, 2);
            $table->string('currency', 3)->default('UGX');
            $table->string('promo_code')->nullable()->index();
            $table->decimal('promo_discount', 12, 2)->default(0);
            $table->string('status', 20)->default('pending')->index();
            $table->string('payment_status', 30)->default('pending')->index();
            $table->string('fulfillment_status', 20)->default('unfulfilled');
            $table->json('shipping_address');
            $table->json('billing_address')->nullable();
            $table->json('shipping_method')->nullable();
            $table->string('tracking_number')->nullable();
            $table->string('carrier')->nullable();
            $table->json('payment_method')->nullable();
            $table->string('payment_intent_id')->nullable();
            $table->string('transaction_id')->nullable();
            $table->string('shop_id', 24)->nullable()->index();
            $table->timestamp('order_date')->nullable()->index();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('shipped_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('customer_notes', 1000)->nullable();
            $table->string('internal_notes', 1000)->nullable();
            $table->json('status_history')->nullable();
            $table->string('source', 20)->default('web');
            $table->string('referrer')->nullable();
            $table->string('utm_source')->nullable();
            $table->string('utm_medium')->nullable();
            $table->string('utm_campaign')->nullable();
            $table->string('created_by', 24)->nullable();
            $table->string('updated_by', 24)->nullable();
            $table->string('cancelled_by', 24)->nullable();
            $table->string('cancellation_reason')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'created_at']);
            $table->index(['status', 'created_at']);
            $table->index(['payment_status', 'status']);
            $table->index(['shop_id', 'created_at']);
            $table->foreign('user_id')->references('id')->on('fnl_users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_orders');
    }
};