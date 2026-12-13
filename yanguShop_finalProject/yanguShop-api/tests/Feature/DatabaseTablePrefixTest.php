<?php
/*
This test checks the fn_ prefix on every database table.
AI contribution: 66%; Personal effort: 34%.
I used AI to check edge cases around the fn_ prefix on every database table.
This file taught me why clear rules matter when working with the fn_ prefix on every database table.
*/

namespace Tests\Feature;

use Illuminate\Support\Facades\Schema;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DatabaseTablePrefixTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_database_tables_use_the_fn_prefix(): void
    {
        $tables = Schema::getTableListing(null, false);

        $this->assertNotEmpty($tables);
        foreach ($tables as $table) {
            $this->assertStringStartsWith('fn_', $table);
        }
    }

    public function test_schema_index_and_constraint_names_fit_mysql_limit(): void
    {
        $schema = file_get_contents(database_path('schema.sql'));

        preg_match_all('/(?:UNIQUE\s+)?KEY\s+`([^`]+)`|CONSTRAINT\s+`([^`]+)`/i', $schema, $matches, PREG_SET_ORDER);
        $names = array_map(
            static fn (array $match): string => $match[1] !== '' ? $match[1] : $match[2],
            $matches
        );
        $tooLong = array_values(array_filter($names, static fn (string $name): bool => strlen($name) > 64));

        $this->assertSame([], $tooLong, 'MySQL index and constraint names must not exceed 64 characters.');
    }
}
