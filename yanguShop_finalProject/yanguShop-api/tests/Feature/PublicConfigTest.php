<?php
/*
This test checks public settings without private keys.
AI contribution: 44%; Personal effort: 56%.
AI helped me review the main rules behind public settings without private keys.
I learned to check public settings without private keys before relying on its result.
*/

namespace Tests\Feature;

use Tests\TestCase;

class PublicConfigTest extends TestCase
{
    public function test_public_config_exposes_only_configured_paystack_channels_without_secrets(): void
    {
        config([
            'broadcasting.default' => 'pusher',
            'broadcasting.connections.pusher.key' => 'public-key',
            'broadcasting.connections.pusher.secret' => 'very-secret-value',
            'broadcasting.connections.pusher.options.cluster' => 'eu',
            'services.paystack.secret_key' => 'sk_test_secret',
            'services.paystack.payment_channels' => 'card',
        ]);

        $response = $this->getJson('/api/config/public')->assertOk()
            ->assertJsonPath('defaultLocale', 'fr')
            ->assertJsonPath('realtime.driver', 'pusher')
            ->assertJsonPath('realtime.key', 'public-key')
            ->assertJsonPath('paymentMethods', ['card']);
        $this->assertArrayNotHasKey('mobileMoneyNetworks', $response->json());

        $body = $response->getContent();
        $this->assertStringNotContainsString('very-secret-value', $body);
        $this->assertStringNotContainsString('sk_test_secret', $body);

        config(['services.paystack.payment_channels' => 'mobile_money']);
        $this->getJson('/api/config/public')->assertJsonPath('paymentMethods', ['mobile']);

        config(['services.paystack.payment_channels' => 'card,mobile_money']);
        $this->getJson('/api/config/public')->assertJsonPath('paymentMethods', ['card', 'mobile']);
    }
}