<?php
/*
This migration creates or updates product fields and rental inquiries.
AI contribution: 22%; Personal effort: 78%.
I used AI to check edge cases around product fields and rental inquiries.
This file taught me why clear rules matter when working with product fields and rental inquiries.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('fnl_apartments', function (Blueprint $table): void {
            $table->string('type', 30)->nullable()->after('description')->index();
            $table->index(['status', 'created_at']);
        });

        Schema::create('fnl_apartment_inquiries', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('apartment_id', 24)->index();
            $table->string('user_id', 24)->nullable()->index();
            $table->string('type', 20)->default('message');
            $table->string('name', 150);
            $table->string('email');
            $table->string('phone', 40)->nullable();
            $table->text('message')->nullable();
            $table->date('preferred_date')->nullable();
            $table->string('preferred_time', 20)->nullable();
            $table->string('status', 20)->default('new')->index();
            $table->timestamps();

            $table->index(['apartment_id', 'created_at']);
            $table->foreign('apartment_id')->references('id')->on('fnl_apartments')->cascadeOnDelete();
            $table->foreign('user_id')->references('id')->on('fnl_users')->nullOnDelete();
        });

        Schema::table('fnl_products', function (Blueprint $table): void {
            $table->index(['is_active', 'created_at']);
            $table->index('name');
            $table->string('currency', 3)->default('UGX')->change();
        });

        DB::table('fnl_products')->where('currency', '!=', 'UGX')->update(['currency' => 'UGX']);
    }

    public function down(): void
    {
        Schema::table('fnl_products', function (Blueprint $table): void {
            $table->dropIndex(['is_active', 'created_at']);
            $table->dropIndex(['name']);
            $table->string('currency', 3)->default('USD')->change();
        });

        Schema::dropIfExists('fnl_apartment_inquiries');

        Schema::table('fnl_apartments', function (Blueprint $table): void {
            $table->dropIndex(['status', 'created_at']);
            $table->dropIndex(['type']);
            $table->dropColumn('type');
        });
    }
};