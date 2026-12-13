<?php
/*
This config sets external service settings, including Paystack.
AI contribution: 21%; Personal effort: 79%.
AI helped me make the purpose of external service settings, including Paystack clearer.
I learned to keep external service settings, including Paystack easy to test and maintain.
*/

return [

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'paystack' => [
        'secret_key' => env('PAYSTACK_SECRET_KEY'),
        'usd_to_ghs_rate' => (float) env('PAYSTACK_USD_GHS_RATE', 0),
        'payment_channels' => env('PAYSTACK_PAYMENT_CHANNELS', 'card,mobile_money'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];