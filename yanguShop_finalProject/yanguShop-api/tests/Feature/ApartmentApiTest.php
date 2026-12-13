<?php
/*
This test checks rental listing filters, edits, and image uploads.
AI contribution: 61%; Personal effort: 39%.
With AI, I checked the expected behavior around rental listing filters, edits, and image uploads.
I learned to keep rental listing filters, edits, and image uploads aligned with the rest of the app.
*/

namespace Tests\Feature;

use App\Models\Apartment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ApartmentApiTest extends TestCase
{
    use RefreshDatabase;

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'title' => 'Two bedroom in Kololo',
            'description' => 'Bright apartment close to the city centre.',
            'type' => 'apartment',
            'location' => 'Kololo, Kampala',
            'price' => 2500000,
            'currency' => 'USD',
            'locationId' => \App\Models\Location::where('slug', 'goma')->value('id'),
            'size' => 85,
            'bedrooms' => 2,
            'bathrooms' => 1,
            'images' => ['/storage/apartments/a.jpg', ' '],
            'amenities' => ['Parking', 'Wi-Fi', 'Parking'],
            'available' => 'now',
            'landlord' => ['name' => 'Jane', 'phone' => '+256700000000', 'email' => 'jane@example.com'],
            'featured' => true,
            'status' => 'active',
        ], $overrides);
    }

    public function test_admin_can_create_update_toggle_and_delete_apartments(): void
    {
        Storage::fake('public');
        Storage::disk('public')->put('apartments/a.jpg', 'jpg'); // an older picture that exists on disk
        $admin = User::factory()->create(['role' => 'admin']);

        $id = $this->actingAs($admin)->postJson('/api/apartments', $this->payload(['minimumRentalMonths' => 3]))
            ->assertCreated()
            ->assertJsonPath('data.title', 'Two bedroom in Kololo')
            ->assertJsonPath('data.currency', 'USD')
            ->assertJsonPath('data.minimumRentalMonths', 3)
            ->assertJsonPath('data.amenities', ['Parking', 'Wi-Fi'])
            ->assertJsonPath('data.images', ['/storage/apartments/a.jpg'])
            ->json('data._id');

        $this->assertDatabaseHas('fn_apartments', ['id' => $id, 'created_by' => $admin->id]);

        $this->actingAs($admin)->putJson("/api/apartments/{$id}", ['price' => 3000000, 'type' => 'house', 'minimumRentalMonths' => 4])
            ->assertOk()
            ->assertJsonPath('data.price', 3000000)
            ->assertJsonPath('data.type', 'house')
            ->assertJsonPath('data.minimumRentalMonths', 4);

        $this->actingAs($admin)->patchJson("/api/apartments/{$id}/status", ['status' => 'inactive'])
            ->assertOk()
            ->assertJsonPath('data.status', 'inactive');

        $this->actingAs($admin)->getJson('/api/admin/apartments?status=inactive')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1);

        $this->actingAs($admin)->getJson('/api/apartments/admin/stats')
            ->assertOk()
            ->assertJsonPath('data.overview.total', 1)
            ->assertJsonPath('data.overview.inactive', 1);

        $this->actingAs($admin)->deleteJson("/api/apartments/{$id}")->assertOk();
        $this->assertDatabaseMissing('fn_apartments', ['id' => $id]);

        $this->actingAs($admin)->postJson('/api/apartments', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.minimumRentalMonths', 1);
    }

    public function test_apartment_validation_errors_are_returned(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->postJson('/api/apartments', ['title' => 'x', 'price' => -5, 'status' => 'bogus', 'minimumRentalMonths' => 25])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'description', 'location', 'price', 'bedrooms', 'bathrooms', 'status', 'minimumRentalMonths']);
    }

    public function test_non_admins_cannot_manage_apartments(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);
        $apartment = Apartment::create($this->payload(['created_by' => User::factory()->create()->id]));

        $this->postJson('/api/apartments', $this->payload())->assertUnauthorized();
        $this->actingAs($customer)->postJson('/api/apartments', $this->payload())->assertForbidden();
        $this->actingAs($customer)->putJson("/api/apartments/{$apartment->id}", ['price' => 1])->assertForbidden();
        $this->actingAs($customer)->deleteJson("/api/apartments/{$apartment->id}")->assertForbidden();
        $this->actingAs($customer)->getJson('/api/admin/apartments')->assertForbidden();
        $this->assertDatabaseHas('fn_apartments', ['id' => $apartment->id]);
    }

    public function test_public_listing_shows_only_active_apartments_with_filters_and_pagination(): void
    {
        $owner = User::factory()->create(['role' => 'admin']);
        Apartment::create($this->payload(['created_by' => $owner->id, 'title' => 'Cheap studio', 'price' => 500000, 'bedrooms' => 1, 'type' => 'studio']));
        Apartment::create($this->payload(['created_by' => $owner->id, 'title' => 'Family house', 'price' => 4000000, 'bedrooms' => 4, 'type' => 'house']));
        Apartment::create($this->payload(['created_by' => $owner->id, 'title' => 'Hidden', 'status' => 'inactive']));

        $this->getJson('/api/apartments')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.pagination.total', 2)
            ->assertJsonMissingPath('data.apartments.0.landlord.phone');

        $this->getJson('/api/apartments?maxPrice=1000000&sort=price_asc')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1)
            ->assertJsonPath('data.apartments.0.title', 'Cheap studio');

        $this->getJson('/api/apartments?type=house&limit=1')
            ->assertOk()
            ->assertJsonPath('data.pagination.limit', 1)
            ->assertJsonPath('data.apartments.0.title', 'Family house');

        $this->getJson('/api/apartments/search?q=family')
            ->assertOk()
            ->assertJsonPath('data.pagination.total', 1);
    }

    public function test_detail_counts_views_and_hides_inactive_apartments(): void
    {
        $owner = User::factory()->create(['role' => 'admin']);
        $active = Apartment::create($this->payload(['created_by' => $owner->id]));
        $inactive = Apartment::create($this->payload(['created_by' => $owner->id, 'status' => 'inactive']));

        $this->getJson("/api/apartments/{$active->id}")
            ->assertOk()
            ->assertJsonPath('data.landlord', null);
        $this->actingAs($owner, 'sanctum')->getJson("/api/apartments/{$active->id}")
            ->assertOk()
            ->assertJsonPath('data.landlord.phone', '+256700000000');
        $this->assertSame(1, $active->refresh()->views);

        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer, 'sanctum')->getJson("/api/apartments/{$inactive->id}")->assertNotFound();
        $this->actingAs($owner, 'sanctum')->getJson("/api/apartments/{$inactive->id}")->assertOk();
    }

    public function test_public_landlord_contact_endpoints_are_no_longer_available(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $apartment = Apartment::create($this->payload(['created_by' => $admin->id]));

        $this->postJson("/api/apartments/{$apartment->id}/tour", [
            'name' => 'Visitor', 'email' => 'visitor@example.com', 'date' => now()->addDay()->toDateString(), 'time' => '10:00',
        ])->assertNotFound();
        $this->postJson("/api/apartments/{$apartment->id}/message", ['name' => 'Visitor', 'email' => 'bad'])
            ->assertNotFound();

        $this->assertSame(0, $apartment->refresh()->contact_count);
    }

    public function test_admin_can_upload_apartment_images(): void
    {
        Storage::fake('public');
        $admin = User::factory()->create(['role' => 'admin']);

        $urls = $this->actingAs($admin)->post('/api/apartments/upload/images', [
            'images' => [UploadedFile::fake()->image('room.jpg'), UploadedFile::fake()->image('kitchen.png')],
        ], ['Accept' => 'application/json'])
            ->assertCreated()
            ->json('data.images');

        $this->assertCount(2, $urls);
        // pictures are saved in the database (ImageStore, 13 December 2026)
        $this->assertMatchesRegularExpression('~^/media/[a-f0-9]{24}$~', $urls[0]);
        $this->get($urls[0])->assertOk();

        $this->actingAs($admin)->post('/api/apartments/upload/images', [
            'images' => [UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')],
        ], ['Accept' => 'application/json'])->assertUnprocessable();
    }

    public function test_bulk_actions(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $a = Apartment::create($this->payload(['created_by' => $admin->id]));
        $b = Apartment::create($this->payload(['created_by' => $admin->id]));

        $this->actingAs($admin)->postJson('/api/apartments/bulk', ['ids' => [$a->id, $b->id], 'action' => 'status', 'status' => 'rented'])
            ->assertOk()
            ->assertJsonPath('data.affected', 2);
        $this->assertSame('rented', $a->refresh()->status);

        $this->actingAs($admin)->postJson('/api/apartments/bulk', ['ids' => [$a->id], 'action' => 'delete'])->assertOk();
        $this->assertDatabaseMissing('fn_apartments', ['id' => $a->id]);
    }
}