<?php
/*
This migration creates or updates minimum rent terms and months paid.
AI contribution: 30%; Personal effort: 70%.
AI helped me compare possible approaches to minimum rent terms and months paid.
I learned that clear handling of minimum rent terms and months paid makes changes safer.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $apartmentsTable = $this->tableName('apartments');
        $rentalBookingsTable = $this->tableName('rental_bookings');
        $paymentsTable = $this->tableName('payments');

        if (! Schema::hasColumn($apartmentsTable, 'minimum_rental_months')) {
            Schema::table($apartmentsTable, function (Blueprint $table): void {
                $table->unsignedTinyInteger('minimum_rental_months')->default(1);
            });
        }

        if (! Schema::hasColumn($rentalBookingsTable, 'minimum_rental_months')) {
            Schema::table($rentalBookingsTable, function (Blueprint $table): void {
                $table->unsignedTinyInteger('minimum_rental_months')->default(1);
            });
        }

        if (! Schema::hasColumn($rentalBookingsTable, 'paid_months')) {
            Schema::table($rentalBookingsTable, function (Blueprint $table): void {
                $table->unsignedTinyInteger('paid_months')->default(0);
            });
        }

        if (! Schema::hasColumn($paymentsTable, 'rental_months')) {
            Schema::table($paymentsTable, function (Blueprint $table): void {
                $table->unsignedTinyInteger('rental_months')->nullable();
            });
        }
    }

    public function down(): void
    {
        $paymentsTable = $this->tableName('payments');
        $rentalBookingsTable = $this->tableName('rental_bookings');
        $apartmentsTable = $this->tableName('apartments');

        if (Schema::hasColumn($paymentsTable, 'rental_months')) {
            Schema::table($paymentsTable, function (Blueprint $table): void {
                $table->dropColumn('rental_months');
            });
        }

        $rentalBookingColumns = array_values(array_filter(
            ['minimum_rental_months', 'paid_months'],
            static fn (string $column): bool => Schema::hasColumn($rentalBookingsTable, $column),
        ));
        if ($rentalBookingColumns !== []) {
            Schema::table($rentalBookingsTable, function (Blueprint $table) use ($rentalBookingColumns): void {
                $table->dropColumn($rentalBookingColumns);
            });
        }

        if (Schema::hasColumn($apartmentsTable, 'minimum_rental_months')) {
            Schema::table($apartmentsTable, function (Blueprint $table): void {
                $table->dropColumn('minimum_rental_months');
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