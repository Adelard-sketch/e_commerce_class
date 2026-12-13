<?php
/*
This controller handles discounted products and deal dates.
AI contribution: 86%; Personal effort: 14%.
I used AI to check edge cases around discounted products and deal dates.
This file taught me why clear rules matter when working with discounted products and deal dates.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Support\ProductResource;
use App\Models\Deal;
use App\Models\Product;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DealController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Deal::query()->with('product.locations:id,slug,name')->orderBy('order')->latest();
        if ($request->query('active') === 'true') {
            $query->where('is_active', true)
                ->where('start_date', '<=', now())
                ->where('end_date', '>=', now());
        }

        return ApiResponse::success(
            $query->get()->map(fn (Deal $deal): array => $this->serialize($deal)),
            'Deals retrieved successfully'
        );
    }

    public function show(string $id): JsonResponse
    {
        $deal = Deal::with('product.locations:id,slug,name')->find($id);
        if (!$deal) {
            return ApiResponse::error('Deal not found', 404);
        }

        return ApiResponse::success($this->serialize($deal), 'Deal retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $this->validateDeal($request, true);
        $deal = Deal::create($this->attributes($request));
        $deal->load('product.locations:id,slug,name');

        return ApiResponse::success($this->serialize($deal), 'Deal created successfully', 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $deal = Deal::find($id);
        if (!$deal) {
            return ApiResponse::error('Deal not found', 404);
        }
        $this->validateDeal($request, false);
        $deal->fill($this->attributes($request))->save();
        $deal->refresh()->load('product.locations:id,slug,name');

        return ApiResponse::success($this->serialize($deal), 'Deal updated successfully');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $deal = Deal::find($id);
        if (!$deal) {
            return ApiResponse::error('Deal not found', 404);
        }
        $deal->delete();

        return ApiResponse::success(null, 'Deal deleted successfully');
    }

    public function toggle(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $deal = Deal::find($id);
        if (!$deal) {
            return ApiResponse::error('Deal not found', 404);
        }
        $deal->is_active = !$deal->is_active;
        $deal->save();
        $deal->load('product.locations:id,slug,name');

        return ApiResponse::success(
            $this->serialize($deal),
            'Deal '.($deal->is_active ? 'activated' : 'deactivated').' successfully'
        );
    }

    private function validateDeal(Request $request, bool $creating): void
    {
        $request->validate([
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'product' => [$creating ? 'required' : 'sometimes', 'string', 'exists:fn_products,id'],
            'originalPrice' => [$creating ? 'required' : 'sometimes', 'numeric', 'gt:0'],
            'dealPrice' => [$creating ? 'required' : 'sometimes', 'numeric', 'min:0'],
            'startDate' => [$creating ? 'nullable' : 'sometimes', 'date'],
            'endDate' => [$creating ? 'required' : 'sometimes', 'date'],
            'description' => ['nullable', 'string'],
            'isActive' => ['nullable', 'boolean'],
            'maxQuantity' => ['nullable', 'integer', 'min:0'],
            'soldQuantity' => ['nullable', 'integer', 'min:0'],
            'order' => ['nullable', 'integer'],
        ]);
    }

    private function attributes(Request $request): array
    {
        $map = [
            'title' => 'title',
            'description' => 'description',
            'product' => 'product_id',
            'originalPrice' => 'original_price',
            'dealPrice' => 'deal_price',
            'startDate' => 'start_date',
            'endDate' => 'end_date',
            'isActive' => 'is_active',
            'maxQuantity' => 'max_quantity',
            'soldQuantity' => 'sold_quantity',
            'order' => 'order',
        ];
        $attributes = [];
        foreach ($map as $input => $column) {
            if ($request->exists($input)) {
                $attributes[$column] = $input === 'isActive'
                    ? filter_var($request->input($input), FILTER_VALIDATE_BOOLEAN)
                    : $request->input($input);
            }
        }
        if (!isset($attributes['start_date']) && $request->isMethod('post')) {
            $attributes['start_date'] = now();
        }

        return $attributes;
    }

    private function serialize(Deal $deal): array
    {
        $now = now();
        $status = !$deal->is_active
            ? 'inactive'
            : ($now->lt($deal->start_date)
                ? 'upcoming'
                : ($now->gt($deal->end_date)
                    ? 'expired'
                    : ($deal->max_quantity && $deal->sold_quantity >= $deal->max_quantity
                        ? 'sold_out'
                        : 'active')));

        return [
            '_id' => $deal->id,
            'title' => $deal->title,
            'description' => $deal->description,
            'product' => $deal->product ? ProductResource::make($deal->product) : null,
            'originalPrice' => $deal->original_price,
            'dealPrice' => $deal->deal_price,
            'currency' => $deal->product?->currency ?? 'USD',
            'discountPercentage' => $deal->discount_percentage,
            'startDate' => $deal->start_date,
            'endDate' => $deal->end_date,
            'isActive' => $deal->is_active,
            'maxQuantity' => $deal->max_quantity,
            'soldQuantity' => $deal->sold_quantity,
            'remainingQuantity' => $deal->max_quantity === null
                ? null
                : max(0, $deal->max_quantity - $deal->sold_quantity),
            'status' => $status,
            'order' => $deal->order,
            'createdAt' => $deal->created_at,
            'updatedAt' => $deal->updated_at,
        ];
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');
    }
}