<?php
/*
This route file sends requests to api behavior.
AI contribution: 34%; Personal effort: 66%.
AI helped me make the purpose of api behavior clearer.
I learned to keep api behavior easy to test and maintain.
*/

use App\Controllers\Api\AdminDashboardController;
use App\Controllers\Api\AgentController;
use App\Controllers\Api\ApartmentController;
use App\Controllers\Api\AuthController;
use App\Controllers\Api\BannerController;
use App\Controllers\Api\ChatController;
use App\Controllers\Api\CurrencyController;
use App\Controllers\Api\LocationController;
use App\Controllers\Api\PublicConfigController;
use App\Controllers\Api\CategoryShowcaseController;
use App\Controllers\Api\DealController;
use App\Controllers\Api\OrderController;
use App\Controllers\Api\PaymentController;
use App\Controllers\Api\ProductController;
use App\Controllers\Api\PromoController;
use App\Controllers\Api\RentalBookingController;
use App\Controllers\Api\ReviewController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:10,1')->prefix('auth')->group(function (): void {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
    Route::post('/login/verify', [AuthController::class, 'verifyLogin']);
    Route::post('/verify', [AuthController::class, 'verifyEmail']);
    Route::post('/resend', [AuthController::class, 'resendVerification']);
    Route::post('/forgot', [AuthController::class, 'forgotPassword']);
    Route::post('/reset', [AuthController::class, 'resetPassword']);
});

Route::get('/config/public', [PublicConfigController::class, 'show']);
Route::get('/currency', [CurrencyController::class, 'show']);
Route::get('/locations', [LocationController::class, 'index']);

Route::get('/products/featured', [ProductController::class, 'featured']);
Route::get('/products/categories', [ProductController::class, 'categories']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{id}/related', [ProductController::class, 'related']);
Route::get('/products/{id}/ratings', [ProductController::class, 'ratings']);
Route::get('/products/{id}/reviews', [ReviewController::class, 'index']);
Route::get('/products/{id}', [ProductController::class, 'show']);

Route::get('/apartments', [ApartmentController::class, 'index']);
Route::get('/apartments/search', [ApartmentController::class, 'index']);
Route::middleware('throttle:20,1')->group(function (): void {
    Route::post('/apartments/{id}/contact', [ApartmentController::class, 'recordContact']);
});

Route::get('/banners', [BannerController::class, 'index']);
Route::get('/banners/{id}', [BannerController::class, 'show']);
Route::get('/category-showcases', [CategoryShowcaseController::class, 'index']);
Route::get('/category-showcases/{id}', [CategoryShowcaseController::class, 'show']);
Route::get('/deals', [DealController::class, 'index']);
Route::get('/deals/{id}', [DealController::class, 'show']);
Route::get('/promo/validate/{code}', [PromoController::class, 'validateCode']);
Route::post('/payments/paystack/webhook', [PaymentController::class, 'paystackWebhook']);

Route::middleware('auth:sanctum')->group(function (): void {
    Route::get('/user', fn (Request $request) => AuthController::publicUser($request->user()));
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::patch('/auth/preferences', [AuthController::class, 'updatePreferences']);

    Route::get('/chats', [ChatController::class, 'index']);
    Route::get('/chats/unread-count', [ChatController::class, 'unreadCount']);
    Route::post('/chats', [ChatController::class, 'store'])->middleware('throttle:10,1');
    Route::get('/chats/{id}', [ChatController::class, 'show']);
    Route::patch('/chats/{id}', [ChatController::class, 'update']);
    Route::get('/chats/{id}/messages', [ChatController::class, 'messages']);
    Route::post('/chats/{id}/messages', [ChatController::class, 'send'])->middleware('throttle:30,1');
    Route::post('/chats/{id}/read', [ChatController::class, 'markRead'])->middleware('throttle:120,1');
    Route::post('/chats/{id}/typing', [ChatController::class, 'typing'])->middleware('throttle:40,1');

    Route::post('/orders', [OrderController::class, 'store']);
    Route::get('/orders/user/my-orders', [OrderController::class, 'myOrders']);
    Route::get('/orders/user/dashboard', [OrderController::class, 'userDashboard']);
    Route::post('/products/{id}/reviews', [ReviewController::class, 'store']);
    Route::post('/apartments/{id}/rental-requests', [RentalBookingController::class, 'store'])->middleware('throttle:10,1');
    Route::get('/rental-requests/mine', [RentalBookingController::class, 'mine']);

    Route::post('/payments/initiate', [PaymentController::class, 'initiate']);
    Route::get('/payments/{id}/status', [PaymentController::class, 'show']);

    Route::post('/agents', [AgentController::class, 'store']);
    Route::middleware('role:agent')->group(function (): void {
        Route::get('/agents/dashboard', [AgentController::class, 'dashboard']);
        Route::get('/agents/referrals', [AgentController::class, 'referrals']);
        Route::get('/agents/rental-requests', [RentalBookingController::class, 'agentIndex']);
        Route::patch('/agents/rental-requests/{id}/tour', [RentalBookingController::class, 'updateAgentTour']);
    });

    Route::middleware('role:admin')->group(function (): void {
        Route::get('/admin/dashboard', [AdminDashboardController::class, 'show']);
        // can the server save and show pictures? (added with Claude, Anthropic AI, 13 December 2026)
        Route::get('/admin/media/health', [\App\Controllers\MediaController::class, 'health'])->middleware('throttle:10,1');

        Route::get('/admin/locations', [LocationController::class, 'adminIndex']);
        Route::post('/admin/locations', [LocationController::class, 'store']);
        Route::put('/admin/locations/{id}', [LocationController::class, 'update']);

        Route::get('/admin/exchange-rates', [CurrencyController::class, 'history']);
        Route::post('/admin/exchange-rates', [CurrencyController::class, 'store']);
        Route::post('/admin/exchange-rates/refresh', [CurrencyController::class, 'refresh'])->middleware('throttle:6,1');
        Route::get('/admin/price-conversions', [CurrencyController::class, 'conversions']);
        Route::post('/admin/price-conversions/review', [CurrencyController::class, 'reviewConversions']);

        Route::get('/admin/products', [ProductController::class, 'adminIndex']);
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{id}', [ProductController::class, 'update']);
        Route::post('/products/{id}', [ProductController::class, 'update']);
        Route::patch('/products/{id}/toggle', [ProductController::class, 'toggle']);
        Route::delete('/products/{id}', [ProductController::class, 'destroy']);

        Route::get('/admin/apartments', [ApartmentController::class, 'adminIndex']);
        Route::get('/apartments/admin/stats', [ApartmentController::class, 'stats']);
        Route::post('/apartments/upload/images', [ApartmentController::class, 'uploadImages']);
        Route::post('/apartments/bulk', [ApartmentController::class, 'bulk']);
        Route::post('/apartments', [ApartmentController::class, 'store']);
        Route::put('/apartments/{id}', [ApartmentController::class, 'update']);
        Route::patch('/apartments/{id}/status', [ApartmentController::class, 'updateStatus']);
        Route::delete('/apartments/{id}', [ApartmentController::class, 'destroy']);
        Route::get('/admin/apartment-inquiries', [ApartmentController::class, 'inquiries']);
        Route::patch('/admin/apartment-inquiries/{id}', [ApartmentController::class, 'updateInquiry']);
        Route::get('/admin/rental-requests', [RentalBookingController::class, 'adminIndex']);
        Route::patch('/admin/rental-requests/{id}', [RentalBookingController::class, 'updateAdmin']);
        Route::patch('/admin/rental-requests/{id}/payout', [RentalBookingController::class, 'recordPayout']);

        Route::get('/orders/stats', [OrderController::class, 'stats']);
        Route::get('/orders', [OrderController::class, 'index']);
        Route::patch('/orders/{id}/status', [OrderController::class, 'updateStatus']);

        Route::get('/agents/promos', [PromoController::class, 'index']);
        Route::post('/agents/promos', [PromoController::class, 'store']);
        Route::get('/agents', [AgentController::class, 'index']);
        Route::get('/agents/{id}', [AgentController::class, 'show']);
        Route::post('/admin/agents', [AgentController::class, 'adminStore']);
        Route::post('/agents/{id}/approve', [AgentController::class, 'approve']);
        Route::post('/agents/{id}/reject', [AgentController::class, 'reject']);
        Route::put('/agents/{id}', [AgentController::class, 'update']);
        Route::post('/agents/{id}/deactivate', [AgentController::class, 'deactivate']);
        Route::delete('/agents/{id}', [AgentController::class, 'destroy']);

        Route::post('/banners', [BannerController::class, 'store']);
        Route::put('/banners/{id}', [BannerController::class, 'update']);
        Route::delete('/banners/{id}', [BannerController::class, 'destroy']);
        Route::patch('/banners/{id}/toggle', [BannerController::class, 'toggle']);

        Route::post('/category-showcases', [CategoryShowcaseController::class, 'store']);
        Route::put('/category-showcases/{id}', [CategoryShowcaseController::class, 'update']);
        Route::delete('/category-showcases/{id}', [CategoryShowcaseController::class, 'destroy']);
        Route::patch('/category-showcases/{id}/toggle', [CategoryShowcaseController::class, 'toggle']);

        Route::post('/deals', [DealController::class, 'store']);
        Route::put('/deals/{id}', [DealController::class, 'update']);
        Route::delete('/deals/{id}', [DealController::class, 'destroy']);
        Route::patch('/deals/{id}/toggle', [DealController::class, 'toggle']);

        Route::get('/admin/promos', [PromoController::class, 'index']);
        Route::post('/admin/promos', [PromoController::class, 'store']);
        Route::put('/admin/promos/{id}', [PromoController::class, 'update']);
        Route::delete('/admin/promos/{id}', [PromoController::class, 'destroy']);

        Route::get('/payments/stats/overview', [PaymentController::class, 'stats']);
        Route::put('/payments/{id}/status', [PaymentController::class, 'updateStatus']);
        Route::get('/payments', [PaymentController::class, 'index']);
    });

    // Order detail (owner or admin, checked in the controller). Registered last so the
    Route::get('/orders/{id}', [OrderController::class, 'show']);
});

// Placed after the admin routes so /apartments/admin/stats is not captured as an id.
Route::get('/apartments/{id}', [ApartmentController::class, 'show']);