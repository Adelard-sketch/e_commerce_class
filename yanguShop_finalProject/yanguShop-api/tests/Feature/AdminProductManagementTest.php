<?php
/*
This test checks admin product edits, visibility, and image uploads.
AI contribution: 62%; Personal effort: 38%.
AI suggestions helped me keep the handling of admin product edits, visibility, and image uploads consistent.
A useful lesson was to test admin product edits, visibility, and image uploads with good and bad inputs.
*/

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminProductManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_list_includes_inactive_products_with_filters_and_summary(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Product::create(['name' => 'Active phone', 'sku' => 'PH-1', 'price' => 900000, 'category' => 'Phones', 'stock' => 10]);
        Product::create(['name' => 'Hidden watch', 'price' => 150000, 'category' => 'Watches', 'stock' => 0, 'is_active' => false]);
        Product::create(['name' => 'Low shoe', 'price' => 80000, 'category' => 'Shoes', 'stock' => 2]);

        $this->actingAs($admin)->getJson('/api/admin/products')
            ->assertOk()
            ->assertJsonPath('pagination.total', 3)
            ->assertJsonPath('summary.inactive', 1)
            ->assertJsonPath('summary.outOfStock', 1)
            ->assertJsonPath('summary.lowStock', 1);

        $this->actingAs($admin)->getJson('/api/admin/products?status=inactive')
            ->assertJsonPath('pagination.total', 1)
            ->assertJsonPath('data.0.name', 'Hidden watch');
        $this->actingAs($admin)->getJson('/api/admin/products?search=PH-1')
            ->assertJsonPath('data.0.name', 'Active phone');
        $this->actingAs($admin)->getJson('/api/admin/products?stock=low')
            ->assertJsonPath('data.0.name', 'Low shoe');
        $this->actingAs($admin)->getJson('/api/admin/products?sort=price_asc')
            ->assertJsonPath('data.0.name', 'Low shoe');

        $this->actingAs(User::factory()->create(['role' => 'customer']))
            ->getJson('/api/admin/products')
            ->assertForbidden();
    }

    public function test_toggle_and_public_visibility(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $product = Product::create(['name' => 'Toggle me', 'price' => 1000, 'category' => 'Misc', 'stock' => 1]);

        $this->getJson('/api/products')->assertJsonPath('pagination.total', 1);

        $this->actingAs($admin)->patchJson("/api/products/{$product->id}/toggle")
            ->assertOk()
            ->assertJsonPath('isActive', false);

        $this->getJson('/api/products')->assertJsonPath('pagination.total', 0);
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/products/{$product->id}")->assertNotFound();
    }

    public function test_product_keeps_its_currency_and_images_upload(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->post('/api/products', [
            'name' => 'Camera',
            'price' => 1250000,
            'category' => 'Electronics',
            'stock' => 4,
            'currency' => 'cdf',
            'image' => UploadedFile::fake()->image('camera.jpg'),
            'gallery' => [UploadedFile::fake()->image('side.jpg')],
        ], ['Accept' => 'application/json'])->assertCreated();

        $response->assertJsonPath('currency', 'CDF');
        $response->assertJsonPath('price', 1250000);
        $this->assertCount(1, $response->json('images'));
        // pictures are saved in the database (ImageStore, 13 December 2026)
        $this->assertTrue(\App\Services\ImageStore::exists($response->json('image')));
        $this->assertMatchesRegularExpression('~^/media/[a-f0-9]{24}$~', $response->json('image'));

        $this->actingAs($admin)->postJson('/api/products', ['name' => 'X', 'price' => -1])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'price', 'category', 'currency']);
    }

    public function test_gallery_upload_sets_the_main_product_image_when_main_image_is_missing(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->post('/api/products', [
            'name' => 'Gallery camera',
            'price' => 1250,
            'category' => 'Electronics',
            'stock' => 4,
            'currency' => 'USD',
            'gallery' => [UploadedFile::fake()->image('camera-gallery.jpg')],
        ], ['Accept' => 'application/json'])->assertCreated();

        $image = $response->json('image');
        $this->assertIsString($image);
        $this->assertMatchesRegularExpression('~^/media/[a-f0-9]{24}$~', $image);
        $this->assertSame([$image], $response->json('images'));
        $this->assertTrue(\App\Services\ImageStore::exists($image));
    }

    public function test_delete_removes_product_and_uploaded_image(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);
        $image = '/storage/'.UploadedFile::fake()->image('x.jpg')->store('products', 'public');
        $product = Product::create(['name' => 'Delete me', 'price' => 1000, 'category' => 'Misc', 'image' => $image]);

        $this->actingAs($admin)->deleteJson("/api/products/{$product->id}")->assertOk();
        $this->assertDatabaseMissing('fn_products', ['id' => $product->id]);
        Storage::disk('public')->assertMissing(substr($image, strlen('/storage/')));
    }
}