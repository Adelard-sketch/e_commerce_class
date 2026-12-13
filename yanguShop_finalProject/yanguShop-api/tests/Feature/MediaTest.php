<?php
/*
This test checks that uploaded pictures are saved in the database and shown from /media/<id>, that the
storage folder is used only as a backup, that lost pictures show a "No picture yet" image, and that the
picture health check answers admins only.
AI contribution: 100%; Personal effort: 0%.
Written with Claude (Anthropic) on 13 December 2026 with the picture fix.
*/

namespace Tests\Feature;

use App\Models\Banner;
use App\Models\Product;
use App\Models\User;
use App\Services\ImageStore;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MediaTest extends TestCase
{
    use RefreshDatabase;

    private function createProduct(User $admin): \Illuminate\Testing\TestResponse
    {
        return $this->actingAs($admin)->post('/api/products', [
            'name' => 'Denim jacket',
            'price' => 25,
            'currency' => 'USD',
            'category' => "Men's Fashion",
            'stock' => 3,
            'image' => UploadedFile::fake()->image('jacket.jpg', 300, 300),
            'gallery' => [UploadedFile::fake()->image('back.png', 200, 200)],
        ], ['Accept' => 'application/json']);
    }

    /** Replaces fn_media with a table the pictures cannot be written to. */
    private function breakPicturesTable(): void
    {
        Schema::dropIfExists(ImageStore::TABLE);
        Schema::create(ImageStore::TABLE, static function (Blueprint $table): void {
            $table->string('id', 24)->primary();
        });
    }

    public function test_uploaded_picture_is_saved_in_the_database_and_served_from_media(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);

        $image = $this->createProduct($admin)->assertCreated()->json('image');
        $this->assertMatchesRegularExpression('~^/media/[a-f0-9]{24}$~', $image);
        $this->assertSame(2, DB::table(ImageStore::TABLE)->count(), 'main picture and gallery picture');
        $this->assertSame([], Storage::disk('public')->allFiles(), 'nothing is written to the folder');
        $this->assertMatchesRegularExpression('~^/media/[a-f0-9]{24}$~', Product::first()->images[0]);

        $this->app['auth']->forgetGuards();
        $response = $this->get($image)->assertOk();
        $this->assertSame('image/jpeg', $response->headers->get('Content-Type'));
        $this->assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        $this->assertStringContainsString('immutable', (string) $response->headers->get('Cache-Control'));
        $this->assertNull($response->headers->get('Set-Cookie'), 'pictures need no session cookie');
        $this->assertNotSame('', $response->getContent());
        $this->assertNotFalse(@imagecreatefromstring($response->getContent()), 'the bytes are a real picture');

        $this->get($image, ['If-None-Match' => $response->headers->get('ETag')])->assertStatus(304);
        $this->get($image.'.jpg')->assertOk();
    }

    public function test_the_folder_is_used_when_the_database_refuses_the_picture(): void
    {
        Storage::fake('public');
        $this->breakPicturesTable();
        $admin = User::factory()->create(['role' => 'admin']);

        $image = $this->createProduct($admin)->assertCreated()->json('image');
        $this->assertMatchesRegularExpression('~^/storage/products/[^/]+\.jpg$~', $image);
        Storage::disk('public')->assertExists(substr($image, strlen('/storage/')));
        $this->get('/uploaded-storage/'.substr($image, strlen('/storage/')))->assertOk();
    }

    public function test_a_picture_nobody_can_save_is_refused_and_nothing_is_created(): void
    {
        Storage::fake('public');
        $this->breakPicturesTable();
        Storage::disk('public')->put('products', 'not a folder'); // the backup folder cannot be used either
        $admin = User::factory()->create(['role' => 'admin']);

        $this->createProduct($admin)
            ->assertStatus(500)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', fn (string $m) => str_contains($m, 'neither the database nor the storage folder'));
        $this->assertSame(0, Product::count());
    }

    public function test_only_existing_pictures_inside_the_folder_are_served(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('products/ok.png', 'png');
        Storage::disk('public')->put('products/notes.php', '<?php echo 1;');
        Storage::disk('public')->put('products/.hidden.jpg', 'x');

        $this->get('/uploaded-storage/products/ok.png')->assertOk();
        $this->get('/uploaded-storage/products/missing.jpg')->assertNotFound();
        $this->get('/uploaded-storage/products/notes.php')->assertNotFound();
        $this->get('/uploaded-storage/products/.hidden.jpg')->assertNotFound();
        $this->get('/uploaded-storage/products/../products/ok.png')->assertNotFound();
        $this->get('/uploaded-storage/..%2F..%2F.env')->assertNotFound();
        $this->get('/media/not-a-real-id')->assertNotFound();
    }

    public function test_banner_upload_is_saved_in_the_database(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->post('/api/banners', [
            'title' => 'Opening week',
            'image' => UploadedFile::fake()->image('banner.png', 800, 300),
            'isActive' => '1',
        ], ['Accept' => 'application/json'])->assertSuccessful();

        $banner = Banner::first();
        $this->assertNotNull($banner);
        $this->assertMatchesRegularExpression('~^/media/[a-f0-9]{24}$~', $banner->image);
        $this->get($banner->image)->assertOk()->assertHeader('Content-Type', 'image/png');
    }

    public function test_a_lost_picture_shows_the_no_picture_image(): void
    {
        $product = Product::create(['name' => 'Old product', 'price' => 5, 'category' => 'Misc', 'stock' => 1, 'image' => '/storage/products/gone.jpg', 'images' => ['/storage/products/gone2.jpg']]);

        $this->getJson('/api/products/'.$product->id)
            ->assertOk()
            ->assertJsonPath('product.image', ImageStore::MISSING)
            ->assertJsonPath('product.images', []);
        $this->get(ImageStore::MISSING)->assertOk()->assertHeader('Content-Type', 'image/svg+xml');
    }

    public function test_picture_health_check_is_for_admins_and_reports_problems(): void
    {
        Storage::fake('public');
        Product::create(['name' => 'No picture', 'price' => 5, 'category' => 'Misc', 'stock' => 1, 'image' => '/storage/products/gone.jpg']);

        $this->getJson('/api/admin/media/health')->assertUnauthorized();
        $this->actingAs(User::factory()->create(['role' => 'customer']))->getJson('/api/admin/media/health')->assertForbidden();

        $this->actingAs(User::factory()->create(['role' => 'admin']))->getJson('/api/admin/media/health')
            ->assertOk()
            ->assertJsonPath('data.ok', true)
            ->assertJsonPath('data.database.table', true)
            ->assertJsonPath('data.database.writeTest', true)
            ->assertJsonPath('data.recordsWithoutPicture.products.count', 1)
            ->assertJsonPath('data.recordsWithoutPicture.products.first.0.name', 'No picture')
            ->assertJsonMissingPath('data.paths');
    }

    public function test_media_check_command_prepares_the_table_and_folders(): void
    {
        Storage::fake('public');
        $this->artisan('media:check', ['--fix' => true])->assertExitCode(0);

        $this->assertTrue(Schema::hasTable(ImageStore::TABLE));
        foreach (['products', 'banners', 'apartments', 'category-showcases'] as $folder) {
            $this->assertDirectoryExists(Storage::disk('public')->path($folder));
        }
    }
}
