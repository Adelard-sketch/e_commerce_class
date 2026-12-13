<?php
/*
This test checks a small unit-level example.
AI contribution: 14%; Personal effort: 86%.
AI suggestions helped me keep the handling of a small unit-level example consistent.
A useful lesson was to test a small unit-level example with good and bad inputs.
*/

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_that_true_is_true(): void
    {
        $this->assertTrue(true);
    }
}