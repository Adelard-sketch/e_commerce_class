<?php
/*
This controller handles safe settings shown to the storefront.
AI contribution: 85%; Personal effort: 15%.
AI helped me make the purpose of safe settings shown to the storefront clearer.
I learned to keep safe settings shown to the storefront easy to test and maintain.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use Illuminate\Http\JsonResponse;

/**
 * Settings the browser needs. Only public values are returned here: never app secrets,
 * database, SMTP or payment credentials.
 */
class PublicConfigController extends Controller
{
    public function show(): JsonResponse
    {
        $driver = (string) config('broadcasting.default');
        $realtime = ['driver' => 'polling', 'pollInterval' => (int) config('broadcasting.poll_interval', 4)];

        if ($driver === 'reverb' && config('broadcasting.connections.reverb.key')) {
            $client = config('broadcasting.client.reverb');
            $realtime = [
                'driver' => 'reverb',
                'key' => config('broadcasting.connections.reverb.key'),
                'host' => $client['host'],
                'port' => (int) $client['port'],
                'scheme' => $client['scheme'],
                'pollInterval' => (int) config('broadcasting.poll_interval', 4),
            ];
        } elseif ($driver === 'pusher' && config('broadcasting.connections.pusher.key')) {
            $realtime = [
                'driver' => 'pusher',
                'key' => config('broadcasting.connections.pusher.key'),
                'cluster' => config('broadcasting.connections.pusher.options.cluster'),
                'pollInterval' => (int) config('broadcasting.poll_interval', 4),
            ];
        }

        $options = array_filter(array_map(
            'trim',
            explode(',', strtolower((string) config('services.paystack.payment_channels', 'card,mobile_money')))
        ));
        $paymentMethods = [];
        if (in_array('card', $options, true)) {
            $paymentMethods[] = 'card';
        }
        if (in_array('mobile_money', $options, true)) {
            $paymentMethods[] = 'mobile';
        }

        return response()->json([
            'appName' => config('app.name'),
            'defaultLocale' => 'fr',
            'locales' => ['fr', 'en', 'sw'],
            'currencies' => config('currency.supported'),
            'defaultCurrency' => config('currency.default'),
            'realtime' => $realtime,
            'paymentMethods' => $paymentMethods ?: ['card'],
        ])->header('Cache-Control', 'public, max-age=300');
    }
}