<?php
/*
This test checks exchange rates, city filters, and payment currency.
AI contribution: 59%; Personal effort: 41%.
AI helped me make the purpose of exchange rates, city filters, and payment currency clearer.
I learned to keep exchange rates, city filters, and payment currency easy to test and maintain.
*/

namespace Tests\Feature;

use App\Core\Config\ServerConfig;
use App\Models\ExchangeRate;
use App\Models\Location;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\ExchangeRateService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CurrencyLocationTest extends TestCase
{
    use RefreshDatabase;

    private function rate(float $rate): void
    {
        app(ExchangeRateService::class)->record($rate, 'test');
    }

    private function order(array $items, string $currency, array $extra = []): array
    {
        return array_merge([
            'items' => array_map(fn ($p) => ['product' => $p->id, 'qty' => 2], $items),
            'shippingAddress' => ['name' => 'A', 'email' => 'a@example.com', 'phone' => '+243990000000', 'address' => 'Av. Mobutu'],
            'currency' => $currency,
        ], $extra);
    }

    public function test_orders_keep_their_currency_and_convert_only_with_an_accepted_rate(): void
    {
        $this->rate(2800);
        $customer = User::factory()->create(['role' => 'customer']);
        $usd = Product::create(['name' => 'Phone case', 'price' => 10, 'currency' => 'USD', 'category' => 'Phones', 'stock' => 20, 'is_active' => true]);
        $cdf = Product::create(['name' => 'Fufu flour', 'price' => 14000, 'currency' => 'CDF', 'category' => 'Food', 'stock' => 20, 'is_active' => true]);

        // Same currency: no conversion, no rate recorded.
        $this->actingAs($customer)->postJson('/api/orders', $this->order([$usd], 'USD'))
            ->assertCreated()
            ->assertJsonPath('currency', 'USD')
            ->assertJsonPath('total', 20)
            ->assertJsonPath('exchangeRate', null);

        $this->actingAs($customer)->postJson('/api/orders', $this->order([$usd, $cdf], 'USD'))
            ->assertStatus(409)
            ->assertJsonPath('code', 'EXCHANGE_RATE_CHANGED')
            ->assertJsonPath('exchangeRate.rate', 2800);

        $this->actingAs($customer)->postJson('/api/orders', $this->order([$usd, $cdf], 'USD', ['exchangeRate' => 2700]))
            ->assertStatus(409);

        $response = $this->actingAs($customer)->postJson('/api/orders', $this->order([$usd, $cdf], 'USD', ['exchangeRate' => 2800]))
            ->assertCreated()
            ->assertJsonPath('currency', 'USD')
            ->assertJsonPath('total', 30)
            ->assertJsonPath('exchangeRate.rate', 2800);
        $items = collect($response->json('items'))->keyBy('productId');
        $this->assertSame('CDF', $items[$cdf->id]['listedCurrency']);
        $this->assertEquals(14000, $items[$cdf->id]['listedPrice']);
        $this->assertEquals(5, $items[$cdf->id]['price']);

        $this->actingAs($customer)->postJson('/api/orders', $this->order([$usd], 'CDF', ['exchangeRate' => 2800]))
            ->assertCreated()->assertJsonPath('currency', 'CDF')->assertJsonPath('total', 56000);

        $this->actingAs($customer)->postJson('/api/orders', $this->order([$usd], 'EUR'))->assertUnprocessable();
    }

    public function test_conversion_is_refused_when_the_rate_is_too_old(): void
    {
        ExchangeRate::query()->update(['fetched_at' => now()->subDays(10)]);
        Cache::flush();
        $customer = User::factory()->create(['role' => 'customer']);
        $cdf = Product::create(['name' => 'Rice', 'price' => 5000, 'currency' => 'CDF', 'category' => 'Food', 'stock' => 5, 'is_active' => true]);
        $rate = app(ExchangeRateService::class)->current()->rate;

        $this->actingAs($customer)->postJson('/api/orders', $this->order([$cdf], 'USD', ['exchangeRate' => $rate]))->assertStatus(409);
        $this->actingAs($customer)->postJson('/api/orders', $this->order([$cdf], 'CDF'))->assertCreated();
    }

    public function test_payment_uses_the_order_currency_and_dashboard_never_mixes_currencies(): void
    {
        config(['services.paystack.secret_key' => null]);
        $admin = User::factory()->create(['role' => 'admin']);
        $customer = User::factory()->create(['role' => 'customer']);
        foreach ([['USD', 50], ['CDF', 100000], ['USD', 25]] as [$currency, $total]) {
            Order::create(['user_id' => $customer->id, 'items' => [], 'subtotal' => $total, 'total' => $total, 'currency' => $currency,
                'shipping_address' => [], 'payment_status' => 'paid', 'status' => 'delivered']);
        }

        $this->actingAs($admin)->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('revenueByCurrency.USD.revenue', 75)
            ->assertJsonPath('revenueByCurrency.CDF.revenue', 100000)
            ->assertJsonMissingPath('stats.totalRevenue');
        $this->actingAs($admin)->getJson('/api/orders/stats')
            ->assertJsonPath('revenueByCurrency.USD', 75)
            ->assertJsonPath('revenueByCurrency.CDF', 100000);

        $order = Order::where('currency', 'CDF')->first();
        $order->update(['payment_status' => 'pending', 'user_id' => $customer->id]);
        $this->actingAs($customer)->postJson('/api/payments/initiate', ['order' => $order->id, 'amount' => 100000, 'currency' => 'USD'])
            ->assertStatus(503);
    }

    public function test_mobile_payment_uses_the_paystack_mobile_money_channel(): void
    {
        config([
            'services.paystack.secret_key' => 'test-secret',
            'services.paystack.usd_to_ghs_rate' => 12.5,
        ]);
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.example.test/payment'],
            ], 200),
        ]);
        $customer = User::factory()->create(['role' => 'customer']);
        $order = Order::create([
            'user_id' => $customer->id,
            'items' => [],
            'subtotal' => 100,
            'total' => 100,
            'currency' => 'USD',
            'shipping_address' => ['phone' => '+243990000000'],
            'payment_method' => ['type' => 'card'],
        ]);

        $this->actingAs($customer)->postJson('/api/payments/initiate', [
            'order' => $order->id,
            'amount' => 100,
            'currency' => 'USD',
            'method' => 'mobile',
            'phone' => '+243991234567',
        ])->assertOk()
            ->assertJsonPath('checkoutUrl', 'https://checkout.example.test/payment');

        Http::assertSent(fn ($request) => $request->url() === 'https://api.paystack.co/transaction/initialize'
            && $request['channels'] === ['mobile_money']);
        $this->assertSame('mobile', $order->refresh()->payment_method['type']);
    }

    public function test_admin_sets_exchange_rate_and_public_endpoint_reports_source_and_time(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Finance']);
        $customer = User::factory()->create(['role' => 'customer']);

        $this->actingAs($customer)->postJson('/api/admin/exchange-rates', ['rate' => 2900])->assertForbidden();
        $this->actingAs($admin)->postJson('/api/admin/exchange-rates', ['rate' => 0])->assertUnprocessable();
        $this->actingAs($admin)->postJson('/api/admin/exchange-rates', ['rate' => 2900.5])->assertCreated();

        $this->getJson('/api/currency')
            ->assertOk()
            ->assertJsonPath('rate', 2900.5)
            ->assertJsonPath('base', 'USD')
            ->assertJsonPath('quote', 'CDF')
            ->assertJsonPath('fresh', true)
            ->assertJsonPath('supported', ['CDF', 'USD']);
        $this->assertStringContainsString('Finance', $this->getJson('/api/currency')->json('source'));
    }

    public function test_products_are_assigned_to_cities_and_listed_by_availability(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $goma = Location::where('slug', 'goma')->first();
        $lubumbashi = Location::where('slug', 'lubumbashi')->first();

        $gomaOnly = $this->actingAs($admin)->postJson('/api/products', [
            'name' => 'Goma coffee', 'price' => 8, 'currency' => 'USD', 'category' => 'Food', 'stock' => 5,
            'locations' => [$goma->id], 'image' => 'https://example.com/coffee.jpg',
        ])->assertCreated()->assertJsonPath('locations.0.slug', 'goma')->json('_id');
        $this->actingAs($admin)->post('/api/products', [
            'name' => 'Copper bracelet', 'price' => 20000, 'currency' => 'CDF', 'category' => 'Jewellery', 'stock' => 5,
            'locations' => json_encode([$lubumbashi->id]), 'image' => 'https://example.com/bracelet.jpg',
        ], ['Accept' => 'application/json'])->assertCreated();
        Product::create(['name' => 'Unassigned', 'price' => 1, 'currency' => 'USD', 'category' => 'Misc', 'stock' => 1, 'is_active' => true]);

        $this->app['auth']->forgetGuards();
        $list = $this->getJson('/api/products?location=goma&limit=10')->assertOk();
        $this->assertSame(['Goma coffee', 'Unassigned', 'Copper bracelet'], array_column($list->json('data'), 'name'));
        $this->assertSame(['available', 'unconfirmed', 'unavailable'], array_column($list->json('data'), 'availability'));
        $this->getJson('/api/products?location=goma&onlyAvailable=1')->assertJsonPath('pagination.total', 1);

        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer)->postJson('/api/orders', $this->order([Product::find($gomaOnly)], 'USD', ['location' => 'lubumbashi']))
            ->assertUnprocessable();
        $this->actingAs($customer)->postJson('/api/orders', $this->order([Product::find($gomaOnly)], 'USD', ['location' => 'goma']))
            ->assertCreated()->assertJsonPath('locationId', $goma->id);

        $this->getJson('/api/products?minPrice=8.5&maxPrice=9&priceCurrency=USD')->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('data.0.name', 'Copper bracelet');
    }

    public function test_apartments_filter_by_city_and_neighbourhood_and_list_preferred_city_first(): void
    {
        $owner = User::factory()->create(['role' => 'admin']);
        $goma = Location::where('slug', 'goma')->value('id');
        $lshi = Location::where('slug', 'lubumbashi')->value('id');
        $base = ['description' => 'Nice place to live', 'location' => 'Street 1', 'size' => 50, 'bedrooms' => 2, 'bathrooms' => 1, 'status' => 'active', 'created_by' => $owner->id];
        \App\Models\Apartment::create($base + ['title' => 'Himbi flat', 'location_id' => $goma, 'neighborhood' => 'Himbi', 'price' => 300, 'currency' => 'USD']);
        \App\Models\Apartment::create($base + ['title' => 'Golf house', 'location_id' => $lshi, 'neighborhood' => 'Golf', 'price' => 1500000, 'currency' => 'CDF']);

        $this->getJson('/api/apartments?city=goma')->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.apartments.0.city.name', 'Goma')
            ->assertJsonPath('data.apartments.0.neighborhood', 'Himbi')
            ->assertJsonPath('data.apartments.0.currency', 'USD');
        $this->getJson('/api/apartments?neighborhood=golf')->assertJsonPath('data.apartments.0.title', 'Golf house');
        $this->getJson('/api/apartments?preferCity=lubumbashi')->assertJsonPath('data.apartments.0.title', 'Golf house');
        $this->getJson('/api/apartments?preferCity=goma')->assertJsonPath('data.apartments.0.title', 'Himbi flat');
        $this->getJson('/api/locations')->assertJsonPath('locations.0.slug', 'lubumbashi')->assertJsonPath('locations.1.slug', 'goma');
    }

    public function test_user_preferences_are_saved_and_returned(): void
    {
        $user = User::factory()->create(['role' => 'customer']);
        $this->actingAs($user)->patchJson('/api/auth/preferences', ['language' => 'sw', 'currency' => 'CDF', 'location' => 'goma'])
            ->assertOk()->assertJsonPath('user.preferences.language', 'sw')->assertJsonPath('user.preferences.location', 'goma');
        $this->actingAs($user)->patchJson('/api/auth/preferences', ['language' => 'de'])->assertUnprocessable();
        $this->actingAs($user)->patchJson('/api/auth/preferences', ['location' => 'kinshasa'])->assertUnprocessable();
        $this->actingAs($user)->getJson('/api/auth/me')->assertJsonPath('user.preferences.currency', 'CDF');
    }

    public function test_validation_messages_follow_the_requested_language(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $fr = $this->actingAs($admin)->postJson('/api/products', [], ['X-Locale' => 'fr'])->assertUnprocessable();
        $this->assertSame('Le champ nom est obligatoire.', $fr->json('errors.name.0'));
        $sw = $this->actingAs($admin)->postJson('/api/products', [], ['X-Locale' => 'sw'])->assertUnprocessable();
        $this->assertSame('Sehemu ya jina inahitajika.', $sw->json('errors.name.0'));
        $en = $this->actingAs($admin)->postJson('/api/products', [], ['X-Locale' => 'en'])->assertUnprocessable();
        $this->assertSame('The name field is required.', $en->json('errors.name.0'));
    }

    public function test_public_config_exposes_no_secrets(): void
    {
        config([
            'broadcasting.default' => 'pusher',
            'broadcasting.connections.pusher.key' => 'public-key',
            'broadcasting.connections.pusher.secret' => 'very-secret-value',
            'broadcasting.connections.pusher.app_id' => '12345',
            'database.connections.mysql.password' => 'db-password',
            'mail.mailers.smtp.password' => 'smtp-password',
        ]);
        $body = $this->getJson('/api/config/public')->assertOk()
            ->assertJsonPath('realtime.driver', 'pusher')
            ->assertJsonPath('realtime.key', 'public-key')
            ->assertJsonPath('defaultLocale', 'fr')
            ->getContent();
        foreach (['very-secret-value', 'db-password', 'smtp-password', '12345'] as $secret) {
            $this->assertStringNotContainsString($secret, $body);
        }
    }

    public function test_server_config_file_fills_missing_values_but_never_overrides_server_variables(): void
    {
        $dir = sys_get_temp_dir().'/ys-config-'.uniqid();
        mkdir($dir.'/backend/config', 0777, true);
        file_put_contents($dir.'/yangushop.config.php', "<?php return ['YS_TEST_FROM_FILE' => 'file', 'YS_TEST_SERVER' => 'file', 'YS_TEST_BOOL' => true];");
        putenv('YS_TEST_SERVER=server');

        $loaded = ServerConfig::load($dir.'/backend');

        $this->assertSame(realpath($dir.'/yangushop.config.php'), realpath($loaded));
        $this->assertSame('file', getenv('YS_TEST_FROM_FILE'));
        $this->assertSame('server', getenv('YS_TEST_SERVER'));
        $this->assertSame('true', getenv('YS_TEST_BOOL'));
        putenv('YS_TEST_SERVER');
        putenv('YS_TEST_FROM_FILE');
        putenv('YS_TEST_BOOL');
    }
}