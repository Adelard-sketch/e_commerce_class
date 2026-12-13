<?php
/*
This migration creates or updates the in-place rename from fnl_ to fn_ tables.
AI contribution: 74%; Personal effort: 26%.
I used AI to identify where the in-place rename from fnl_ to fn_ tables needs careful handling.
This work showed me why the in-place rename from fnl_ to fn_ tables needs careful checks.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (Schema::getTableListing(null, false) as $table) {
            if (! str_starts_with($table, 'fnl_') || $table === 'fnl_migrations') {
                continue;
            }

            $target = 'fn_'.substr($table, 4);
            if (Schema::hasTable($target)) {
                throw new RuntimeException("Cannot rename {$table}: {$target} already exists.");
            }

            Schema::rename($table, $target);
        }
    }

    public function down(): void
    {
        foreach (Schema::getTableListing(null, false) as $table) {
            if (! str_starts_with($table, 'fn_') || $table === 'fn_migrations') {
                continue;
            }

            $target = 'fnl_'.substr($table, 3);
            if (Schema::hasTable($target)) {
                throw new RuntimeException("Cannot rename {$table}: {$target} already exists.");
            }

            Schema::rename($table, $target);
        }
    }
};
