<?php
/*
This controller handles admin sales, order, and user totals.
AI contribution: 83%; Personal effort: 17%.
I used AI to check edge cases around admin sales, order, and user totals.
This file taught me why clear rules matter when working with admin sales, order, and user totals.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Agent;
use App\Models\Apartment;
use App\Models\ApartmentInquiry;
use App\Models\Order;
use App\Models\Product;
use App\Models\RentalBooking;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');

        $now = CarbonImmutable::now();
        $firstMonth = $now->startOfMonth()->subMonths(5);
        $currentMonthStart = $now->startOfMonth();
        $lastMonthStart = $currentMonthStart->subMonth();
        $monthlyOrders = Order::query()
            ->with('location:id,name')
            ->where('created_at', '>=', $firstMonth)
            ->get([
                'created_at', 'payment_status', 'status', 'currency', 'location_id', 'total', 'subtotal',
                'discount', 'tax', 'shipping', 'source', 'referrer', 'utm_source', 'shipping_address',
            ]);

        // Every money figure is kept per currency (USD, CDF, and UGX for legacy orders):
        $months = [];
        $monthKeys = [];
        $ordersByMonth = [];
        for ($offset = 0; $offset < 6; $offset++) {
            $month = $firstMonth->addMonths($offset);
            $key = $month->format('Y-m');
            $months[] = $month->format('Y-m');
            $monthKeys[] = $key;
            $ordersByMonth[$key] = 0;
        }
        $salesByMonth = [];
        $channels = [];
        $locations = [];
        $referrers = [];
        $lastMonthTotals = [];
        $emptyTotals = ['subtotal' => 0.0, 'discount' => 0.0, 'tax' => 0.0, 'shipping' => 0.0, 'total' => 0.0];

        foreach ($monthlyOrders as $order) {
            $currency = $order->currency ?: 'USD';
            $monthKey = CarbonImmutable::parse($order->created_at)->format('Y-m');
            if (array_key_exists($monthKey, $ordersByMonth)) {
                $ordersByMonth[$monthKey]++;
                if ($order->payment_status === 'paid') {
                    $salesByMonth[$currency] ??= array_fill_keys($monthKeys, 0.0);
                    $salesByMonth[$currency][$monthKey] += (float) $order->total;
                }
            }

            $channel = $this->channelLabel($order->source);
            $channels[$channel] = ($channels[$channel] ?? 0) + 1;

            if ($order->payment_status !== 'paid') {
                continue;
            }
            $address = is_array($order->shipping_address) ? $order->shipping_address : [];
            $location = $order->location?->name ?: trim((string) ($address['city'] ?? $address['location'] ?? $address['country'] ?? ''));
            $location = $location !== '' ? $location : 'Unknown';
            $locations[$currency][$location] = ($locations[$currency][$location] ?? 0) + (float) $order->total;

            $referrer = trim((string) ($order->referrer ?? $order->utm_source ?? ''));
            $referrer = $referrer !== '' ? $referrer : 'Direct / none';
            $referrers[$currency][$referrer] = ($referrers[$currency][$referrer] ?? 0) + (float) $order->total;

            $createdAt = CarbonImmutable::parse($order->created_at);
            if ($createdAt >= $lastMonthStart && $createdAt < $currentMonthStart) {
                $lastMonthTotals[$currency] ??= $emptyTotals;
                foreach (array_keys($emptyTotals) as $field) {
                    $lastMonthTotals[$currency][$field] += (float) $order->{$field};
                }
            }
        }

        $orderTotals = Order::query()->selectRaw(
            "COUNT(*) as total_orders,
             COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END),0) as paid_orders,
             COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END),0) as pending_orders,
             COALESCE(SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END),0) as completed_orders"
        )->first();
        $revenueByCurrency = Order::query()->where('payment_status', 'paid')
            ->selectRaw('currency, SUM(total) as revenue, COUNT(*) as orders')->groupBy('currency')->get()
            ->mapWithKeys(fn ($row) => [($row->currency ?: 'USD') => ['revenue' => (float) $row->revenue, 'orders' => (int) $row->orders]])
            ->all();
        $apartmentCommissionsByCurrency = RentalBooking::query()->where('status', 'paid')
            ->selectRaw('currency, SUM(commission_amount) as commission')
            ->groupBy('currency')->pluck('commission', 'currency')
            ->map(fn ($amount): float => (float) $amount)->all();
        $productTotals = Product::query()->selectRaw(
            'COUNT(*) as total,
             COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END),0) as active,
             COALESCE(SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END),0) as out_of_stock,
             COALESCE(SUM(CASE WHEN stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END),0) as low_stock'
        )->first();
        $apartmentTotals = Apartment::query()->selectRaw(
            "COUNT(*) as total,
             COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END),0) as active,
             COALESCE(SUM(CASE WHEN status = 'rented' THEN 1 ELSE 0 END),0) as rented"
        )->first();
        $pendingAgentsCount = Agent::query()->where('status', 'pending')->count();
        $pendingAgents = $pendingAgentsCount === 0 ? collect() : Agent::query()
            ->with('promos')
            ->where('status', 'pending')
            ->latest()
            ->limit(5)
            ->get()
            ->map(fn (Agent $agent): array => $this->serializeAgent($agent));

        return response()->json([
            'currencies' => \App\Support\Money::supported(),
            'revenueByCurrency' => $revenueByCurrency,
            'apartmentCommissionsByCurrency' => $apartmentCommissionsByCurrency,
            'exchangeRate' => app(\App\Services\ExchangeRateService::class)->toApi(),
            'stats' => [
                'totalOrders' => (int) $orderTotals->total_orders,
                'paidOrders' => (int) $orderTotals->paid_orders,
                'pendingOrders' => (int) $orderTotals->pending_orders,
                'completedOrders' => (int) $orderTotals->completed_orders,
                'totalUsers' => User::query()->whereIn('role', ['customer', 'agent'])->count(),
                'totalProducts' => (int) $productTotals->total,
                'activeProducts' => (int) $productTotals->active,
                'outOfStockProducts' => (int) $productTotals->out_of_stock,
                'lowStockProducts' => (int) $productTotals->low_stock,
                'totalApartments' => (int) $apartmentTotals->total,
                'activeApartments' => (int) $apartmentTotals->active,
                'rentedApartments' => (int) $apartmentTotals->rented,
                'newInquiries' => ApartmentInquiry::query()->where('status', 'new')->count(),
                'pendingRentalRequests' => RentalBooking::query()->where('status', 'requested')->count(),
                'pendingAgents' => $pendingAgentsCount,
                'openChats' => \App\Models\Chat::query()->where('status', 'open')->count(),
                'productsWithoutCity' => Product::query()->whereDoesntHave('locations')->count(),
                'pricesToReview' => \App\Models\PriceConversion::query()->whereNull('reviewed_at')->count(),
            ],
            'trends' => [
                'months' => $months,
                'salesByCurrency' => array_map('array_values', $salesByMonth),
                'orders' => array_values($ordersByMonth),
            ],
            'ordersByChannel' => collect($channels)
                ->map(fn (int $value, string $label): array => ['label' => $label, 'value' => $value])
                ->sortByDesc('value')
                ->values(),
            'salesByLocation' => array_map(fn (array $t) => $this->rankedTotals($t), $locations),
            'salesByReferrer' => array_map(fn (array $t) => $this->rankedTotals($t), $referrers),
            'lastMonthTotals' => $lastMonthTotals,
            'recentOrders' => Order::query()
                ->with('user')
                ->latest()
                ->limit(5)
                ->get()
                ->map(fn (Order $order): array => $this->serializeOrder($order)),
            'pendingAgents' => $pendingAgents,
        ]);
    }

    private function channelLabel(?string $source): string
    {
        return match (strtolower(trim((string) $source))) {
            '', 'web', 'website' => 'Website',
            'store', 'in_store' => 'Store',
            default => ucfirst(str_replace('_', ' ', (string) $source)),
        };
    }

    private function rankedTotals(array $totals): array
    {
        arsort($totals);

        return collect(array_slice($totals, 0, 5, true))
            ->map(fn (float $value, string $name): array => ['name' => $name, 'value' => $value])
            ->values()
            ->all();
    }

    private function serializeAgent(Agent $agent): array
    {
        return [
            '_id' => $agent->id,
            'name' => $agent->name,
            'email' => $agent->email,
            'phone' => $agent->phone,
            'city' => $agent->city,
            'businessName' => $agent->business_name,
            'status' => $agent->status,
            'code' => $agent->promos->first()?->code,
        ];
    }

    private function serializeOrder(Order $order): array
    {
        return [
            '_id' => $order->id,
            'orderNumber' => $order->order_number,
            'user' => $order->user ? [
                '_id' => $order->user->id,
                'name' => $order->user->name,
                'email' => $order->user->email,
            ] : null,
            'items' => $order->items,
            'total' => (float) $order->total,
            'currency' => $order->currency,
            'status' => $order->status,
            'paymentStatus' => $order->payment_status,
            'createdAt' => $order->created_at,
            'shippingAddress' => $order->shipping_address,
        ];
    }
}