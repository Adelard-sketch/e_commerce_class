<?php
/*
This test checks deal listings and assigned cities.
AI contribution: 71%; Personal effort: 29%.
AI suggestions helped me keep the handling of deal listings and assigned cities consistent.
A useful lesson was to test deal listings and assigned cities with good and bad inputs.
*/

namespace Tests\Feature;

use App\Models\Deal;
use App\Models\Location;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DealApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_deals_include_all_cities_assigned_to_the_product(): void
    {
        $product = Product::create([
            'name' => 'Two-city deal product',
            'price' => 80,
            'category' => 'Accessories',
            'is_active' => true,
        ]);
        $locations = Location::query()->whereIn('slug', ['goma', 'lubumbashi'])->get();
        $product->locations()->sync($locations->modelKeys());

        Deal::create([
            'title' => 'Two-city deal',
            'product_id' => $product->id,
            'original_price' => 100,
            'deal_price' => 80,
            'start_date' => now()->subDay(),
            'end_date' => now()->addDay(),
            'is_active' => true,
        ]);

        $this->getJson('/api/deals?active=true')
            ->assertOk()
            ->assertJsonCount(2, 'data.0.product.locations')
            ->assertJsonFragment(['name' => 'Goma'])
            ->assertJsonFragment(['name' => 'Lubumbashi']);
    }
}