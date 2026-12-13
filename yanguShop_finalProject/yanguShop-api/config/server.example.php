<?php
/*
This config sets private settings needed to deploy a new server.
AI contribution: 15%; Personal effort: 85%.
AI helped me compare possible approaches to private settings needed to deploy a new server.
I learned that clear handling of private settings needed to deploy a new server makes changes safer.
*/

return [
    'APP_NAME' => 'YanguShop',
    'APP_ENV' => 'production',
    'APP_DEBUG' => false,
    'APP_KEY' => 'base64:CHANGE_ME',
    'APP_URL' => 'https://example.edu/~account/ecommerce-class/yanguShop-api',
    'FRONTEND_URL' => 'https://example.edu/~account/ecommerce-class/yanguShop',
    'APP_LOCALE' => 'fr',
    'APP_FALLBACK_LOCALE' => 'en',

    'DB_CONNECTION' => 'mysql',
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_DATABASE' => 'CHANGE_ME',
    'DB_USERNAME' => 'CHANGE_ME',
    'DB_PASSWORD' => 'CHANGE_ME',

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
    'MAIL_USERNAME' => 'CHANGE_ME',
    'MAIL_PASSWORD' => 'CHANGE_ME',
    'MAIL_FROM_ADDRESS' => 'CHANGE_ME',
    'MAIL_FROM_NAME' => 'YanguShop',

    'BROADCAST_CONNECTION' => 'null',
    'CHAT_POLL_INTERVAL' => '4',

    'PUSHER_APP_ID' => '',
    'PUSHER_APP_KEY' => '',
    'PUSHER_APP_SECRET' => '',
    'PUSHER_APP_CLUSTER' => 'eu',

    'REVERB_APP_ID' => '',
    'REVERB_APP_KEY' => '',
    'REVERB_APP_SECRET' => '',
    'REVERB_HOST' => '127.0.0.1',
    'REVERB_PORT' => '8080',
    'REVERB_SCHEME' => 'http',
    'REVERB_PUBLIC_HOST' => '',
    'REVERB_PUBLIC_PORT' => '443',
    'REVERB_PUBLIC_SCHEME' => 'https',

    'DEFAULT_CURRENCY' => 'USD',
    'EXCHANGE_RATE_SOURCE' => 'manual',
    'EXCHANGE_RATE_MAX_AGE_HOURS' => '72',

    'PAYSTACK_SECRET_KEY' => '',
    'PAYSTACK_PAYMENT_CHANNELS' => 'card,mobile_money',
    'PAYSTACK_USD_GHS_RATE' => '',
];