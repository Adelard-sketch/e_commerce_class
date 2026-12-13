<?php
/*
This service manages Paystack payment requests and verification.
AI contribution: 60%; Personal effort: 40%.
AI helped me compare possible approaches to Paystack payment requests and verification.
I learned that clear handling of Paystack payment requests and verification makes changes safer.
*/

namespace App\Services;

use App\Models\Payment;
use App\Models\User;
use App\Support\Money;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class PaystackService
{
    public function __construct(private readonly ExchangeRateService $exchangeRates) {}

    /**
     * @return array{currency: string, amount: float, amount_minor: int, usd_to_ghs_rate: float, usd_to_cdf_rate: ?float}
     */
    public function quote(float $amount, string $currency): array
    {
        $usdToGhs = (float) config('services.paystack.usd_to_ghs_rate', 0);
        if ($usdToGhs <= 0) {
            throw new RuntimeException('A positive USD→GHS exchange rate is required for Paystack.');
        }

        $usdToCdf = 0.0;
        if ($currency === 'CDF') {
            $rate = $this->exchangeRates->current();
            if (! $rate || (float) $rate->rate <= 0) {
                throw new RuntimeException('A USD→CDF exchange rate is required for Paystack.');
            }
            $usdToCdf = (float) $rate->rate;
        }

        $amountInUsd = $currency === 'USD'
            ? Money::round($amount, 'USD')
            : Money::convert($amount, 'CDF', 'USD', $usdToCdf);
        $amountInGhs = round($amountInUsd * $usdToGhs, 2);
        if ($amountInGhs <= 0) {
            throw new RuntimeException('The converted Paystack amount must be greater than zero.');
        }

        return [
            'currency' => 'GHS',
            'amount' => $amountInGhs,
            'amount_minor' => (int) round($amountInGhs * 100),
            'usd_to_ghs_rate' => $usdToGhs,
            'usd_to_cdf_rate' => $currency === 'CDF' ? $usdToCdf : null,
        ];
    }

    /**
     * @throws ConnectionException
     */
    public function createHostedCheckout(
        Payment $payment,
        User $user,
        ?string $redirectUrl,
        array $quote
    ): array {
        $reference = 'ys_'.$payment->id.'_'.now()->timestamp;
        $payload = [
            'email' => $user->email,
            'amount' => $quote['amount_minor'],
            'currency' => $quote['currency'],
            'channels' => $payment->method === 'mobile' ? ['mobile_money'] : ['card'],
            'reference' => $reference,
            'callback_url' => $redirectUrl ?: rtrim((string) config('app.frontend_url', 'http://localhost:3000'), '/').'/payment/complete',
            'metadata' => [
                'payment_id' => $payment->id,
                'order_id' => $payment->order_id,
                'original_amount' => $payment->amount,
                'original_currency' => $payment->currency,
            ],
        ];

        $response = Http::acceptJson()
            ->withToken(config('services.paystack.secret_key'))
            ->timeout(20)
            ->post('https://api.paystack.co/transaction/initialize', $payload);

        return [
            'reference' => $reference,
            'status' => $response->status(),
            'body' => $response->json(),
        ];
    }

    /**
     * @throws ConnectionException
     */
    public function verifyTransaction(string $reference): array
    {
        $response = Http::acceptJson()
            ->withToken(config('services.paystack.secret_key'))
            ->timeout(20)
            ->get('https://api.paystack.co/transaction/verify/'.rawurlencode($reference));

        return [
            'status' => $response->status(),
            'body' => $response->json(),
        ];
    }

    public function validWebhookSignature(string $rawBody, ?string $signature): bool
    {
        $secret = (string) config('services.paystack.secret_key');
        if ($secret === '' || $signature === null || $signature === '') {
            return false;
        }

        return hash_equals(hash_hmac('sha512', $rawBody, $secret), $signature);
    }
}