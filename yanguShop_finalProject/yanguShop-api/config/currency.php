<?php
/*
This config sets supported currencies and exchange-rate rules.
AI contribution: 28%; Personal effort: 72%.
AI helped me compare possible approaches to supported currencies and exchange-rate rules.
I learned that clear handling of supported currencies and exchange-rate rules makes changes safer.
*/

return [

    'supported' => ['CDF', 'USD'],

    'default' => env('DEFAULT_CURRENCY', 'USD'),

    'decimals' => [
        'CDF' => 0,
        'USD' => 2,
        'UGX' => 0,
    ],

    'exchange_rates' => [
        'source' => env('EXCHANGE_RATE_SOURCE', 'manual'),
        'url' => env('EXCHANGE_RATE_URL', 'https://open.er-api.com/v6/latest/USD'),

        // A checkout that converts currency must use a rate no older than this (hours).
        'max_age_hours' => (int) env('EXCHANGE_RATE_MAX_AGE_HOURS', 72),

        'seed_usd_cdf' => (float) env('SEED_USD_CDF_RATE', 2317),
    ],

    'legacy_ugx_per_usd' => (float) env('LEGACY_UGX_PER_USD', 4304.41),
];