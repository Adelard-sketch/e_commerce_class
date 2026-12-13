<?php
/*
This test checks the basic API welcome response.
AI contribution: 18%; Personal effort: 82%.
With AI, I checked the expected behavior around the basic API welcome response.
I learned to keep the basic API welcome response aligned with the rest of the app.
*/

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }
}