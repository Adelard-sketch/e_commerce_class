<?php
/*
This route file sends requests to web behavior.
AI contribution: 38%; Personal effort: 62%.
AI suggestions helped me keep the handling of web behavior consistent.
A useful lesson was to test web behavior with good and bad inputs.
*/

use App\Controllers\MediaController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return response()->json([
        'message' => 'YanguShop API',
        'status' => 'running',
        'health' => '/health',
        'docs' => '/api',
    ]);
});

Route::get('/health', function () {
    DB::connection()->getPdo();

    return response()->json([
        'status' => 'healthy',
        'timestamp' => now()->toISOString(),
        'uptime' => defined('LARAVEL_START') ? microtime(true) - LARAVEL_START : null,
        'version' => config('app.version', '1.0.0'),
        'database' => ['state' => 'connected'],
        'environment' => app()->environment(),
    ]);
});

// Uploaded pictures, read straight from storage/app/public (no symbolic link needed). The shop asks
// for /uploaded-storage/...; /storage/... answers the same way where the public/storage link is missing.
// These requests need no session or cookies. (Changed with Claude, Anthropic AI, 13 December 2026.)
$noSession = [
    \Illuminate\Cookie\Middleware\EncryptCookies::class,
    \Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse::class,
    \Illuminate\Session\Middleware\StartSession::class,
    \Illuminate\View\Middleware\ShareErrorsFromSession::class,
    \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
];
// Pictures saved in the database (all new uploads): /media/<id>. /media/missing is the "No picture yet" image.
Route::get('/media/{id}', [MediaController::class, 'picture'])->where('id', '[A-Za-z0-9]+(\\.[A-Za-z0-9]{2,4})?')->withoutMiddleware($noSession);
Route::get('/uploaded-storage/{path}', [MediaController::class, 'show'])->where('path', '.+')->withoutMiddleware($noSession);
Route::get('/storage/{path}', [MediaController::class, 'show'])->where('path', '.+')->withoutMiddleware($noSession);

Route::get('/api', function () {
    return response()->json([
        'message' => 'E-commerce Platform API',
        'version' => '2.0.0',
        'endpoints' => [
            'auth' => '/api/auth',
            'products' => '/api/products',
            'health' => '/health',
        ],
        'migrationStatus' => 'in-progress',
    ]);
});