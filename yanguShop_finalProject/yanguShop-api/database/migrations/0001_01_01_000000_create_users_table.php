<?php
/*
This migration creates or updates user accounts, password resets, and sessions.
AI contribution: 35%; Personal effort: 65%.
I asked AI to review how this file supports user accounts, password resets, and sessions.
The key lesson was to verify user accounts, password resets, and sessions instead of trusting assumptions.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('fnl_users', function (Blueprint $table) {
            $table->string('id', 24)->primary();
            $table->string('name', 100);
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->string('role', 20)->default('customer')->index();
            $table->string('phone', 40)->nullable()->index();
            $table->string('avatar')->nullable();
            $table->date('date_of_birth')->nullable();
            $table->string('age', 20)->nullable();
            $table->string('gender', 30)->nullable();
            $table->json('address')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->boolean('is_verified')->default(false)->index();
            $table->boolean('email_verified')->default(false);
            $table->boolean('phone_verified')->default(false);
            $table->string('verification_code', 10)->nullable();
            $table->timestamp('verification_expires')->nullable();
            $table->string('password_reset_token', 64)->nullable();
            $table->string('password_reset_plain', 80)->nullable();
            $table->timestamp('password_reset_expires')->nullable();
            $table->string('login_code', 10)->nullable();
            $table->timestamp('login_expires')->nullable();
            $table->boolean('two_factor_enabled')->default(false);
            $table->string('two_factor_secret')->nullable();
            $table->boolean('is_agent_approved')->default(false)->index();
            $table->string('agent_level', 20)->default('bronze');
            $table->decimal('commission', 10, 2)->default(0);
            $table->json('preferences')->nullable();
            $table->timestamp('last_login')->nullable();
            $table->unsignedInteger('login_count')->default(0);
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->json('social_logins')->nullable();
            $table->json('wishlist')->nullable();
            $table->json('cart')->nullable();
            $table->string('created_by', 24)->nullable();
            $table->string('updated_by', 24)->nullable();
            $table->string('deleted_by', 24)->nullable();
            $table->timestamp('deleted_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('fnl_password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('fnl_sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('user_id', 24)->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('fnl_users');
        Schema::dropIfExists('fnl_password_reset_tokens');
        Schema::dropIfExists('fnl_sessions');
    }
};