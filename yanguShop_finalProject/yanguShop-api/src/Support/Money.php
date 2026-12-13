<?php
/*
This helper formats safe currency amounts and conversions.
AI contribution: 42%; Personal effort: 58%.
AI helped me review the main rules behind safe currency amounts and conversions.
I learned to check safe currency amounts and conversions before relying on its result.
*/

namespace App\Support;

/** Currency helpers. CDF and USD are never mixed without an explicit conversion. */
final class Money
{
    /** @return list<string> */
    public static function supported(): array
    {
        return config('currency.supported', ['CDF', 'USD']);
    }

    public static function isSupported(?string $currency): bool
    {
        return in_array(strtoupper((string) $currency), self::supported(), true);
    }

    /** Uppercases a currency code and falls back to the default for empty or unknown values. */
    public static function normalizeCurrency(?string $currency): string
    {
        $currency = strtoupper(trim((string) $currency));

        return self::isSupported($currency) ? $currency : (string) config('currency.default', 'USD');
    }

    public static function decimals(string $currency): int
    {
        return (int) (config('currency.decimals.'.strtoupper($currency)) ?? 2);
    }

    /** Rounds an amount to the precision used by its currency. */
    public static function round(float $amount, string $currency): float
    {
        return round($amount, self::decimals($currency));
    }

    /**
     * Converts between USD and CDF with an explicit USD→CDF rate.
     * Throws when asked to convert anything else, so mistakes cannot pass silently.
     */
    public static function convert(float $amount, string $from, string $to, float $usdToCdf): float
    {
        $from = strtoupper($from);
        $to = strtoupper($to);
        if ($from === $to) {
            return self::round($amount, $to);
        }
        if ($usdToCdf <= 0) {
            throw new \InvalidArgumentException('A positive exchange rate is required.');
        }

        return match ([$from, $to]) {
            ['USD', 'CDF'] => self::round($amount * $usdToCdf, 'CDF'),
            ['CDF', 'USD'] => self::round($amount / $usdToCdf, 'USD'),
            default => throw new \InvalidArgumentException("Unsupported conversion {$from} → {$to}."),
        };
    }
}