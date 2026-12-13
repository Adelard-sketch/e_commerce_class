<?php
/*
This test checks admin, agent, and customer dashboard totals.
AI contribution: 83%; Personal effort: 17%.
AI helped me review the main rules behind admin, agent, and customer dashboard totals.
I learned to check admin, agent, and customer dashboard totals before relying on its result.
*/

namespace Tests\Feature;

use App\Models\Agent;
use App\Models\Order;
use App\Models\Promo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_dashboard_returns_real_store_metrics_and_restricts_access(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $customer = User::factory()->create(['role' => 'customer']);
        $this->createOrder($customer, [
            'total' => 90,
            'subtotal' => 100,
            'discount' => 10,
            'status' => 'delivered',
            'payment_status' => 'paid',
            'shipping_address' => ['city' => 'Lubumbashi'],
            'referrer' => 'search',
        ]);

        $this->actingAs($admin)
            ->getJson('/api/admin/dashboard')
            ->assertOk()
            ->assertJsonPath('revenueByCurrency.USD.revenue', 90)
            ->assertJsonPath('stats.totalOrders', 1)
            ->assertJsonPath('stats.paidOrders', 1)
            ->assertJsonPath('recentOrders.0.user.name', $customer->name)
            ->assertJsonPath('salesByLocation.USD.0.name', 'Lubumbashi')
            ->assertJsonPath('salesByReferrer.USD.0.name', 'search');

        $this->actingAs($customer)->getJson('/api/admin/dashboard')->assertForbidden();
    }

    public function test_agent_dashboard_reports_commission_and_referral_orders(): void
    {
        $agentUser = User::factory()->create([
            'role' => 'agent',
            'is_agent_approved' => true,
        ]);
        $customer = User::factory()->create(['role' => 'customer']);
        $agent = Agent::create([
            'name' => $agentUser->name,
            'user_id' => $agentUser->id,
            'email' => $agentUser->email,
            'phone' => '0700000000',
            'status' => 'approved',
            'active' => true,
            'commission_rate' => 10,
        ]);
        Promo::create([
            'code' => 'AGENT10',
            'discount' => 10,
            'discount_percent' => 10,
            'discount_type' => 'percentage',
            'agent_id' => $agent->id,
            'assigned_to_agent' => $agentUser->id,
            'active' => true,
        ]);
        $this->createOrder($customer, [
            'total' => 1000,
            'payment_status' => 'paid',
            'promo_code' => 'AGENT10',
        ]);

        $this->actingAs($agentUser)
            ->getJson('/api/agents/dashboard')
            ->assertOk()
            ->assertJsonPath('promo.code', 'AGENT10')
            ->assertJsonPath('stats.totalReferrals', 1)
            ->assertJsonPath('stats.earningsByCurrency.USD', 100);

        $this->actingAs($agentUser)
            ->getJson('/api/agents/referrals')
            ->assertOk()
            ->assertJsonPath('referrals.0.customerName', $customer->name)
            ->assertJsonPath('referrals.0.amount', 1000);
    }

    public function test_customer_dashboard_stats_are_scoped_to_the_authenticated_customer(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);
        $otherCustomer = User::factory()->create(['role' => 'customer']);
        $this->createOrder($customer, [
            'total' => 90,
            'subtotal' => 100,
            'discount' => 10,
            'payment_status' => 'paid',
            'status' => 'delivered',
        ]);
        $this->createOrder($customer, ['total' => 50, 'status' => 'pending']);
        $this->createOrder($otherCustomer, ['total' => 500, 'payment_status' => 'paid']);

        $this->actingAs($customer)
            ->getJson('/api/orders/user/dashboard')
            ->assertOk()
            ->assertJsonPath('stats.totalOrders', 2)
            ->assertJsonPath('stats.spentByCurrency.USD', 90)
            ->assertJsonPath('stats.deliveredOrders', 1)
            ->assertJsonPath('stats.pendingOrders', 1);
    }

    public function test_admin_approval_activates_agent_account_and_creates_promo_code(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->create(['role' => 'customer']);
        $agent = Agent::create([
            'name' => $user->name,
            'user_id' => $user->id,
            'email' => $user->email,
            'phone' => '0700000000',
            'status' => 'pending',
        ]);

        $this->actingAs($admin)
            ->postJson("/api/agents/{$agent->id}/approve", [
                'promo' => ['discount' => 10, 'minItems' => 2],
            ])
            ->assertOk()
            ->assertJsonPath('agent.status', 'approved')
            ->assertJsonPath('agent.active', true);

        $this->assertDatabaseHas('fn_users', [
            'id' => $user->id,
            'role' => 'agent',
            'is_agent_approved' => true,
        ]);
        $this->assertDatabaseHas('fn_agents', [
            'id' => $agent->id,
            'status' => 'approved',
            'active' => true,
        ]);
        $this->assertDatabaseHas('fn_promos', [
            'agent_id' => $agent->id,
            'assigned_to_agent' => $user->id,
            'discount_percent' => 10,
        ]);
    }

    public function test_customer_can_submit_only_one_agent_application_for_their_own_account(): void
    {
        $user = User::factory()->create(['role' => 'customer']);
        $payload = [
            'name' => $user->name,
            'email' => $user->email,
            'phone' => '0700000000',
            'address' => 'Kampala',
        ];

        $this->actingAs($user)
            ->postJson('/api/agents', $payload)
            ->assertCreated()
            ->assertJsonPath('agent.status', 'pending');

        $this->assertDatabaseHas('fn_agents', [
            'user_id' => $user->id,
            'email' => $user->email,
            'status' => 'pending',
        ]);

        $this->actingAs($user)->postJson('/api/agents', $payload)->assertUnprocessable();
    }

    public function test_admin_can_create_a_pending_agent_application_for_an_existing_customer(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $customer = User::factory()->create(['role' => 'customer']);

        $this->actingAs($admin)->postJson('/api/admin/agents', [
            'name' => $customer->name,
            'email' => strtoupper($customer->email),
            'phone' => '+243990000000',
            'whatsapp' => '+243990000001',
            'address' => 'Lubumbashi',
        ])->assertCreated()
            ->assertJsonPath('agent.email', $customer->email)
            ->assertJsonPath('agent.status', 'pending')
            ->assertJsonPath('agent.active', false);

        $this->assertDatabaseHas('fn_agents', [
            'user_id' => $customer->id,
            'email' => $customer->email,
            'whatsapp' => '+243990000001',
            'status' => 'pending',
        ]);

        $this->actingAs($admin)->postJson('/api/admin/agents', [
            'name' => $customer->name,
            'email' => $customer->email,
            'phone' => '+243990000000',
        ])->assertUnprocessable();
    }

    public function test_admin_agent_application_requires_an_existing_customer_account(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->postJson('/api/admin/agents', [
            'name' => 'New Applicant',
            'email' => 'missing@example.com',
            'phone' => '+243990000000',
        ])->assertUnprocessable();
    }

    private function createOrder(User $customer, array $attributes = []): Order
    {
        return Order::create([
            'user_id' => $customer->id,
            'items' => [],
            'subtotal' => 100,
            'tax' => 0,
            'shipping' => 0,
            'discount' => 0,
            'total' => 100,
            'currency' => 'USD',
            'status' => 'pending',
            'payment_status' => 'pending',
            'shipping_address' => ['name' => $customer->name, 'city' => 'Kampala'],
            ...$attributes,
        ]);
    }
}