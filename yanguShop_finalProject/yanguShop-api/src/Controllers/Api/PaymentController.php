<?php
/*
This controller handles Paystack checkout, verification, and webhooks.
AI contribution: 60%; Personal effort: 40%.
I asked AI to review how this file supports Paystack checkout, verification, and webhooks.
The key lesson was to verify Paystack checkout, verification, and webhooks instead of trusting assumptions.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Models\RentalBooking;
use App\Services\PaystackService;
use App\Support\ApiResponse;
use App\Support\Money;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

class PaymentController extends Controller
{
    private const MAX_RENTAL_PAYMENT_AMOUNT = 9999999999.99;

    public function __construct(private readonly PaystackService $paystack) {}

    public function initiate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['nullable', 'numeric', 'gt:0'],
            'months' => ['nullable', 'integer', 'min:1', 'max:24'],
            'currency' => ['nullable', 'string', 'in:CDF,USD,cdf,usd'],
            'order' => ['nullable', 'string', 'exists:fn_orders,id'],
            'rentalBooking' => ['nullable', 'string', 'exists:fn_rental_bookings,id'],
            'redirectUrl' => ['nullable', 'url'],
            'method' => ['nullable', Rule::in(['card', 'mobile'])],
        ]);
        if (isset($validated['order']) && isset($validated['rentalBooking'])) {
            return ApiResponse::error('A payment can only cover one order or rental', 422);
        }

        $order = isset($validated['order'])
            ? Order::whereKey($validated['order'])->where('user_id', $request->user()->id)->first()
            : null;
        if (isset($validated['order']) && ! $order) {
            return ApiResponse::error('Order not found', 404);
        }
        $booking = null;
        if (isset($validated['rentalBooking'])) {
            $booking = RentalBooking::whereKey($validated['rentalBooking'])
                ->where('tenant_user_id', $request->user()->id)
                ->where('status', 'confirmed')
                ->first();
            if (! $booking) {
                return ApiResponse::error('Confirmed rental not found', 404);
            }
            if ($booking->payments()->where('status', 'paid')->exists()) {
                return ApiResponse::error('This rental has already been paid', 422);
            }
            if ($booking->payments()->where('status', 'initiated')->exists()) {
                return ApiResponse::error('A payment for this rental is already being processed', 409);
            }
        }
        if (! $order && ! $booking) {
            return ApiResponse::error('An order or confirmed rental is required', 422);
        }
        $rentalMonths = $booking
            ? (int) ($validated['months'] ?? $booking->minimum_rental_months)
            : null;
        if ($booking && $rentalMonths < $booking->minimum_rental_months) {
            return ApiResponse::error(
                __('You must pay at least :months months for this apartment', ['months' => $booking->minimum_rental_months]),
                422
            );
        }
        $rentalTotal = $booking
            ? Money::round($booking->rent_amount * $rentalMonths, $booking->currency)
            : null;
        if ($booking && $rentalTotal > self::MAX_RENTAL_PAYMENT_AMOUNT) {
            return ApiResponse::error('The selected rental payment exceeds the supported maximum amount', 422);
        }
        $method = $validated['method'] ?? 'card';
        $channels = array_filter(array_map(
            'trim',
            explode(',', strtolower((string) config('services.paystack.payment_channels', 'card,mobile_money')))
        ));
        $channel = $method === 'mobile' ? 'mobile_money' : 'card';
        if (! in_array($channel, $channels, true)) {
            return ApiResponse::error($method === 'mobile' ? 'Mobile money is not configured' : 'Card payments are not configured', 503);
        }
        if (! config('services.paystack.secret_key')) {
            return ApiResponse::error('Payment provider is not configured', 503);
        }
        if ($order && ! isset($validated['amount'])) {
            return ApiResponse::error('A payment amount is required', 422);
        }
        if ($order && abs($order->total - (float) $validated['amount']) > 0.01) {
            return ApiResponse::error(__('payments.amount_mismatch'), 422);
        }
        if ($booking && isset($validated['amount']) && abs($rentalTotal - (float) $validated['amount']) > 0.01) {
            return ApiResponse::error(__('payments.amount_mismatch'), 422);
        }
        $currency = $order?->currency ?: $booking?->currency ?: strtoupper((string) ($validated['currency'] ?? ''));
        if (! \App\Support\Money::isSupported($currency)) {
            return ApiResponse::error(__('payments.currency_required'), 422);
        }
        if ($order && isset($validated['currency']) && strtoupper($validated['currency']) !== $order->currency) {
            return ApiResponse::error(__('payments.currency_mismatch'), 422);
        }
        if ($booking && isset($validated['currency']) && strtoupper($validated['currency']) !== $booking->currency) {
            return ApiResponse::error(__('payments.currency_mismatch'), 422);
        }
        if ($order && isset($validated['method'])) {
            $order->forceFill(['payment_method' => ['type' => $validated['method']]])->save();
        }

        $paymentAttributes = [
            'order_id' => $order?->id,
            'rental_booking_id' => $booking?->id,
            'rental_months' => $rentalMonths,
            'user_id' => $request->user()->id,
            'provider' => 'paystack',
            'currency' => $currency,
            'amount' => $order?->total ?? $rentalTotal,
            'method' => $method,
            'status' => 'initiated',
        ];

        try {
            if ($booking) {
                $payment = DB::transaction(function () use ($booking, $paymentAttributes, $request, $validated, $rentalMonths): Payment {
                    $lockedBooking = RentalBooking::query()->whereKey($booking->id)
                        ->where('tenant_user_id', $request->user()->id)
                        ->lockForUpdate()->first();
                    abort_unless($lockedBooking && $lockedBooking->status === 'confirmed', 404, __('Confirmed rental not found'));
                    abort_if($lockedBooking->payments()->whereIn('status', ['paid', 'initiated'])->exists(), 409, __('A payment for this rental is already being processed'));
                    abort_if(
                        $rentalMonths < $lockedBooking->minimum_rental_months,
                        422,
                        __('You must pay at least :months months for this apartment', ['months' => $lockedBooking->minimum_rental_months])
                    );
                    $lockedTotal = Money::round($lockedBooking->rent_amount * $rentalMonths, $lockedBooking->currency);
                    abort_if($lockedTotal > self::MAX_RENTAL_PAYMENT_AMOUNT, 422, __('The selected rental payment exceeds the supported maximum amount'));
                    if (isset($validated['amount']) && abs($lockedTotal - (float) $validated['amount']) > 0.01) {
                        abort(422, __('payments.amount_mismatch'));
                    }

                    $attributes = $paymentAttributes;
                    $attributes['amount'] = $lockedTotal;
                    $attributes['rental_months'] = $rentalMonths;
                    $attributes['provider_data'] = [
                        'paystack' => $this->paystack->quote($lockedTotal, $lockedBooking->currency),
                    ];

                    return Payment::create($attributes);
                });
            } else {
                $paymentAttributes['provider_data'] = [
                    'paystack' => $this->paystack->quote((float) $order->total, $currency),
                ];
                $payment = Payment::create($paymentAttributes);
            }
        } catch (\RuntimeException $exception) {
            return ApiResponse::error($exception->getMessage(), 503);
        }

        try {
            $quote = data_get($payment->provider_data, 'paystack', []);
            $checkout = $this->paystack->createHostedCheckout(
                $payment,
                $request->user(),
                $validated['redirectUrl'] ?? null,
                $quote
            );
        } catch (ConnectionException) {
            $payment->update(['status' => 'failed']);

            return ApiResponse::error('Unable to reach the payment provider', 502);
        }

        $body = $checkout['body'];
        if (! is_array($body)) {
            $body = ['message' => __('The payment provider returned an invalid response')];
        }
        $providerData = array_merge($payment->provider_data ?? [], ['initialize_response' => $body]);
        $payment->fill([
            'provider_ref' => $checkout['reference'],
            'provider_data' => $providerData,
            'status' => $checkout['status'] >= 200 && $checkout['status'] < 300
                && ($body['status'] ?? false) === true
                ? 'initiated'
                : 'failed',
        ])->save();

        $checkoutUrl = data_get($body, 'data.authorization_url');
        if ($payment->status !== 'initiated' || empty($checkoutUrl)) {
            return ApiResponse::error('Failed to create Paystack payment', 502);
        }

        return response()->json([
            'paymentId' => $payment->id,
            'checkoutUrl' => $checkoutUrl,
            'status' => $payment->status,
        ]);
    }

    public function paystackWebhook(Request $request): JsonResponse
    {
        if (! $this->paystack->validWebhookSignature($request->getContent(), $request->header('x-paystack-signature'))) {
            return response()->json(['message' => __('Invalid signature')], 400);
        }

        $event = $request->json()->all();
        $reference = data_get($event, 'data.reference');
        if (data_get($event, 'event') !== 'charge.success' || ! is_string($reference) || $reference === '') {
            return response()->json(['received' => true]);
        }
        $payment = Payment::query()->where('provider', 'paystack')->where('provider_ref', $reference)->first();
        if (! $payment) {
            return response()->json(['received' => true]);
        }

        try {
            $verified = $this->paystack->verifyTransaction($reference);
        } catch (ConnectionException $exception) {
            Log::warning('Could not reach Paystack to verify a payment webhook', [
                'payment_id' => $payment->id,
                'exception' => $exception->getMessage(),
            ]);

            return response()->json(['message' => __('Unable to verify payment')], 502);
        }
        if ($verified['status'] < 200 || $verified['status'] >= 300 || ! is_array($verified['body']) || ($verified['body']['status'] ?? false) !== true) {
            return response()->json(['message' => __('Unable to verify payment')], 502);
        }
        $transaction = $verified['body']['data'] ?? null;
        if (is_array($transaction)) {
            $this->applyPaystackTransaction($payment, $transaction);
        }

        return response()->json(['received' => true]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $payment = Payment::find($id);
        if (! $payment) {
            return response()->json(['message' => __('Payment not found')], 404);
        }
        if ($payment->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            return response()->json(['message' => __('Not authorized')], 403);
        }
        if ($payment->provider === 'paystack' && $payment->status === 'initiated' && $payment->provider_ref) {
            try {
                $result = $this->paystack->verifyTransaction($payment->provider_ref);
                if ($result['status'] >= 200 && $result['status'] < 300 && is_array($result['body']) && ($result['body']['status'] ?? false) === true && is_array($result['body']['data'] ?? null)) {
                    $payment = $this->applyPaystackTransaction($payment, $result['body']['data']);
                } else {
                    Log::warning('Paystack transaction status lookup failed', [
                        'payment_id' => $payment->id,
                        'http_status' => $result['status'],
                    ]);
                }
            } catch (ConnectionException $exception) {
                Log::warning('Could not reach Paystack to verify a payment', [
                    'payment_id' => $payment->id,
                    'exception' => $exception->getMessage(),
                ]);
            }
        }
        return response()->json([
            'id' => $payment->id,
            'status' => $payment->status,
            'provider' => $payment->provider,
            'providerRef' => $payment->provider_ref,
            'order' => $payment->order_id,
            'rentalBooking' => $payment->rental_booking_id,
        ]);
    }

    private function applyPaystackTransaction(Payment $payment, array $transaction): Payment
    {
        return DB::transaction(function () use ($payment, $transaction): Payment {
            $lockedPayment = Payment::query()->lockForUpdate()->find($payment->id);
            if (! $lockedPayment || $lockedPayment->provider !== 'paystack' || $lockedPayment->status !== 'initiated') {
                return $lockedPayment ?: $payment;
            }

            $quote = data_get($lockedPayment->provider_data, 'paystack', []);
            $isSuccess = ($transaction['status'] ?? null) === 'success';
            $transactionAmount = $transaction['amount'] ?? null;
            $matches = is_array($quote)
                && is_numeric($transactionAmount)
                && (float) $transactionAmount === (float) (int) $transactionAmount
                && (int) $transactionAmount === (int) ($quote['amount_minor'] ?? -1)
                && strtoupper((string) ($transaction['currency'] ?? '')) === ($quote['currency'] ?? '')
                && is_string($transaction['reference'] ?? null)
                && hash_equals((string) $lockedPayment->provider_ref, $transaction['reference']);
            if ($isSuccess && ! $matches) {
                Log::warning('Paystack transaction did not match the recorded payment', [
                    'payment_id' => $lockedPayment->id,
                    'reference' => $transaction['reference'] ?? null,
                ]);
            }

            $status = $isSuccess
                ? ($matches ? 'paid' : 'failed')
                : (in_array($transaction['status'] ?? null, ['failed', 'abandoned'], true) ? 'failed' : 'initiated');
            $providerData = $lockedPayment->provider_data ?? [];
            $providerData['transaction'] = $transaction;
            $lockedPayment->update(['status' => $status, 'provider_data' => $providerData]);
            if ($lockedPayment->order_id && in_array($status, ['paid', 'failed'], true)) {
                Order::whereKey($lockedPayment->order_id)->update(['payment_status' => $status]);
            }
            if ($status === 'paid' && $lockedPayment->rental_booking_id) {
                $booking = RentalBooking::query()->lockForUpdate()->find($lockedPayment->rental_booking_id);
                if ($booking && $booking->status === 'confirmed') {
                    $this->markRentalPaid($booking, $lockedPayment);
                }
            }

            return $lockedPayment;
        });
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'status' => ['nullable', 'string'],
            'method' => ['nullable', 'string'],
            'startDate' => ['nullable', 'date'],
            'endDate' => ['nullable', 'date', 'after_or_equal:startDate'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $query = Payment::query()->with(['order', 'user'])->latest();
        $this->applyFilters($query, $validated);
        $payments = $query->paginate((int) ($validated['limit'] ?? 50));

        return response()->json([
            'payments' => $payments->getCollection()->map(fn (Payment $payment): array => $this->serialize($payment)),
            'total' => $payments->total(),
            'page' => $payments->currentPage(),
            'pages' => $payments->lastPage(),
        ]);
    }

    public function stats(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'startDate' => ['nullable', 'date'],
            'endDate' => ['nullable', 'date', 'after_or_equal:startDate'],
        ]);
        $query = Payment::query();
        $this->applyFilters($query, $validated);
        $rows = (clone $query)->selectRaw('status, currency, COUNT(*) as count, SUM(amount) as total')
            ->groupBy('status', 'currency')
            ->get();
        $methods = (clone $query)->selectRaw('method, currency, COUNT(*) as count, SUM(amount) as total')
            ->groupBy('method', 'currency')
            ->get();

        return response()->json(['byStatus' => $rows, 'byMethod' => $methods]);
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'status' => ['required', 'in:initiated,paid,failed,refunded'],
        ]);
        $payment = Payment::with(['order', 'user'])->find($id);
        if (! $payment) {
            return response()->json(['message' => __('Payment not found')], 404);
        }
        abort_if(
            $payment->rental_booking_id,
            422,
            __('Rental payment status is updated by verified provider notifications')
        );
        DB::transaction(function () use ($payment, $validated): void {
            $payment->update(['status' => $validated['status']]);
            if ($payment->order_id) {
                Order::whereKey($payment->order_id)->update([
                    'payment_status' => $validated['status'],
                ]);
            }
            if ($validated['status'] === 'paid' && $payment->rental_booking_id) {
                $booking = RentalBooking::query()->lockForUpdate()->find($payment->rental_booking_id);
                if ($booking && $booking->status === 'confirmed') {
                    $this->markRentalPaid($booking, $payment);
                }
            }
        });

        return response()->json($this->serialize($payment->refresh()->load(['order', 'user'])));
    }

    private function applyFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['method'])) {
            $query->where('method', $filters['method']);
        }
        if (! empty($filters['startDate'])) {
            $query->whereDate('created_at', '>=', $filters['startDate']);
        }
        if (! empty($filters['endDate'])) {
            $query->whereDate('created_at', '<=', $filters['endDate']);
        }
    }

    private function serialize(Payment $payment): array
    {
        return [
            '_id' => $payment->id,
            'order' => $payment->order ? [
                '_id' => $payment->order->id,
                'total' => $payment->order->total,
                'status' => $payment->order->status,
            ] : $payment->order_id,
            'user' => $payment->user ? [
                '_id' => $payment->user->id,
                'name' => $payment->user->name,
                'email' => $payment->user->email,
            ] : $payment->user_id,
            'provider' => $payment->provider,
            'providerRef' => $payment->provider_ref,
            'currency' => $payment->currency,
            'amount' => $payment->amount,
            'method' => $payment->method,
            'status' => $payment->status,
            'createdAt' => $payment->created_at,
            'updatedAt' => $payment->updated_at,
        ];
    }

    private function markRentalPaid(RentalBooking $booking, Payment $payment): void
    {
        $months = $payment->rental_months ?: $booking->minimum_rental_months;
        $commission = Money::round($payment->amount * (float) $booking->commission_rate / 100, $booking->currency);
        $booking->forceFill([
            'status' => 'paid',
            'paid_months' => $months,
            'commission_amount' => $commission,
            'landlord_amount' => Money::round($payment->amount - $commission, $booking->currency),
            'payout_status' => 'pending',
        ])->save();
        $apartment = \App\Models\Apartment::find($booking->apartment_id);
        if ($apartment && $apartment->status === 'active') {
            $apartment->update(['status' => 'rented']);
        }
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');
    }
}