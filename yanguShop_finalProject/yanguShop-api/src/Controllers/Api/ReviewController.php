<?php
/*
This controller handles customer ratings and product feedback.
AI contribution: 82%; Personal effort: 18%.
I used AI to check edge cases around customer ratings and product feedback.
This file taught me why clear rules matter when working with customer ratings and product feedback.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Product;
use App\Models\Review;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Request $request, string $productId): JsonResponse
    {
        $validated = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        if (! Product::whereKey($productId)->exists()) {
            return response()->json(['message' => __('Product not found')], 404);
        }

        $reviews = Review::query()
            ->from('fn_reviews as reviews')
            ->leftJoin('fn_users as users', 'reviews.user_id', '=', 'users.id')
            ->where('reviews.product_id', $productId)
            ->orderByDesc('reviews.created_at')
            ->paginate((int) ($validated['limit'] ?? 10), [
                'reviews.*',
                'users.name as user_name',
                'users.email as user_email',
            ]);

        return response()->json([
            'data' => $reviews->getCollection()->map(static function (Review $review): array {
                return [
                    '_id' => $review->id,
                    'product' => $review->product_id,
                    'user' => $review->user_name ? [
                        '_id' => $review->user_id,
                        'name' => $review->user_name,
                        'email' => $review->user_email,
                    ] : null,
                    'rating' => $review->rating,
                    'title' => $review->title,
                    'comment' => $review->comment,
                    'helpful' => $review->helpful,
                    'verified' => $review->verified,
                    'createdAt' => $review->created_at,
                    'updatedAt' => $review->updated_at,
                ];
            }),
            'pagination' => [
                'total' => $reviews->total(),
                'page' => $reviews->currentPage(),
                'limit' => $reviews->perPage(),
                'pages' => $reviews->lastPage(),
            ],
        ]);
    }

    public function store(Request $request, string $productId): JsonResponse
    {
        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'title' => ['nullable', 'string', 'max:255'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);
        if (! Product::whereKey($productId)->exists()) {
            return response()->json(['message' => __('Product not found')], 404);
        }

        $review = Review::create([
            'product_id' => $productId,
            'user_id' => $request->user()->id,
            ...$validated,
        ]);

        return response()->json([
            '_id' => $review->id,
            'product' => $review->product_id,
            'user' => $review->user_id,
            'rating' => $review->rating,
            'title' => $review->title,
            'comment' => $review->comment,
            'helpful' => $review->helpful,
            'verified' => $review->verified,
            'createdAt' => $review->created_at,
            'updatedAt' => $review->updated_at,
        ], 201);
    }
}