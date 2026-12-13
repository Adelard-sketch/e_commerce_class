<?php
/*
This test checks checkout totals, stock changes, and cancellation.
AI contribution: 45%; Personal effort: 55%.
AI helped me compare possible approaches to checkout totals, stock changes, and cancellation.
I learned that clear handling of checkout totals, stock changes, and cancellation makes changes safer.
*/

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\Promo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_order_uses_server_prices_and_reserves_stock(): void
    {
        $user = User::factory()->create();
        $product = $this->product(['price' => 100, 'stock' => 5, 'stock_count' => 5]);

        $this->actingAs($user)->postJson('/api/orders', $this->payload($product, 2))
            ->assertCreated()
            ->assertJsonPath('subtotal', 200)
            ->assertJsonPath('total', 200)
            ->assertJsonPath('items.0.price', 100)
            ->assertJsonPath('items.0.qty', 2);

        $this->assertDatabaseHas('fn_products', ['id' => $product->id, 'stock' => 3, 'stock_count' => 3]);
        $this->assertDatabaseCount('fn_orders', 1);
    }

    public function test_insufficient_stock_does_not_create_an_order_or_change_stock(): void
    {
        $user = User::factory()->create();
        $product = $this->product(['price' => 100, 'stock' => 1, 'stock_count' => 1]);

        $this->actingAs($user)->postJson('/api/orders', $this->payload($product, 2))
            ->assertUnprocessable();

        $this->assertDatabaseHas('fn_products', ['id' => $product->id, 'stock' => 1]);
        $this->assertDatabaseCount('fn_orders', 0);
    }

    public function test_promo_discount_and_usage_are_applied_atomically(): void
    {
        $user = User::factory()->create();
        $product = $this->product(['price' => 100, 'stock' => 5, 'stock_count' => 5]);
        Promo::create([
            'code' => 'SAVE20',
            'discount' => 20,
            'discount_percent' => 20,
            'discount_type' => 'percentage',
            'active' => true,
            'min_items' => 1,
            'max_uses' => 1,
            'usage_count' => 0,
        ]);
        $this->getJson('/api/promo/validate/SAVE20')
            ->assertOk()
            ->assertJsonPath('discount', 20);
        $payload = $this->payload($product);
        $payload['promoCode'] = 'SAVE20';

        $this->actingAs($user)->postJson('/api/orders', $payload)
            ->assertCreated()
            ->assertJsonPath('promoDiscount', 20)
            ->assertJsonPath('total', 80);

        $this->assertDatabaseHas('fn_promos', ['code' => 'SAVE20', 'usage_count' => 1]);
        $this->actingAs($user)->postJson('/api/orders', $payload)->assertUnprocessable();
        $this->assertDatabaseCount('fn_orders', 1);
    }

    public function test_cancelling_an_unpaid_order_restores_stock_once(): void
    {
        $user = User::factory()->create(['role' => 'admin']);
        $product = $this->product(['price' => 100, 'stock' => 5, 'stock_count' => 5]);
        $orderResponse = $this->actingAs($user)->postJson('/api/orders', $this->payload($product, 2));
        $orderId = $orderResponse->assertCreated()->json('_id');

        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'cancelled'])->assertOk();
        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'cancelled'])->assertOk();

        $this->assertDatabaseHas('fn_products', ['id' => $product->id, 'stock' => 5]);
        $this->assertSame('cancelled', Order::findOrFail($orderId)->status);
    }

    private function product(array $attributes): Product
    {
        return Product::create([
            'name' => 'Test product',
            'category' => 'Accessories',
            'price' => 100,
            'stock' => 5,
            'stock_count' => 5,
            ...$attributes,
        ]);
    }

    private function payload(Product $product, int $quantity = 1): array
    {
        return [
            'items' => [[
                'product' => $product->id,
                'qty' => $quantity,
                'price' => 1,
            ]],
            'shippingAddress' => [
                'name' => 'Test Customer',
                'email' => 'customer@example.com',
                'phone' => '+256700000000',
                'address' => 'Kampala',
            ],
            'paymentMethod' => 'card',
            'currency' => 'USD',
        ];
    }
}