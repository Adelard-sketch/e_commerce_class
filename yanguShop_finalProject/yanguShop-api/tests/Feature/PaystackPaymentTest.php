<?php
/*
This test checks Paystack card and mobile-money payment flows.
AI contribution: 60%; Personal effort: 40%.
I used AI to identify where Paystack card and mobile-money payment flows needs careful handling.
This work showed me why Paystack card and mobile-money payment flows needs careful checks.
*/

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Services\ExchangeRateService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class PaystackPaymentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.paystack.secret_key' => 'sk_test_example',
            'services.paystack.usd_to_ghs_rate' => 12.5,
        ]);
    }

    public function test_cdf_order_is_charged_in_ghs_and_saved_in_its_original_currency(): void
    {
        app(ExchangeRateService::class)->record(2500, 'test');
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/example'],
            ]),
        ]);
        $customer = User::factory()->create(['role' => 'customer']);
        $order = $this->createOrder($customer, 'CDF', 25000);

        $response = $this->actingAs($customer)->postJson('/api/payments/initiate', [
            'order' => $order->id,
            'amount' => 25000,
            'currency' => 'CDF',
            'redirectUrl' => 'https://shop.example.test/payment/complete',
        ])->assertOk()
            ->assertJsonPath('checkoutUrl', 'https://checkout.paystack.com/example');

        Http::assertSent(fn ($request) => $request->url() === 'https://api.paystack.co/transaction/initialize'
            && $request['amount'] === 12500
            && $request['currency'] === 'GHS'
            && $request['email'] === $customer->email);

        $payment = Payment::findOrFail($response->json('paymentId'));
        $this->assertSame('CDF', $payment->currency);
        $this->assertEquals(25000, $payment->amount);
        $this->assertSame(12500, $payment->provider_data['paystack']['amount_minor']);
        $this->assertSame('GHS', $payment->provider_data['paystack']['currency']);

        Http::fake([
            'api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => [
                    'status' => 'success',
                    'reference' => $payment->provider_ref,
                    'amount' => 12500,
                    'currency' => 'GHS',
                ],
            ]),
        ]);
        $this->actingAs($customer)->getJson('/api/payments/'.$payment->id.'/status')
            ->assertOk()
            ->assertJsonPath('status', 'paid');
        $this->assertSame('paid', $order->refresh()->payment_status);
    }

    public function test_usd_order_is_converted_using_the_configured_ghs_rate(): void
    {
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/example'],
            ]),
        ]);
        $customer = User::factory()->create(['role' => 'customer']);
        $order = $this->createOrder($customer, 'USD', 10);

        $this->actingAs($customer)->postJson('/api/payments/initiate', [
            'order' => $order->id,
            'amount' => 10,
            'currency' => 'USD',
        ])->assertOk();

        Http::assertSent(fn ($request) => $request->url() === 'https://api.paystack.co/transaction/initialize'
            && $request['amount'] === 12500
            && $request['currency'] === 'GHS');
    }

    public function test_mobile_money_order_uses_the_paystack_mobile_money_channel(): void
    {
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/example'],
            ]),
        ]);
        $customer = User::factory()->create(['role' => 'customer']);
        $order = $this->createOrder($customer, 'USD', 10);

        $this->actingAs($customer)->postJson('/api/payments/initiate', [
            'order' => $order->id,
            'amount' => 10,
            'currency' => 'USD',
            'method' => 'mobile',
        ])->assertOk()
            ->assertJsonPath('checkoutUrl', 'https://checkout.paystack.com/example');

        Http::assertSent(fn ($request) => $request->url() === 'https://api.paystack.co/transaction/initialize'
            && $request['amount'] === 12500
            && $request['currency'] === 'GHS'
            && $request['channels'] === ['mobile_money']);
    }

    public function test_mobile_money_is_rejected_when_the_paystack_channel_is_disabled(): void
    {
        config(['services.paystack.payment_channels' => 'card']);
        Http::fake();
        $customer = User::factory()->create(['role' => 'customer']);
        $order = $this->createOrder($customer, 'USD', 10);

        $this->actingAs($customer)->postJson('/api/payments/initiate', [
            'order' => $order->id,
            'amount' => 10,
            'currency' => 'USD',
            'method' => 'mobile',
        ])->assertServiceUnavailable()
            ->assertJsonPath('message', 'Mobile money is not configured');

        $this->assertDatabaseCount('fn_payments', 0);
        Http::assertNothingSent();
    }

    private function createOrder(User $customer, string $currency, float $total): Order
    {
        return Order::create([
            'user_id' => $customer->id,
            'items' => [],
            'subtotal' => $total,
            'total' => $total,
            'currency' => $currency,
            'shipping_address' => ['email' => $customer->email],
            'payment_status' => 'pending',
            'status' => 'pending',
        ]);
    }
}