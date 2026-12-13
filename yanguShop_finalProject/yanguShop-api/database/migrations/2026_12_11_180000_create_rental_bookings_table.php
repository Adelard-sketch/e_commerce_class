<?php
/*
This migration creates or updates rental requests and payout tracking.
AI contribution: 37%; Personal effort: 63%.
With AI, I checked the expected behavior around rental requests and payout tracking.
I learned to keep rental requests and payout tracking aligned with the rest of the app.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_rental_bookings', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('apartment_id', 24)->nullable()->index();
            $table->string('apartment_title');
            $table->string('tenant_user_id', 24)->nullable()->index();
            $table->string('tenant_name', 150);
            $table->string('tenant_email');
            $table->string('tenant_phone', 40)->nullable();
            $table->string('assigned_agent_id', 24)->nullable()->index();
            $table->decimal('rent_amount', 12, 2);
            $table->string('currency', 3);
            $table->decimal('commission_rate', 6, 3)->default(5);
            $table->decimal('commission_amount', 12, 2);
            $table->decimal('landlord_amount', 12, 2);
            $table->boolean('tour_required')->default(false);
            $table->string('tour_status', 20)->default('not_requested');
            $table->date('preferred_date')->nullable();
            $table->string('preferred_time', 20)->nullable();
            $table->date('tour_date')->nullable();
            $table->string('tour_time', 20)->nullable();
            $table->text('message')->nullable();
            $table->string('status', 20)->default('requested')->index();
            $table->timestamp('confirmed_at')->nullable();
            $table->string('confirmed_by', 24)->nullable();
            $table->string('payout_status', 20)->default('not_due');
            $table->string('payout_reference', 120)->nullable();
            $table->text('payout_note')->nullable();
            $table->timestamp('payout_at')->nullable();
            $table->string('payout_by', 24)->nullable();
            $table->timestamps();

            $table->index(['tenant_user_id', 'status', 'created_at']);
            $table->index(['assigned_agent_id', 'tour_status', 'created_at'], 'fn_rental_bookings_agent_tour_created_idx');
            $table->foreign('apartment_id')->references('id')->on('fnl_apartments')->nullOnDelete();
            $table->foreign('tenant_user_id')->references('id')->on('fnl_users')->nullOnDelete();
            $table->foreign('assigned_agent_id')->references('id')->on('fnl_agents')->nullOnDelete();
            $table->foreign('confirmed_by')->references('id')->on('fnl_users')->nullOnDelete();
            $table->foreign('payout_by')->references('id')->on('fnl_users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_rental_bookings');
    }
};