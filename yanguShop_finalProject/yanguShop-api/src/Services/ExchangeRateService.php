<?php
/*
This service manages fresh exchange rates and currency conversions.
AI contribution: 73%; Personal effort: 27%.
I asked AI to review how this file supports fresh exchange rates and currency conversions.
The key lesson was to verify fresh exchange rates and currency conversions instead of trusting assumptions.
*/

namespace App\Services;

use App\Models\ExchangeRate;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/** Keeps the USD→CDF rate used to show approximate prices and to convert checkouts explicitly. */
class ExchangeRateService
{
    public const CACHE_KEY = 'exchange-rate:usd-cdf';

    public function current(): ?ExchangeRate
    {
        return Cache::remember(self::CACHE_KEY, 300, static fn () => ExchangeRate::query()
            ->where('base', 'USD')->where('quote', 'CDF')
            ->orderByDesc('fetched_at')->first());
    }

    public function isFresh(?ExchangeRate $rate): bool
    {
        $maxAge = (int) config('currency.exchange_rates.max_age_hours', 72);

        return $rate !== null && $rate->fetched_at && $rate->fetched_at->gt(now()->subHours($maxAge));
    }

    public function record(float $rate, string $source, ?string $userId = null): ExchangeRate
    {
        if ($rate <= 0) {
            throw new RuntimeException('The exchange rate must be greater than zero.');
        }
        $row = ExchangeRate::create([
            'base' => 'USD', 'quote' => 'CDF', 'rate' => $rate,
            'source' => mb_substr($source, 0, 120), 'fetched_at' => now(), 'created_by' => $userId,
        ]);
        Cache::forget(self::CACHE_KEY);

        return $row;
    }

    /** Fetches the latest rate from the configured provider (open.er-api.com by default). */
    public function refreshFromProvider(): ExchangeRate
    {
        $url = (string) config('currency.exchange_rates.url');
        $response = Http::timeout(10)->acceptJson()->get($url);
        if (! $response->ok()) {
            throw new RuntimeException('The exchange-rate provider did not respond (HTTP '.$response->status().').');
        }
        $rate = (float) data_get($response->json(), 'rates.CDF');
        if ($rate <= 0) {
            throw new RuntimeException('The exchange-rate provider returned no USD→CDF rate.');
        }
        $host = parse_url($url, PHP_URL_HOST) ?: 'provider';
        $updated = data_get($response->json(), 'time_last_update_utc');

        return $this->record($rate, trim($host.($updated ? ' ('.$updated.')' : '')));
    }

    public function toApi(): array
    {
        $rate = $this->current();

        return [
            'base' => 'USD',
            'quote' => 'CDF',
            'rate' => $rate?->rate,
            'source' => $rate?->source,
            'fetchedAt' => $rate?->fetched_at?->toIso8601String(),
            'fresh' => $this->isFresh($rate),
            'supported' => config('currency.supported'),
            'default' => config('currency.default'),
            'decimals' => config('currency.decimals'),
        ];
    }
}