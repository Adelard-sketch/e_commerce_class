<?php
/*
This config sets private settings used by the hosted app.
AI contribution: 20%; Personal effort: 80%.
I used AI to identify where private settings used by the hosted app needs careful handling.
This work showed me why private settings used by the hosted app needs careful checks.
*/

return [
    'APP_NAME' => 'YanguShop',
    'APP_ENV' => 'production',
    'APP_DEBUG' => false,
    'APP_KEY' => 'base64:FRbedVGwgyokOa8NFAgfFsSPvPvtevIJwOmmB8jsWW8=',
    'APP_URL' => 'http://169.239.251.102:442/~borauzima.adelard/ecommerce-class/yanguShop-api',
    'FRONTEND_URL' => 'http://169.239.251.102:442/~borauzima.adelard/ecommerce-class/yanguShop',
    'APP_LOCALE' => 'fr',
    'APP_FALLBACK_LOCALE' => 'en',

    'DB_CONNECTION' => 'mysql',
    'DB_HOST' => 'localhost',
    'DB_PORT' => '3306',
    'DB_DATABASE' => 'ecommerce_2026A_borauzima_adelard',
    'DB_USERNAME' => 'borauzima.adelard',
    'DB_PASSWORD' => 'AdelNeema1$',

    'SESSION_DRIVER' => 'array',
    'CACHE_STORE' => 'file', // 'file' keeps product lists and rates cached between visits (faster pages)
    'QUEUE_CONNECTION' => 'sync',
    'FILESYSTEM_DISK' => 'public',
    'LOG_CHANNEL' => 'stderr',
    'LOG_LEVEL' => 'warning',

    'MAIL_MAILER' => 'smtp',
    'MAIL_SCHEME' => 'smtp', // 'smtp' for port 587 (STARTTLS), 'smtps' for port 465
    'MAIL_HOST' => 'smtp.gmail.com',
    'MAIL_PORT' => '587',
    'MAIL_USERNAME' => 'adelardborauzima7@gmail.com',
    'MAIL_PASSWORD' => 'zwgd fagp okbp eztp',
    'MAIL_FROM_ADDRESS' => 'adelardborauzima7@gmail.com',
    'MAIL_FROM_NAME' => 'YanguShop',

    'BROADCAST_CONNECTION' => 'null',
    'CHAT_POLL_INTERVAL' => '4',

    'DEFAULT_CURRENCY' => 'USD',
    'EXCHANGE_RATE_SOURCE' => 'manual',
    'EXCHANGE_RATE_URL' => 'https://open.er-api.com/v6/latest/USD',
    'EXCHANGE_RATE_MAX_AGE_HOURS' => '72',
    'SEED_USD_CDF_RATE' => '2317',

    'PAYSTACK_SECRET_KEY' => 'sk_test_0e5fe77ad7abf71772c6978ccf53a30ff0096f20',
    'PAYSTACK_PAYMENT_CHANNELS' => 'card,mobile_money',
    'PAYSTACK_USD_GHS_RATE' => '12',
];
