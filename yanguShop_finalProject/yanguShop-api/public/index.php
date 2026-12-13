<?php
/*
This file starts Laravel when the API receives a web request.
AI contribution: 23%; Personal effort: 77%.
With AI, I checked the expected behavior around This file starts Laravel when the API receives a web request.
I learned to keep This file starts Laravel when the API receives a web request aligned with the rest of the app.
*/

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$backendPath = getenv('YANGUSHOP_BACKEND_PATH');

if ($backendPath === false || $backendPath === '') {
    $home = getenv('HOME') ?: ($_SERVER['HOME'] ?? null);
    $candidates = array_filter([
        $home ? rtrim($home, '/\\').'/yanguShop-api' : null,
        dirname(__DIR__),
        dirname(__DIR__, 2).'/yanguShop-api',
        dirname(__DIR__, 3).'/yanguShop-api',
    ]);

    $backendPath = '';
    foreach (array_unique($candidates) as $candidate) {
        if (is_file($candidate.'/vendor/autoload.php') && is_file($candidate.'/bootstrap/app.php')) {
            $backendPath = $candidate;
            break;
        }
    }

    if ($backendPath === '') {
        $backendPath = dirname(__DIR__);
    }
}

$backendPath = rtrim($backendPath, DIRECTORY_SEPARATOR);

if (! is_file($backendPath.'/vendor/autoload.php') || ! is_file($backendPath.'/bootstrap/app.php')) {
    throw new RuntimeException('Laravel backend files were not found.');
}

if (file_exists($maintenance = $backendPath.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

require $backendPath.'/vendor/autoload.php';

/** @var Application $app */
$app = require_once $backendPath.'/bootstrap/app.php';

$app->usePublicPath(__DIR__);
try {
    $app->handleRequest(Request::capture());
} catch (\Throwable $e) {
    $line = sprintf(
        "[%s] %s %s %s: %s\n%s\n",
        gmdate('Y-m-d H:i:s'),
        $_SERVER['REQUEST_METHOD'] ?? 'CLI',
        $_SERVER['REQUEST_URI'] ?? '',
        $e::class,
        $e->getMessage(),
        $e->getTraceAsString()
    );
    @file_put_contents($backendPath.'/storage/logs/public-entry.log', $line, FILE_APPEND);
    error_log($line);
}