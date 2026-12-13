<?php
/*
This controller handles delivery cities and location choices.
AI contribution: 73%; Personal effort: 27%.
AI suggestions helped me keep the handling of delivery cities and location choices consistent.
A useful lesson was to test delivery cities and location choices with good and bad inputs.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Location;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

/** Cities served by the marketplace. New DRC cities are added here, not in code. */
class LocationController extends Controller
{
    public function index(): JsonResponse
    {
        $locations = Cache::remember('locations:active', 600, static fn () => Location::query()
            ->where('is_active', true)->orderBy('sort_order')->orderBy('name')->get()
            ->map->toApi()->values()->all());

        return response()->json(['locations' => $locations]);
    }

    public function adminIndex(): JsonResponse
    {
        $locations = Location::query()->orderBy('sort_order')->orderBy('name')
            ->withCount('products')
            ->get();

        return response()->json(['locations' => $locations->map(fn (Location $l) => [
            ...$l->toApi(),
            'productCount' => (int) $l->products_count,
            'apartmentCount' => \App\Models\Apartment::query()->where('location_id', $l->id)->count(),
        ])->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        $location = Location::create($this->validated($request));

        return response()->json(['location' => $location->toApi()], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $location = Location::query()->findOrFail($id);
        $location->update($this->validated($request, $location));

        return response()->json(['location' => $location->toApi()]);
    }

    private function validated(Request $request, ?Location $location = null): array
    {
        $data = $request->validate([
            'name' => [$location ? 'sometimes' : 'required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9-]+$/', Rule::unique('fn_locations', 'slug')->ignore($location?->id)],
            'province' => ['nullable', 'string', 'max:120'],
            'country' => ['nullable', 'string', 'size:2'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'deliveryInfo' => ['nullable', 'array'],
            'deliveryInfo.fr' => ['nullable', 'string', 'max:300'],
            'deliveryInfo.en' => ['nullable', 'string', 'max:300'],
            'deliveryInfo.sw' => ['nullable', 'string', 'max:300'],
            'isActive' => ['nullable', 'boolean'],
            'sortOrder' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ]);

        $out = [];
        foreach (['name' => 'name', 'slug' => 'slug', 'province' => 'province', 'latitude' => 'latitude',
            'longitude' => 'longitude', 'deliveryInfo' => 'delivery_info', 'isActive' => 'is_active', 'sortOrder' => 'sort_order'] as $in => $col) {
            if ($request->exists($in)) {
                $out[$col] = $data[$in] ?? null;
            }
        }
        if (isset($data['country'])) {
            $out['country'] = strtoupper($data['country']);
        }
        if (array_key_exists('slug', $out) && ! $out['slug']) {
            unset($out['slug']);
        }

        return $out;
    }
}