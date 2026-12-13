<?php
/*
This test checks rental requests, tours, rent payments, and payouts.
AI contribution: 64%; Personal effort: 36%.
I used AI to check edge cases around rental requests, tours, rent payments, and payouts.
This file taught me why clear rules matter when working with rental requests, tours, rent payments, and payouts.
*/

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\Apartment;
use App\Models\Payment;
use App\Models\RentalBooking;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RentalBookingApiTest extends TestCase
{
    use RefreshDatabase;

    private function apartment(User $admin, array $overrides = []): Apartment
    {
        return Apartment::create(array_merge([
            'title' => 'Goma rental',
            'description' => 'A comfortable apartment close to the city centre.',
            'type' => 'apartment',
            'location' => 'Goma centre',
            'price' => 100,
            'currency' => 'USD',
            'size' => 70,
            'bedrooms' => 2,
            'bathrooms' => 1,
            'images' => [],
            'amenities' => [],
            'available' => 'now',
            'landlord' => ['name' => 'Landlord', 'phone' => '+24300000000', 'email' => 'landlord@example.test'],
            'status' => 'active',
            'created_by' => $admin->id,
        ], $overrides));
    }

    private function agent(User $user, array $overrides = []): Agent
    {
        return Agent::create(array_merge([
            'name' => 'Active agent',
            'user_id' => $user->id,
            'email' => 'agent@example.test',
            'phone' => '+24311111111',
            'status' => 'approved',
            'active' => true,
        ], $overrides));
    }

    public function test_tenant_request_snapshots_rent_and_platform_commission(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $tenant = User::factory()->create(['role' => 'customer', 'phone' => '+24322222222']);
        $apartment = $this->apartment($admin);

        $response = $this->actingAs($tenant)->postJson("/api/apartments/{$apartment->id}/rental-requests", [
            'tourRequired' => true,
            'preferredDate' => now()->addDay()->toDateString(),
            'preferredTime' => '10:00',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'requested')
            ->assertJsonPath('data.tourStatus', 'requested')
            ->assertJsonPath('data.rentAmount', 100)
            ->assertJsonPath('data.commissionRate', 5)
            ->assertJsonPath('data.commissionAmount', 5)
            ->assertJsonPath('data.landlordAmount', 95);

        $this->assertDatabaseHas('fn_rental_bookings', [
            'id' => $response->json('data._id'),
            'tenant_user_id' => $tenant->id,
            'tenant_phone' => '+24322222222',
            'currency' => 'USD',
            'payout_status' => 'not_due',
        ]);
        $this->assertSame(1, $apartment->refresh()->contact_count);

    }

    public function test_guest_cannot_create_rental_request(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $apartment = $this->apartment($admin);

        $this->postJson("/api/apartments/{$apartment->id}/rental-requests", [
            'tourRequired' => false,
        ])->assertUnauthorized();
    }

    public function test_admin_assigns_active_agent_and_agent_completes_required_tour_before_confirmation(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $tenant = User::factory()->create(['role' => 'customer']);
        $agentUser = User::factory()->create(['role' => 'agent']);
        $agent = $this->agent($agentUser);
        $apartment = $this->apartment($admin);
        $bookingId = $this->actingAs($tenant)->postJson("/api/apartments/{$apartment->id}/rental-requests", [
            'tourRequired' => true,
            'preferredDate' => now()->addDay()->toDateString(),
        ])->assertCreated()->json('data._id');

        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}", [
            'assignedAgentId' => $agent->id,
        ])->assertOk()->assertJsonPath('data.assignedAgent._id', $agent->id);

        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}", [
            'status' => 'confirmed',
        ])->assertUnprocessable();

        $this->actingAs($agentUser)->getJson('/api/agents/rental-requests')
            ->assertOk()
            ->assertJsonPath('data.bookings.0.tenant.email', $tenant->email);

        $this->actingAs($agentUser)->patchJson("/api/agents/rental-requests/{$bookingId}/tour", [
            'tourStatus' => 'scheduled',
            'tourDate' => now()->addDay()->toDateString(),
            'tourTime' => '11:00',
        ])->assertOk()->assertJsonPath('data.tourStatus', 'scheduled');
        $this->actingAs($agentUser)->patchJson("/api/agents/rental-requests/{$bookingId}/tour", [
            'tourStatus' => 'completed',
        ])->assertOk()->assertJsonPath('data.tourStatus', 'completed');

        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}", [
            'status' => 'confirmed',
        ])->assertOk()->assertJsonPath('data.status', 'confirmed');
    }

    public function test_paystack_payment_sets_rental_paid_and_admin_records_net_landlord_payout(): void
    {
        config([
            'services.paystack.secret_key' => 'test-secret',
            'services.paystack.usd_to_ghs_rate' => 12.5,
        ]);
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/rent'],
            ]),
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $tenant = User::factory()->create(['role' => 'customer']);
        $agentUser = User::factory()->create(['role' => 'agent']);
        $agent = $this->agent($agentUser);
        $apartment = $this->apartment($admin);
        $bookingId = $this->actingAs($tenant)->postJson("/api/apartments/{$apartment->id}/rental-requests", [
            'tourRequired' => false,
        ])->assertCreated()->json('data._id');
        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}", [
            'assignedAgentId' => $agent->id,
            'status' => 'confirmed',
        ])->assertOk();

        $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'amount' => 99,
            'method' => 'mobile',
        ])->assertUnprocessable();
        $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'currency' => 'CDF',
        ])->assertUnprocessable();
        $response = $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'method' => 'mobile',
        ])->assertOk()
            ->assertJsonPath('checkoutUrl', 'https://checkout.paystack.com/rent');
        $paymentId = $response->json('paymentId');
        $payment = Payment::findOrFail($paymentId);
        $this->assertSame($bookingId, $payment->rental_booking_id);
        $this->assertSame(100.0, $payment->amount);
        $this->assertSame('paystack', $payment->provider);
        $this->assertSame('mobile', $payment->method);
        Http::assertSent(fn ($request) => $request->url() === 'https://api.paystack.co/transaction/initialize'
            && $request['amount'] === 125000
            && $request['currency'] === 'GHS'
            && $request['channels'] === ['mobile_money']);
        $this->actingAs($admin)->putJson("/api/payments/{$paymentId}/status", [
            'status' => 'paid',
        ])->assertUnprocessable();
        $this->assertSame('initiated', $payment->refresh()->status);

        Http::fake([
            'api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => [
                    'status' => 'success',
                    'reference' => $payment->provider_ref,
                    'amount' => 125000,
                    'currency' => 'GHS',
                ],
            ]),
        ]);
        $this->actingAs($tenant)->getJson("/api/payments/{$paymentId}/status")
            ->assertOk()
            ->assertJsonPath('status', 'paid')
            ->assertJsonPath('rentalBooking', $bookingId);
        $this->assertSame('paid', RentalBooking::findOrFail($bookingId)->status);
        $this->assertSame('rented', $apartment->refresh()->status);

        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}/payout", [
            'reference' => 'TRANSFER-001',
        ])->assertOk()
            ->assertJsonPath('data.payoutStatus', 'paid')
            ->assertJsonPath('data.payoutReference', 'TRANSFER-001');
        $this->assertDatabaseHas('fn_rental_bookings', [
            'id' => $bookingId,
            'commission_amount' => 5,
            'landlord_amount' => 95,
            'payout_by' => $admin->id,
        ]);
    }

    public function test_renter_must_pay_minimum_term_and_can_prepay_up_to_24_months_with_paystack(): void
    {
        config([
            'services.paystack.secret_key' => 'test-secret',
            'services.paystack.usd_to_ghs_rate' => 12.5,
        ]);
        Http::fake([
            'api.paystack.co/transaction/initialize' => Http::response([
                'status' => true,
                'data' => ['authorization_url' => 'https://checkout.paystack.com/rent-four-months'],
            ]),
        ]);
        $admin = User::factory()->create(['role' => 'admin']);
        $tenant = User::factory()->create(['role' => 'customer']);
        $agentUser = User::factory()->create(['role' => 'agent']);
        $agent = $this->agent($agentUser);
        $apartment = $this->apartment($admin, ['minimum_rental_months' => 3]);
        $bookingId = $this->actingAs($tenant)->postJson("/api/apartments/{$apartment->id}/rental-requests", [
            'tourRequired' => false,
        ])->assertCreated()
            ->assertJsonPath('data.minimumRentalMonths', 3)
            ->json('data._id');
        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}", [
            'assignedAgentId' => $agent->id,
            'status' => 'confirmed',
        ])->assertOk();

        $apartment->update(['minimum_rental_months' => 5]);
        $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'months' => 2,
        ])->assertUnprocessable();
        $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'months' => 25,
        ])->assertUnprocessable()->assertJsonValidationErrors('months');

        $paymentId = $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'months' => 4,
            'method' => 'mobile',
        ])->assertOk()->json('paymentId');
        $payment = Payment::findOrFail($paymentId);
        $this->assertSame(4, $payment->rental_months);
        $this->assertSame(400.0, $payment->amount);
        Http::assertSent(fn ($request) => $request->url() === 'https://api.paystack.co/transaction/initialize'
            && $request['amount'] === 500000
            && $request['currency'] === 'GHS'
            && $request['channels'] === ['mobile_money']);

        Http::fake([
            'api.paystack.co/transaction/verify/*' => Http::response([
                'status' => true,
                'data' => [
                    'status' => 'success',
                    'reference' => $payment->provider_ref,
                    'amount' => 500000,
                    'currency' => 'GHS',
                ],
            ]),
        ]);
        $this->actingAs($tenant)->getJson('/api/payments/'.$paymentId.'/status')
            ->assertOk()
            ->assertJsonPath('status', 'paid');
        $booking = RentalBooking::findOrFail($bookingId);
        $this->assertSame('paid', $booking->status);
        $this->assertSame(3, $booking->minimum_rental_months);
        $this->assertSame(4, $booking->paid_months);
        $this->assertSame(20.0, $booking->commission_amount);
        $this->assertSame(380.0, $booking->landlord_amount);
    }

    public function test_rental_total_cannot_exceed_payment_storage_limit(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $tenant = User::factory()->create(['role' => 'customer']);
        $agentUser = User::factory()->create(['role' => 'agent']);
        $agent = $this->agent($agentUser);
        $apartment = $this->apartment($admin, ['price' => 500000000]);
        $bookingId = $this->actingAs($tenant)->postJson("/api/apartments/{$apartment->id}/rental-requests", [
            'tourRequired' => false,
        ])->assertCreated()->json('data._id');
        $this->actingAs($admin)->patchJson("/api/admin/rental-requests/{$bookingId}", [
            'assignedAgentId' => $agent->id,
            'status' => 'confirmed',
        ])->assertOk();

        $this->actingAs($tenant)->postJson('/api/payments/initiate', [
            'rentalBooking' => $bookingId,
            'months' => 24,
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'The selected rental payment exceeds the supported maximum amount');
        $this->assertDatabaseCount('fn_payments', 0);
    }
}