<?php
/*
This config sets the sender and SMTP settings for user emails.
AI contribution: 14%; Personal effort: 86%.
I used AI to check edge cases around the sender and SMTP settings for user emails.
This file taught me why clear rules matter when working with the sender and SMTP settings for user emails.
*/

return [

    'default' => env('MAIL_MAILER', 'log'),

    'mailers' => [

        'smtp' => [
            'transport' => 'smtp',
            // Symfony Mailer only knows "smtp" (STARTTLS on 587) and "smtps" (SSL on 465).
            // Older settings often say "tls" or "ssl", which made every e-mail (and so every
            // login code) fail, so those values are translated here.
            'scheme' => (static function ($scheme) {
                $scheme = strtolower(trim((string) $scheme));

                return match ($scheme) {
                    '', 'null' => null,
                    'tls', 'starttls', 'smtp' => 'smtp',
                    'ssl', 'smtps' => 'smtps',
                    default => $scheme,
                };
            })(env('MAIL_SCHEME', env('MAIL_ENCRYPTION'))),
            'url' => env('MAIL_URL'),
            'host' => env('MAIL_HOST', '127.0.0.1'),
            'port' => env('MAIL_PORT', 2525),
            'username' => env('MAIL_USERNAME'),
            'password' => env('MAIL_HOST') === 'smtp.gmail.com'
                ? preg_replace('/\s+/', '', (string) env('MAIL_PASSWORD'))
                : env('MAIL_PASSWORD'),
            'timeout' => null,
            'local_domain' => env('MAIL_EHLO_DOMAIN', parse_url((string) env('APP_URL', 'http://localhost'), PHP_URL_HOST)),
        ],

        'ses' => [
            'transport' => 'ses',
        ],

        'postmark' => [
            'transport' => 'postmark',
        ],

        'resend' => [
            'transport' => 'resend',
        ],

        'sendmail' => [
            'transport' => 'sendmail',
            'path' => env('MAIL_SENDMAIL_PATH', '/usr/sbin/sendmail -bs -i'),
        ],

        'log' => [
            'transport' => 'log',
            'channel' => env('MAIL_LOG_CHANNEL'),
        ],

        'array' => [
            'transport' => 'array',
        ],

        'failover' => [
            'transport' => 'failover',
            'mailers' => [
                'smtp',
                'log',
            ],
            'retry_after' => 60,
        ],

        'roundrobin' => [
            'transport' => 'roundrobin',
            'mailers' => [
                'ses',
                'postmark',
            ],
            'retry_after' => 60,
        ],

    ],

    'from' => [
        'address' => env('MAIL_FROM_ADDRESS', 'hello@example.com'),
        'name' => env('MAIL_FROM_NAME', env('APP_NAME', 'Laravel')),
    ],

];