<?php
/*
This test checks product search, details, stock, and access rules.
AI contribution: 50%; Personal effort: 50%.
AI helped me make the purpose of product search, details, stock, and access rules clearer.
I learned to keep product search, details, stock, and access rules easy to test and maintain.
*/

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use App\Models\Location;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_list_uses_storefront_shape_and_filters(): void
    {
        Product::create([
            'name' => 'Blue Running Shoe',
            'price' => 80,
            'original_price' => 100,
            'category' => 'Shoes',
            'stock_count' => 3,
            'is_active' => true,
        ]);
        Product::create([
            'name' => 'Phone',
            'price' => 250,
            'category' => 'Phones',
            'is_active' => true,
        ]);
        Product::create([
            'name' => 'Inactive shoe',
            'price' => 10,
            'category' => 'Shoes',
            'is_active' => false,
        ]);

        $this->getJson('/api/products?category=shoes&minPrice=50&sort=price_asc')
            ->assertOk()
            ->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('data.0.name', 'Blue Running Shoe')
            ->assertJsonPath('data.0.originalPrice', 100)
            ->assertJsonPath('data.0.stockCount', 3)
            ->assertJsonPath('data.0._id', Product::where('name', 'Blue Running Shoe')->value('id'));
    }

    public function test_featured_and_detail_endpoints_return_expected_shapes(): void
    {
        $product = Product::create([
            'name' => 'Featured item',
            'price' => 40,
            'category' => 'Accessories',
            'is_featured' => true,
        ]);

        $this->getJson('/api/products/featured?limit=1')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0._id', $product->id)
            ->assertJsonPath('0.isFeatured', true);

        $this->getJson('/api/products/'.$product->id)
            ->assertOk()
            ->assertJsonPath('product._id', $product->id)
            ->assertJsonPath('rating.average', 0)
            ->assertJsonPath('rating.distribution.5', 0);
    }

    public function test_featured_products_include_all_assigned_cities(): void
    {
        $product = Product::create([
            'name' => 'Product in two cities',
            'price' => 40,
            'category' => 'Accessories',
            'is_featured' => true,
        ]);
        $locations = Location::query()->whereIn('slug', ['goma', 'lubumbashi'])->get();
        $product->locations()->sync($locations->modelKeys());

        $this->getJson('/api/products/featured?limit=1')
            ->assertOk()
            ->assertJsonCount(2, '0.locations')
            ->assertJsonFragment(['name' => 'Goma'])
            ->assertJsonFragment(['name' => 'Lubumbashi']);
    }

    public function test_product_changes_require_authentication_and_admin_for_edits(): void
    {
        $product = Product::create([
            'name' => 'Existing item',
            'price' => 25,
            'category' => 'Accessories',
        ]);

        $this->putJson('/api/products/'.$product->id, ['name' => 'Changed'])
            ->assertUnauthorized();

        $this->actingAs(User::factory()->create(['role' => 'customer']))
            ->putJson('/api/products/'.$product->id, ['name' => 'Changed'])
            ->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'customer']))
            ->postJson('/api/products', [
                'name' => 'Customer product',
                'price' => 20,
                'category' => 'Accessories',
                'isFeatured' => '1',
                'image' => 'https://example.com/featured.jpg',
            ])
            ->assertForbidden();
    }

    public function test_admin_can_toggle_featured_product_with_form_boolean_values(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $productId = $this->actingAs($admin)
            ->postJson('/api/products', [
                'name' => 'Featured product',
                'price' => 20,
                'currency' => 'USD',
                'category' => 'Accessories',
                'isFeatured' => '1',
                'image' => 'https://example.com/featured.jpg',
            ])
            ->assertCreated()
            ->assertJsonPath('isFeatured', true)
            ->json('_id');

        $this->actingAs($admin)
            ->putJson("/api/products/{$productId}", ['isFeatured' => '0'])
            ->assertOk()
            ->assertJsonPath('isFeatured', false);

        $this->assertDatabaseHas('fn_products', [
            'id' => $productId,
            'is_featured' => false,
        ]);
    }
}