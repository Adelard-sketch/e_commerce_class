<?php
/*
This controller handles promo codes, discount rules, and usage.
AI contribution: 77%; Personal effort: 23%.
I used AI to identify where promo codes, discount rules, and usage needs careful handling.
This work showed me why promo codes, discount rules, and usage needs careful checks.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Promo;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PromoController extends Controller
{
    public function validateCode(string $code): JsonResponse
    {
        $promo = Promo::where('code', strtoupper($code))->where('active', true)->first();
        if (! $promo) {
            return ApiResponse::error('Promo code not found or inactive', 404);
        }
        if ($promo->starts_at && $promo->starts_at->isFuture()) {
            return ApiResponse::error('This promo code is not yet active', 400);
        }
        if ($promo->ends_at && $promo->ends_at->isPast()) {
            return ApiResponse::error('This promo code has expired', 400);
        }
        if ($promo->max_uses > 0 && $promo->usage_count >= $promo->max_uses) {
            return ApiResponse::error('This promo code has reached its usage limit', 400);
        }

        return response()->json([
            '_id' => $promo->id,
            'code' => $promo->code,
            'discount' => $promo->discount_type === 'percentage' && $promo->discount_percent > 0
                ? $promo->discount_percent
                : $promo->discount,
            'discountType' => $promo->discount_type,
            'currency' => $promo->currency,
            'minItems' => $promo->min_items,
            'description' => $promo->description,
            'active' => $promo->active,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $promos = Promo::query()->latest()->paginate((int) ($validated['limit'] ?? 20));

        return response()->json([
            'data' => $promos->getCollection()->map(fn (Promo $promo): array => $this->serialize($promo)),
            'pagination' => [
                'page' => $promos->currentPage(),
                'limit' => $promos->perPage(),
                'total' => $promos->total(),
                'pages' => $promos->lastPage(),
                'hasMore' => $promos->hasMorePages(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $this->validatePromo($request, true);
        $attributes = $this->attributes($validated);
        $attributes['created_by'] = $request->user()->id;
        $promo = Promo::create($attributes);

        return response()->json($this->serialize($promo), 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $promo = Promo::find($id);
        if (! $promo) {
            return response()->json(['message' => __('Promo not found')], 404);
        }
        $promo->fill($this->attributes($this->validatePromo($request, false)))->save();

        return response()->json([
            'message' => __('Promo updated'),
            'promo' => $this->serialize($promo->refresh()),
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $promo = Promo::find($id);
        if (! $promo) {
            return response()->json(['message' => __('Promo not found')], 404);
        }
        $promo->delete();

        return response()->json(['message' => __('Promo deleted'), 'promoId' => $id]);
    }

    private function validatePromo(Request $request, bool $creating): array
    {
        $request->merge([
            'code' => strtoupper(trim((string) $request->input('code'))),
        ]);

        return $request->validate([
            'code' => [$creating ? 'required' : 'sometimes', 'string', 'max:100', 'unique:fn_promos,code,'.($request->route('id') ?? 'NULL').',id'],
            'description' => ['nullable', 'string'],
            'discount' => ['nullable', 'numeric', 'min:0'],
            'discountPercent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'discountType' => ['nullable', 'in:percentage,fixed'],
            // Currency of a fixed discount; converted explicitly at checkout if the order uses the other one.
            'currency' => ['nullable', 'in:CDF,USD'],
            'minItems' => ['nullable', 'integer', 'min:1'],
            'maxUses' => ['nullable', 'integer', 'min:-1'],
            'usageCount' => ['nullable', 'integer', 'min:0'],
            'active' => ['nullable', 'boolean'],
            'firstTimeCustomersOnly' => ['nullable', 'boolean'],
            'startsAt' => ['nullable', 'date'],
            'endsAt' => ['nullable', 'date', 'after_or_equal:startsAt'],
            'agentId' => ['nullable', 'string', 'size:24'],
        ]);
    }

    private function serialize(Promo $promo): array
    {
        return [
            '_id' => $promo->id,
            'code' => $promo->code,
            'description' => $promo->description,
            'discount' => $promo->discount,
            'discountType' => $promo->discount_type,
            'currency' => $promo->currency,
            'discountPercent' => $promo->discount_percent,
            'agentId' => $promo->agent_id,
            'createdBy' => $promo->created_by,
            'active' => $promo->active,
            'firstTimeCustomersOnly' => $promo->first_time_customers_only,
            'minItems' => $promo->min_items,
            'maxUses' => $promo->max_uses,
            'usageCount' => $promo->usage_count,
            'startsAt' => $promo->starts_at,
            'endsAt' => $promo->ends_at,
            'assignedToAgent' => $promo->assigned_to_agent,
            'createdAt' => $promo->created_at,
            'updatedAt' => $promo->updated_at,
        ];
    }

    private function attributes(array $values): array
    {
        $map = [
            'code' => 'code',
            'description' => 'description',
            'discount' => 'discount',
            'discountPercent' => 'discount_percent',
            'discountType' => 'discount_type',
            'currency' => 'currency',
            'minItems' => 'min_items',
            'maxUses' => 'max_uses',
            'usageCount' => 'usage_count',
            'active' => 'active',
            'firstTimeCustomersOnly' => 'first_time_customers_only',
            'startsAt' => 'starts_at',
            'endsAt' => 'ends_at',
            'agentId' => 'agent_id',
        ];
        $attributes = [];
        foreach ($map as $input => $column) {
            if (array_key_exists($input, $values)) {
                $attributes[$column] = in_array($input, ['active', 'firstTimeCustomersOnly'], true)
                    ? filter_var($values[$input], FILTER_VALIDATE_BOOLEAN)
                    : $values[$input];
            }
        }
        if (! array_key_exists('discount', $attributes) && isset($attributes['discount_percent'])) {
            $attributes['discount'] = $attributes['discount_percent'];
        }

        return $attributes;
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');
    }
}