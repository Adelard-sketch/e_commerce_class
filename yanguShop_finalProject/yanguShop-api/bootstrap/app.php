<?php
/*
This file sets up Laravel before the app handles requests.
AI contribution: 80%; Personal effort: 20%.
AI helped me describe how settings, routes, and middleware start together.
I learned this file gets Laravel ready before requests begin.
*/

use App\Core\Config\ServerConfig;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

// Server settings come from the hosting environment or a PHP settings file kept
// outside the web root (see CONFIGURATION.md). No .env file is required.
ServerConfig::load(dirname(__DIR__));

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../core/routes/web.php',
        api: __DIR__.'/../core/routes/api.php',
        commands: __DIR__.'/../core/routes/console.php',
        health: '/up',
    )
    ->withBroadcasting(
        __DIR__.'/../core/routes/channels.php',
        ['prefix' => 'api', 'middleware' => ['auth:sanctum']],
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => \App\Core\Http\Middleware\EnsureUserHasRole::class,
        ]);
        $middleware->api(append: [
            \App\Core\Http\Middleware\SetLocaleFromRequest::class,
            \App\Core\Http\Middleware\TrackLastSeen::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
    })
    ->create();

$app
    ->useAppPath(dirname(__DIR__).'/src')
    ->useEnvironmentPath(dirname(__DIR__));

// Deprecated fallback: use backend/.env.php only when it exists. New installs should
// use yangushop.config.php instead.
if (getenv('APP_ENV') !== 'testing' && is_file(dirname(__DIR__).'/.env.php')) {
    $app->loadEnvironmentFrom('.env.php');
}

return $app;
