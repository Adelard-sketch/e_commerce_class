<?php
/*
This controller handles exchange-rate updates and currency conversion.
AI contribution: 75%; Personal effort: 25%.
AI helped me review the main rules behind exchange-rate updates and currency conversion.
I learned to check exchange-rate updates and currency conversion before relying on its result.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\ExchangeRate;
use App\Models\PriceConversion;
use App\Services\ExchangeRateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class CurrencyController extends Controller
{
    public function __construct(private readonly ExchangeRateService $rates) {}

    /** Public: supported currencies and the current USD→CDF rate with its source and time. */
    public function show(): JsonResponse
    {
        return response()->json($this->rates->toApi());
    }

    public function history(): JsonResponse
    {
        $rows = ExchangeRate::query()->where('base', 'USD')->where('quote', 'CDF')
            ->orderByDesc('fetched_at')->limit(30)->get();

        return response()->json([
            'current' => $this->rates->toApi(),
            'history' => $rows->map->toApi()->values(),
            'providerSource' => config('currency.exchange_rates.source'),
            'pendingPriceReviews' => PriceConversion::query()->whereNull('reviewed_at')->count(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'rate' => ['required', 'numeric', 'min:1', 'max:1000000'],
            'source' => ['nullable', 'string', 'max:100'],
        ]);
        $this->rates->record((float) $validated['rate'], $validated['source'] ?? __('currency.manual_source', ['name' => $request->user()->name]), $request->user()->id);

        return response()->json($this->rates->toApi(), 201);
    }

    public function refresh(): JsonResponse
    {
        try {
            $this->rates->refreshFromProvider();
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('currency.refresh_failed')], 502);
        }

        return response()->json($this->rates->toApi());
    }

    /** Prices converted from UGX by the DRC migration, for admins to check. */
    public function conversions(Request $request): JsonResponse
    {
        $page = PriceConversion::query()
            ->when(! $request->boolean('all'), fn ($q) => $q->whereNull('reviewed_at'))
            ->orderBy('entity_type')->orderBy('entity_id')->paginate(50);

        return response()->json([
            'conversions' => $page->getCollection()->map->toApi()->values(),
            'pagination' => ['page' => $page->currentPage(), 'pages' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function reviewConversions(Request $request): JsonResponse
    {
        $validated = $request->validate(['ids' => ['nullable', 'array', 'max:500'], 'ids.*' => ['integer']]);
        $query = PriceConversion::query()->whereNull('reviewed_at');
        if (! empty($validated['ids'])) {
            $query->whereIn('id', $validated['ids']);
        }
        $count = $query->update(['reviewed_at' => now(), 'reviewed_by' => $request->user()->id]);

        return response()->json(['reviewed' => $count]);
    }
}