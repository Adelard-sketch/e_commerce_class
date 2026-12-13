<?php
/*
This migration creates or updates shops, agents, rentals, chats, and notices.
AI contribution: 43%; Personal effort: 57%.
AI helped me review the main rules behind shops, agents, rentals, chats, and notices.
I learned to check shops, agents, rentals, chats, and notices before relying on its result.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fnl_shops', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('name');
            $table->string('owner_id', 24)->index();
            $table->text('description')->nullable();
            $table->string('location')->nullable();
            $table->timestamps();

            $table->foreign('owner_id')->references('id')->on('fnl_users')->cascadeOnDelete();
        });

        Schema::create('fnl_agents', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('name');
            $table->string('user_id', 24)->nullable()->unique();
            $table->string('email')->unique();
            $table->string('phone');
            $table->string('whatsapp')->nullable();
            $table->string('address')->nullable();
            $table->string('city')->nullable();
            $table->string('state')->nullable();
            $table->string('bank_account')->nullable();
            $table->string('bank_code')->nullable();
            $table->string('business_name')->nullable();
            $table->string('business_registration')->nullable();
            $table->string('national_id')->nullable();
            $table->string('profile_image')->nullable();
            $table->string('occupation')->nullable();
            $table->json('social_links')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->string('approved_by', 24)->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->text('rejection_reason')->nullable();
            $table->boolean('active')->default(false)->index();
            $table->decimal('commission_rate', 8, 4)->default(1);
            $table->unsignedInteger('total_orders')->default(0);
            $table->decimal('total_revenue', 12, 2)->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('fnl_users')->nullOnDelete();
            $table->foreign('approved_by')->references('id')->on('fnl_users')->nullOnDelete();
        });

        Schema::create('fnl_apartments', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('title');
            $table->text('description');
            $table->string('location')->index();
            $table->decimal('price', 12, 2);
            $table->decimal('size', 12, 2);
            $table->unsignedTinyInteger('bedrooms')->index();
            $table->unsignedTinyInteger('bathrooms');
            $table->integer('floor')->nullable();
            $table->json('images');
            $table->json('amenities')->nullable();
            $table->string('available', 20)->default('now');
            $table->timestamp('available_date')->nullable();
            $table->json('landlord');
            $table->boolean('featured')->default(false)->index();
            $table->string('status', 20)->default('active')->index();
            $table->string('created_by', 24);
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('contact_count')->default(0);
            $table->timestamps();

            $table->index(['location', 'price', 'bedrooms', 'status']);
            $table->index(['featured', 'created_at']);
            $table->foreign('created_by')->references('id')->on('fnl_users')->cascadeOnDelete();
        });

        Schema::create('fnl_chats', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('user_id', 24)->nullable()->index();
            $table->json('guest')->nullable();
            $table->json('messages')->nullable();
            $table->string('subject');
            $table->string('category', 20)->default('general');
            $table->string('status', 20)->default('open')->index();
            $table->string('assigned_agent_id', 24)->nullable()->index();
            $table->string('priority', 20)->default('medium');
            $table->timestamp('last_message')->nullable();
            $table->json('charts')->nullable();
            $table->boolean('has_chart_response')->default(false);
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('fnl_users')->nullOnDelete();
            $table->foreign('assigned_agent_id')->references('id')->on('fnl_users')->nullOnDelete();
        });

        Schema::create('fnl_notifications', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('user_id', 24)->nullable()->index();
            $table->text('message')->nullable();
            $table->boolean('read')->default(false)->index();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('fnl_users')->cascadeOnDelete();
        });

        Schema::create('fnl_visits', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('path')->nullable();
            $table->string('ip', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->string('country')->nullable();
            $table->timestamps();

            $table->index(['created_at', 'path']);
        });

        Schema::create('fnl_twilio_messages', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('sid')->nullable()->unique();
            $table->string('from')->nullable();
            $table->string('to')->nullable();
            $table->text('body')->nullable();
            $table->string('status')->nullable();
            $table->string('direction', 20)->default('outbound');
            $table->integer('error_code')->nullable();
            $table->json('raw')->nullable();
            $table->timestamps();

            $table->index(['direction', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fnl_twilio_messages');
        Schema::dropIfExists('fnl_visits');
        Schema::dropIfExists('fnl_notifications');
        Schema::dropIfExists('fnl_chats');
        Schema::dropIfExists('fnl_apartments');
        Schema::dropIfExists('fnl_agents');
        Schema::dropIfExists('fnl_shops');
    }
};