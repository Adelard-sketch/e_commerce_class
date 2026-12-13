<?php
/*
This migration creates or updates the link between rental bookings and payments.
AI contribution: 40%; Personal effort: 60%.
I asked AI to review how this file supports the link between rental bookings and payments.
The key lesson was to verify the link between rental bookings and payments instead of trusting assumptions.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $paymentsTable = $this->tableName('payments');
        $rentalBookingsTable = $this->tableName('rental_bookings');

        if (! Schema::hasColumn($paymentsTable, 'rental_booking_id')) {
            Schema::table($paymentsTable, function (Blueprint $table) use ($rentalBookingsTable): void {
                $table->string('rental_booking_id', 24)->nullable()->after('order_id')->index();
                $table->foreign('rental_booking_id')->references('id')->on($rentalBookingsTable)->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        $paymentsTable = $this->tableName('payments');

        if (Schema::hasColumn($paymentsTable, 'rental_booking_id')) {
            Schema::table($paymentsTable, function (Blueprint $table): void {
                $table->dropForeign(['rental_booking_id']);
                $table->dropIndex(['rental_booking_id']);
                $table->dropColumn('rental_booking_id');
            });
        }
    }

    private function tableName(string $suffix): string
    {
        $legacy = 'fnl_'.$suffix;
        $current = 'fn_'.$suffix;
        $hasLegacy = Schema::hasTable($legacy);
        $hasCurrent = Schema::hasTable($current);

        if ($hasLegacy === $hasCurrent) {
            throw new RuntimeException("Expected exactly one of {$legacy} or {$current} to exist.");
        }

        return $hasLegacy ? $legacy : $current;
    }
};