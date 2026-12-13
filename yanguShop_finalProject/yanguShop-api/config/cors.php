<?php
/*
This config sets which shop addresses may call the API.
AI contribution: 17%; Personal effort: 83%.
I asked AI to review how this file supports which shop addresses may call the API.
The key lesson was to verify which shop addresses may call the API instead of trusting assumptions.
*/

$frontendUrls = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) env('FRONTEND_URL', 'http://localhost:3000'))
)));
$frontendOrigins = array_map(static function (string $url): string {
    $parts = parse_url($url);
    if ($parts === false || ! isset($parts['scheme'], $parts['host'])) {
        throw new InvalidArgumentException('FRONTEND_URL must contain absolute URLs.');
    }

    $origin = strtolower($parts['scheme']).'://'.strtolower($parts['host']);

    return isset($parts['port']) ? $origin.':'.$parts['port'] : $origin;
}, $frontendUrls);
$origins = array_values(array_unique(array_merge(
    $frontendOrigins,
    ['http://localhost:3000', 'http://localhost:3001']
)));

return [
    'paths' => ['api/*', 'sanctum/csrf-cookie'],
    'allowed_methods' => ['*'],
    'allowed_origins' => $origins,
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 86400,
    'supports_credentials' => true,
];