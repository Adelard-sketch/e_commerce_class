<?php
/*
This test checks localized messages behavior.
AI contribution: 70%; Personal effort: 30%.
I asked AI to review how this file supports localized messages behavior.
The key lesson was to verify localized messages behavior instead of trusting assumptions.
*/

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LocalizedMessagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_api_messages_follow_the_requested_language(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);

        $this->actingAs($customer)->withHeaders(['X-Locale' => 'fr'])
            ->getJson('/api/admin/locations')
            ->assertForbidden()
            ->assertJsonPath('message', 'Accès refusé');

        $this->actingAs($customer)->withHeaders(['X-Locale' => 'sw'])
            ->getJson('/api/admin/locations')
            ->assertForbidden()
            ->assertJsonPath('message', 'Ufikiaji umekataliwa');

        $this->actingAs($customer)->withHeaders(['X-Locale' => 'en'])
            ->getJson('/api/admin/locations')
            ->assertForbidden()
            ->assertJsonPath('message', 'Access denied');
    }

    public function test_validation_errors_default_to_french(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);

        // No X-Locale and no language preference from the browser: French is the default.
        $response = $this->actingAs($customer)->withHeaders(['Accept-Language' => ''])->postJson('/api/chats', ['message' => '']);
        $response->assertUnprocessable();
        $this->assertStringContainsString('obligatoire', (string) $response->json('message'));
    }
}