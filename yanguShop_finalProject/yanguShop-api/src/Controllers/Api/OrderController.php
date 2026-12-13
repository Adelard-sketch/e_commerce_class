<?php
/*
This controller handles checkout totals, stock, and order states.
AI contribution: 76%; Personal effort: 24%.
With AI, I checked the expected behavior around checkout totals, stock, and order states.
I learned to keep checkout totals, stock, and order states aligned with the rest of the app.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Order;
use App\Models\Product;
use App\Models\Location;
use App\Models\Promo;
use App\Services\ExchangeRateService;
use App\Support\Money;
use Illuminate\Validation\Rule;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.product' => ['required', 'string', 'max:24'],
            'items.*.qty' => ['required', 'integer', 'min:1', 'max:1000'],
            'shippingAddress' => ['required', 'array'],
            'shippingAddress.name' => ['required', 'string', 'max:150'],
            'shippingAddress.email' => ['required', 'email', 'max:255'],
            'shippingAddress.phone' => ['required', 'string', 'max:40'],
            'shippingAddress.address' => ['required', 'string', 'max:1000'],
            'shippingAddress.street' => ['nullable', 'string', 'max:1000'],
            'shippingAddress.city' => ['nullable', 'string', 'max:150'],
            'shippingAddress.country' => ['nullable', 'string', 'max:150'],
            'shippingAddress.zipCode' => ['nullable', 'string', 'max:30'],
            'billingAddress' => ['nullable', 'array'],
            'promoCode' => ['nullable', 'string', 'max:100'],
            'paymentMethod' => ['nullable', 'string', 'max:30'],
            // converted only if the customer accepted the published rate (sent as exchangeRate).
            'currency' => ['required', Rule::in(Money::supported())],
            'exchangeRate' => ['nullable', 'numeric', 'min:0'],
            'location' => ['nullable', 'string', 'max:60'],
        ]);

        $orderCurrency = strtoupper($validated['currency']);
        $rateRow = app(ExchangeRateService::class)->current();
        $location = Location::findByKey($validated['location'] ?? null);
        abort_if(! empty($validated['location']) && ! $location, 422, __('orders.unknown_city'));

        $order = DB::transaction(function () use ($validated, $request, $orderCurrency, $rateRow, $location): Order {
            $quantities = [];
            foreach ($validated['items'] as $item) {
                $id = $item['product'];
                $quantities[$id] = ($quantities[$id] ?? 0) + $item['qty'];
            }

            $products = Product::query()
                ->with('locations:id')
                ->whereIn('id', array_keys($quantities))
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            foreach ($quantities as $id => $quantity) {
                $product = $products->get($id);
                if (! $product || ! $product->is_active || $product->deleted_at) {
                    abort(422, __('Product :id is unavailable', ['id' => $id]));
                }

                if ($location && $product->locations->isNotEmpty() && ! $product->locations->contains('id', $location->id)) {
                    abort(422, __('orders.not_available_in_city', ['product' => $product->name, 'city' => $location->name]));
                }

                $stock = (int) ($product->stock ?? $product->stock_count ?? 0);
                if ($stock < $quantity) {
                    abort(422, __('Insufficient stock for :name. Available: :available, requested: :requested', ['name' => $product->name, 'available' => $stock, 'requested' => $quantity]));
                }
            }

            // Conversion is explicit: it happens only when an item's currency differs from the
            $needsConversion = $products->contains(fn (Product $p) => Money::normalizeCurrency($p->currency) !== $orderCurrency);
            $rate = null;
            if ($needsConversion) {
                $service = app(ExchangeRateService::class);
                abort_unless($rateRow, 409, __('orders.rate_unavailable'));
                $accepted = (float) ($validated['exchangeRate'] ?? 0);
                if ($accepted <= 0 || abs($accepted - $rateRow->rate) > 0.000001 * max(1, $rateRow->rate)) {
                    abort(response()->json([
                        'message' => __('orders.rate_changed'),
                        'code' => 'EXCHANGE_RATE_CHANGED',
                        'exchangeRate' => $service->toApi(),
                    ], 409));
                }
                $rate = (float) $rateRow->rate;
            }

            $items = [];
            $subtotal = 0.0;
            foreach ($validated['items'] as $item) {
                $product = $products->get($item['product']);
                $quantity = (int) $item['qty'];
                $sourceCurrency = Money::normalizeCurrency($product->currency);
                $sourcePrice = (float) $product->price;
                $price = Money::convert($sourcePrice, $sourceCurrency, $orderCurrency, (float) ($rate ?? 0) ?: 1.0);
                $subtotal += $price * $quantity;
                $items[] = [
                    'product' => [
                        '_id' => $product->id,
                        'name' => $product->name,
                        'image' => $product->image,
                        'price' => $price,
                    ],
                    'productId' => $product->id,
                    'name' => $product->name,
                    'image' => $product->image,
                    'price' => $price,
                    'currency' => $orderCurrency,
                    'listedPrice' => $sourcePrice,
                    'listedCurrency' => $sourceCurrency,
                    'qty' => $quantity,
                    'quantity' => $quantity,
                ];
            }
            $subtotal = Money::round($subtotal, $orderCurrency);

            $promo = null;
            $discount = 0.0;
            if (! empty($validated['promoCode'])) {
                $promo = Promo::query()
                    ->where('code', strtoupper(trim($validated['promoCode'])))
                    ->lockForUpdate()
                    ->first();

                if (! $promo || ! $promo->active
                    || ($promo->starts_at && $promo->starts_at->isFuture())
                    || ($promo->ends_at && $promo->ends_at->isPast())
                    || ($promo->max_uses > 0 && $promo->usage_count >= $promo->max_uses)) {
                    abort(422, __('The promo code is invalid or no longer available'));
                }
                if (count($validated['items']) < $promo->min_items) {
                    abort(422, __('This promo code requires at least :count items', ['count' => $promo->min_items]));
                }
                if ($promo->first_time_customers_only
                    && Order::where('user_id', $request->user()->id)->exists()) {
                    abort(422, __('This promo code is for first-time customers only'));
                }

                $rate = $promo->discount_type === 'percentage' && $promo->discount_percent > 0
                    ? $promo->discount_percent
                    : $promo->discount;
                if ($promo->discount_type === 'percentage') {
                    $discount = Money::round($subtotal * $rate / 100, $orderCurrency);
                } else {
                    $promoCurrency = Money::normalizeCurrency($promo->currency);
                    if ($promoCurrency !== $orderCurrency) {
                        abort_unless($rateRow, 409, __('orders.rate_unavailable'));
                    }
                    $discount = Money::convert((float) $rate, $promoCurrency, $orderCurrency, (float) ($rateRow?->rate ?? 1));
                }
                $discount = min($subtotal, $discount);
            }

            foreach ($quantities as $id => $quantity) {
                $product = $products->get($id);
                $remaining = (int) ($product->stock ?? $product->stock_count ?? 0) - $quantity;
                $product->forceFill([
                    'stock' => $remaining,
                    'stock_count' => $remaining,
                    'in_stock' => $remaining > 0,
                ])->save();
            }

            $order = Order::create([
                'user_id' => $request->user()->id,
                'items' => $items,
                'subtotal' => $subtotal,
                'tax' => 0,
                'tax_rate' => 0,
                'shipping' => 0,
                'discount' => $discount,
                'total' => Money::round($subtotal - $discount, $orderCurrency),
                'currency' => $orderCurrency,
                'location_id' => $location?->id,
                'exchange_rate' => $rate,
                'exchange_rate_source' => $rate ? $rateRow->source : null,
                'exchange_rate_at' => $rate ? $rateRow->fetched_at : null,
                'promo_code' => $promo?->code,
                'promo_discount' => $discount,
                'status' => 'pending',
                'payment_status' => 'pending',
                'shipping_address' => $validated['shippingAddress'],
                'billing_address' => $validated['billingAddress'] ?? null,
                'payment_method' => isset($validated['paymentMethod'])
                    ? ['type' => $validated['paymentMethod']]
                    : null,
                'status_history' => [['status' => 'pending', 'at' => now()->toISOString()]],
            ]);

            if ($promo) {
                $promo->increment('usage_count');
            }

            return $order;
        });

        return response()->json($this->serialize($order), 201);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $filters = $request->validate([
            'status' => ['nullable', 'string', 'max:30'],
            'paymentStatus' => ['nullable', 'string', 'max:30'],
            'userId' => ['nullable', 'string', 'max:24'],
            'search' => ['nullable', 'string', 'max:150'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $query = Order::query()->with('user')->latest();
        $this->applyFilters($query, $filters);
        $orders = $query->paginate((int) ($filters['limit'] ?? 20));

        return response()->json([
            'orders' => $orders->getCollection()->map(fn (Order $order): array => $this->serialize($order)),
            'pagination' => [
                'page' => $orders->currentPage(),
                'limit' => $orders->perPage(),
                'total' => $orders->total(),
                'pages' => $orders->lastPage(),
            ],
        ]);
    }

    public function myOrders(Request $request): JsonResponse
    {
        $orders = Order::query()
            ->where('user_id', $request->user()->id)
            ->latest()
            ->paginate(20);

        return response()->json($orders->getCollection()->map(
            fn (Order $order): array => $this->serialize($order)
        ));
    }

    public function userDashboard(Request $request): JsonResponse
    {
        $query = Order::query()->where('user_id', $request->user()->id);
        $statusCounts = (clone $query)->selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->pluck('count', 'status');

        return response()->json([
            'stats' => [
                'totalOrders' => (clone $query)->count(),
                'spentByCurrency' => (clone $query)->where('payment_status', 'paid')
                    ->selectRaw('currency, SUM(total) as total')->groupBy('currency')
                    ->pluck('total', 'currency')->map(fn ($v) => (float) $v),
                'deliveredOrders' => (int) ($statusCounts['delivered'] ?? 0),
                'pendingOrders' => (int) ($statusCounts['pending'] ?? 0),
                'shippedOrders' => (int) ($statusCounts['shipped'] ?? 0),
                'cancelledOrders' => (int) ($statusCounts['cancelled'] ?? 0),
            ],
            'recentOrders' => (clone $query)->latest()->limit(5)->get()
                ->map(fn (Order $order): array => $this->serialize($order))
                ->all(),
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $order = Order::with('user')->find($id);
        if (! $order) {
            return response()->json(['message' => __('Order not found')], 404);
        }
        if ($order->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            return response()->json(['message' => __('Not authorized')], 403);
        }

        return response()->json($this->serialize($order));
    }

    public function stats(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $filters = $request->validate([
            'status' => ['nullable', 'string', 'max:30'],
            'paymentStatus' => ['nullable', 'string', 'max:30'],
            'userId' => ['nullable', 'string', 'max:24'],
        ]);
        $query = Order::query();
        $this->applyFilters($query, $filters);

        return response()->json([
            'totalOrders' => (clone $query)->count(),
            'revenueByCurrency' => (clone $query)->where('payment_status', 'paid')
                ->selectRaw('currency, SUM(total) as total')->groupBy('currency')->pluck('total', 'currency')
                ->map(fn ($v) => (float) $v)->all(),
            'byStatus' => (clone $query)->selectRaw('status, COUNT(*) as count')
                ->groupBy('status')->get(),
            'byPaymentStatus' => (clone $query)->selectRaw('payment_status, COUNT(*) as count')
                ->groupBy('payment_status')->get(),
        ]);
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'status' => ['required', 'in:confirmed,processing,shipped,delivered,cancelled'],
        ]);

        $order = DB::transaction(function () use ($id, $validated, $request): Order {
            $order = Order::query()->lockForUpdate()->find($id);
            if (! $order) {
                abort(404, __('Order not found'));
            }
            if ($validated['status'] === 'cancelled' && $order->payment_status === 'paid') {
                abort(422, __('Refund the payment before cancelling this order'));
            }
            if ($order->status === 'cancelled' && $validated['status'] !== 'cancelled') {
                abort(422, __('A cancelled order cannot be reopened'));
            }
            if ($validated['status'] === 'cancelled' && $order->status !== 'cancelled') {
                if (in_array($order->status, ['shipped', 'delivered'], true)) {
                    abort(422, __('A shipped or delivered order cannot be cancelled'));
                }
                foreach ($order->items as $item) {
                    $productId = $item['productId'] ?? data_get($item, 'product._id');
                    $quantity = (int) ($item['qty'] ?? $item['quantity'] ?? 0);
                    $product = Product::query()->lockForUpdate()->find($productId);
                    if ($product && $quantity > 0) {
                        $stock = (int) ($product->stock ?? $product->stock_count ?? 0) + $quantity;
                        $product->forceFill([
                            'stock' => $stock,
                            'stock_count' => $stock,
                            'in_stock' => $stock > 0,
                        ])->save();
                    }
                }
                $order->cancelled_at = now();
                $order->cancelled_by = $request->user()->id;
            }

            $history = $order->status_history ?? [];
            $history[] = ['status' => $validated['status'], 'at' => now()->toISOString()];
            $order->status = $validated['status'];
            $order->status_history = $history;
            $order->updated_by = $request->user()->id;
            $order->save();

            return $order->refresh();
        });

        return response()->json($this->serialize($order));
    }

    private function applyFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['paymentStatus'])) {
            $query->where('payment_status', $filters['paymentStatus']);
        }
        if (! empty($filters['userId'])) {
            $query->where('user_id', $filters['userId']);
        }
        if (! empty($filters['search'])) {
            $term = '%'.$filters['search'].'%';
            $query->where(function (Builder $inner) use ($term): void {
                $inner->where('order_number', 'like', $term)
                    ->orWhereHas('user', fn (Builder $user) => $user->where('name', 'like', $term)->orWhere('email', 'like', $term));
            });
        }
    }

    private function serialize(Order $order): array
    {
        return [
            '_id' => $order->id,
            'orderNumber' => $order->order_number,
            'user' => $order->user ? [
                '_id' => $order->user->id,
                'name' => $order->user->name,
                'email' => $order->user->email,
            ] : $order->user_id,
            'items' => $order->items,
            'subtotal' => $order->subtotal,
            'tax' => $order->tax,
            'shipping' => $order->shipping,
            'discount' => $order->discount,
            'total' => $order->total,
            'currency' => $order->currency,
            'exchangeRate' => $order->exchange_rate ? [
                'rate' => $order->exchange_rate,
                'base' => 'USD',
                'quote' => 'CDF',
                'source' => $order->exchange_rate_source,
                'at' => $order->exchange_rate_at?->toIso8601String(),
            ] : null,
            'locationId' => $order->location_id,
            'promoCode' => $order->promo_code,
            'promoDiscount' => $order->promo_discount,
            'status' => $order->status,
            'paymentStatus' => $order->payment_status,
            'shippingAddress' => $order->shipping_address,
            'paymentMethod' => $order->payment_method,
            'createdAt' => $order->created_at,
            'updatedAt' => $order->updated_at,
        ];
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');
    }
}