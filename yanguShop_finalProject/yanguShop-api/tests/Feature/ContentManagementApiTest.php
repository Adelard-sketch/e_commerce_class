<?php
/*
This test checks public banners, category displays, and deals.
AI contribution: 73%; Personal effort: 27%.
I used AI to identify where public banners, category displays, and deals needs careful handling.
This work showed me why public banners, category displays, and deals needs careful checks.
*/

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ContentManagementApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_banner_and_showcase_routes_keep_the_api_response_envelope(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->postJson('/api/banners', [
                'title' => 'Seasonal banner',
                'image' => 'https://example.test/banner.jpg',
            ])->assertCreated();

        $this->actingAs(User::factory()->create(['role' => 'admin']))
            ->postJson('/api/category-showcases', [
                'title' => 'Shoes',
                'description' => 'Browse shoes',
                'image' => 'https://example.test/shoes.jpg',
                'category' => 'Shoes',
                'span' => 2,
            ])->assertCreated();

        $this->getJson('/api/banners?active=true')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.0.title', 'Seasonal banner')
            ->assertJsonPath('data.0.isActive', true);

        $this->getJson('/api/category-showcases?active=true')
            ->assertOk()
            ->assertJsonPath('data.0.category', 'Shoes')
            ->assertJsonPath('data.0.span', 2);
    }

    public function test_deals_include_product_and_calculated_fields(): void
    {
        $product = Product::create([
            'name' => 'Deal product',
            'price' => 80,
            'category' => 'Accessories',
        ]);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->postJson('/api/deals', [
            'title' => 'Limited offer',
            'product' => $product->id,
            'originalPrice' => 100,
            'dealPrice' => 75,
            'endDate' => now()->addDay()->toISOString(),
        ])->assertCreated()
            ->assertJsonPath('data.discountPercentage', 25)
            ->assertJsonPath('data.remainingQuantity', null)
            ->assertJsonPath('data.product._id', $product->id);

        $this->getJson('/api/deals?active=true')
            ->assertOk()
            ->assertJsonPath('data.0.title', 'Limited offer')
            ->assertJsonPath('data.0.status', 'active');
    }
}