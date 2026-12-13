<?php
/*
This controller handles catalog search, stock, reviews, and city availability.
AI contribution: 81%; Personal effort: 19%.
AI helped me compare possible approaches to catalog search, stock, reviews, and city availability.
I learned that clear handling of catalog search, stock, reviews, and city availability makes changes safer.
Pictures are saved through ImageStore, which reports a failed save instead of dropping it (changed with Claude, Anthropic AI, 13 December 2026).
*/

namespace App\Controllers\Api;

use App\Services\ImageStore;
use App\Controllers\Controller;
use App\Support\ProductResource;
use App\Models\Location;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['nullable', 'string', 'max:100'],
            'search' => ['nullable', 'string', 'max:200'],
            'minPrice' => ['nullable', 'numeric', 'min:0'],
            'maxPrice' => ['nullable', 'numeric', 'min:0'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1'],
            'sort' => ['nullable', 'string'],
            'location' => ['nullable', 'string', 'max:60'],
            'onlyAvailable' => ['nullable', 'boolean'],
            // Currency that minPrice/maxPrice are expressed in (prices are compared after conversion).
            'priceCurrency' => ['nullable', 'in:CDF,USD'],
        ]);
        $validated['_rate'] = app(\App\Services\ExchangeRateService::class)->current()?->rate;

        $key = 'products:list:'.Product::cacheVersion().':'.md5(json_encode($validated));

        return response()->json(Cache::remember($key, 60, fn (): array => $this->publicListing($validated)));
    }

    private function publicListing(array $validated): array
    {
        $query = Product::query()->where('is_active', true);
        $category = $validated['category'] ?? null;

        if ($category && strtolower($category) !== 'all') {
            $query->whereRaw('LOWER(category) = ?', [Str::lower($category)]);
        }
        if (! empty($validated['search'])) {
            $term = '%'.$validated['search'].'%';
            $query->where(fn ($inner) => $inner->where('name', 'like', $term)
                ->orWhere('category', 'like', $term)
                ->orWhere('short_description', 'like', $term));
        }
        $location = Location::findByKey($validated['location'] ?? null);
        if ($location) {
            $this->orderByAvailability($query, $location->id);
            if (! empty($validated['onlyAvailable'])) {
                $query->whereHas('locations', fn ($q) => $q->where('fn_locations.id', $location->id));
            }
        }

        $rate = (float) ($validated['_rate'] ?? 0);
        $usdExpr = $rate > 0 ? "(CASE WHEN currency = 'CDF' THEN price / ".sprintf('%.6F', $rate)." ELSE price END)" : 'price';
        $filterCurrency = $validated['priceCurrency'] ?? 'USD';
        $toUsd = static fn (float $amount): float => $filterCurrency === 'CDF' && $rate > 0 ? $amount / $rate : $amount;
        if (isset($validated['minPrice'])) {
            $query->whereRaw("{$usdExpr} >= CAST(? AS DECIMAL(20,6))", [$toUsd((float) $validated['minPrice'])]);
        }
        if (isset($validated['maxPrice'])) {
            $query->whereRaw("{$usdExpr} <= CAST(? AS DECIMAL(20,6))", [$toUsd((float) $validated['maxPrice'])]);
        }

        $sorts = [
            'price_asc' => [$usdExpr, 'asc'],
            'price_desc' => [$usdExpr, 'desc'],
            'newest' => ['created_at', 'desc'],
            'oldest' => ['created_at', 'asc'],
            'name_asc' => ['name', 'asc'],
            'name_desc' => ['name', 'desc'],
        ];
        [$column, $direction] = $sorts[$validated['sort'] ?? 'newest'] ?? $sorts['newest'];
        $query->orderByRaw("{$column} {$direction}")->orderBy('id');
        $query->with('locations:id,slug,name');

        $limit = min(100, (int) ($validated['limit'] ?? 12));
        $products = $query->paginate($limit);

        return [
            'data' => $products->getCollection()->map(
                static fn (Product $product): array => ProductResource::make($product, $location?->id)
            )->all(),
            'pagination' => [
                'total' => $products->total(),
                'page' => $products->currentPage(),
                'limit' => $products->perPage(),
                'pages' => $products->lastPage(),
            ],
        ];
    }

    /** Available in the city first, then not yet assigned to any city, then other cities. */
    private function orderByAvailability($query, string $locationId): void
    {
        $query->orderByRaw(
            'CASE WHEN EXISTS (SELECT 1 FROM fn_product_locations pl WHERE pl.product_id = fn_products.id AND pl.location_id = ?) THEN 0
                  WHEN NOT EXISTS (SELECT 1 FROM fn_product_locations pl2 WHERE pl2.product_id = fn_products.id) THEN 1
                  ELSE 2 END',
            [$locationId]
        );
    }

    /** Admin catalogue view: includes inactive products, search by name/SKU, stock filters. */
    public function adminIndex(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:200'],
            'category' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:all,active,inactive'],
            'stock' => ['nullable', 'in:all,in,low,out'],
            'featured' => ['nullable', 'in:all,1,0,true,false'],
            'sort' => ['nullable', 'string', 'max:20'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
            'location' => ['nullable', 'string', 'max:60'],
            'currency' => ['nullable', 'in:CDF,USD'],
        ]);

        $query = Product::query()->with('locations:id,slug,name');
        if (! empty($validated['location'])) {
            if ($validated['location'] === 'none') {
                $query->whereDoesntHave('locations');
            } elseif ($loc = Location::findByKey($validated['location'])) {
                $query->whereHas('locations', fn ($q) => $q->where('fn_locations.id', $loc->id));
            }
        }
        if (! empty($validated['currency'])) {
            $query->where('currency', $validated['currency']);
        }
        if (! empty($validated['search'])) {
            $term = '%'.$validated['search'].'%';
            $query->where(fn ($inner) => $inner->where('name', 'like', $term)->orWhere('sku', 'like', $term));
        }
        if (! empty($validated['category']) && $validated['category'] !== 'all') {
            $query->whereRaw('LOWER(category) = ?', [Str::lower($validated['category'])]);
        }
        match ($validated['status'] ?? 'all') {
            'active' => $query->where('is_active', true),
            'inactive' => $query->where('is_active', false),
            default => null,
        };
        match ($validated['stock'] ?? 'all') {
            'in' => $query->where('stock', '>', 5),
            'low' => $query->whereBetween('stock', [1, 5]),
            'out' => $query->where('stock', '<=', 0),
            default => null,
        };
        if (isset($validated['featured']) && $validated['featured'] !== 'all') {
            $query->where('is_featured', in_array($validated['featured'], ['1', 'true'], true));
        }

        $sorts = [
            'newest' => ['created_at', 'desc'],
            'oldest' => ['created_at', 'asc'],
            'name_asc' => ['name', 'asc'],
            'name_desc' => ['name', 'desc'],
            'price_asc' => ['price', 'asc'],
            'price_desc' => ['price', 'desc'],
            'stock_asc' => ['stock', 'asc'],
            'stock_desc' => ['stock', 'desc'],
        ];
        [$column, $direction] = $sorts[$validated['sort'] ?? 'newest'] ?? $sorts['newest'];
        $products = $query->orderBy($column, $direction)->orderBy('id')->paginate((int) ($validated['limit'] ?? 20));

        $summary = Product::query()->selectRaw(
            'COUNT(*) as total,
             COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END),0) as active,
             COALESCE(SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END),0) as out_of_stock,
             COALESCE(SUM(CASE WHEN stock BETWEEN 1 AND 5 THEN 1 ELSE 0 END),0) as low_stock'
        )->first();

        return response()->json([
            'data' => $products->getCollection()->map(
                static fn (Product $product): array => ProductResource::make($product)
            ),
            'pagination' => [
                'total' => $products->total(),
                'page' => $products->currentPage(),
                'limit' => $products->perPage(),
                'pages' => $products->lastPage(),
            ],
            'summary' => [
                'total' => (int) $summary->total,
                'active' => (int) $summary->active,
                'inactive' => (int) $summary->total - (int) $summary->active,
                'outOfStock' => (int) $summary->out_of_stock,
                'lowStock' => (int) $summary->low_stock,
            ],
        ]);
    }

    /** Distinct categories, used by shop and admin filters. */
    public function categories(): JsonResponse
    {
        $categories = Cache::remember('products:categories:'.Product::cacheVersion(), 600, fn (): array => Product::query()
            ->where('is_active', true)
            ->whereNotNull('category')
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->all());

        return response()->json(['data' => $categories]);
    }

    public function toggle(string $id): JsonResponse
    {
        $product = Product::find($id);
        if (! $product) {
            return response()->json(['message' => __('Product not found')], 404);
        }
        $product->is_active = ! $product->is_active;
        $product->save();

        return response()->json(ProductResource::make($product));
    }

    public function featured(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $limit = (int) ($validated['limit'] ?? 20);
        $payload = Cache::remember('products:featured:'.Product::cacheVersion().':'.$limit, 300, fn (): array => Product::query()
            ->with('locations:id,slug,name')
            ->where('is_active', true)
            ->where('is_featured', true)
            ->latest()
            ->limit($limit)
            ->get()
            ->map(static fn (Product $product): array => ProductResource::make($product))
            ->all());

        return response()->json($payload);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $product = Product::query()
            ->where('id', $id)
            ->orWhere('sku', $id)
            ->orWhere('slug', $id)
            ->first();

        $isAdmin = $request->user('sanctum')?->role === 'admin';
        if (! $product || (! $product->is_active && ! $isAdmin)) {
            return response()->json(['message' => __('api.not_found')], 404);
        }
        $product->load('locations:id,slug,name');
        $location = Location::findByKey($request->query('location'));

        $distribution = DB::table('fn_reviews as reviews')
            ->select('rating', DB::raw('COUNT(*) as count'))
            ->where('product_id', $product->id)
            ->groupBy('rating')
            ->pluck('count', 'rating');
        $recentReviews = DB::table('fn_reviews as reviews')
            ->leftJoin('fn_users as users', 'reviews.user_id', '=', 'users.id')
            ->where('reviews.product_id', $product->id)
            ->orderByDesc('reviews.created_at')
            ->limit(3)
            ->get([
                'reviews.id as _id',
                'reviews.rating',
                'reviews.comment',
                'reviews.created_at as createdAt',
                'users.name as userName',
            ]);

        return response()->json([
            'product' => ProductResource::make($product, $location?->id),
            'rating' => $this->ratingSummary($distribution),
            'recentReviews' => $recentReviews,
        ]);
    }

    public function related(string $id): JsonResponse
    {
        $product = Product::find($id);
        if (! $product) {
            return response()->json(['message' => __('Not found')], 404);
        }

        $items = Product::query()
            ->with('locations:id,slug,name')
            ->where('is_active', true)
            ->where('category', $product->category)
            ->where('id', '<>', $product->id)
            ->latest()
            ->limit(8)
            ->get()
            ->map(static fn (Product $item): array => ProductResource::make($item));

        return response()->json(['data' => $items]);
    }

    public function ratings(string $id): JsonResponse
    {
        if (! Product::whereKey($id)->exists()) {
            return response()->json(['message' => __('Not found')], 404);
        }

        $distribution = DB::table('fn_reviews as reviews')
            ->select('rating', DB::raw('COUNT(*) as count'))
            ->where('product_id', $id)
            ->groupBy('rating')
            ->pluck('count', 'rating');

        return response()->json($this->ratingSummary($distribution));
    }

    public function store(Request $request): JsonResponse
    {
        $this->requireAdmin($request);
        $this->validateProduct($request, true);
        $attributes = $this->productAttributes($request);
        $this->storeImage($request, $attributes);
        $attributes['slug'] = $this->uniqueSlug($attributes['name']);

        $product = Product::create($attributes);
        if ($request->exists('locations')) {
            $product->locations()->sync($request->input('locations', []));
        }

        return response()->json(ProductResource::make($product->load('locations:id,slug,name')), 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->requireAdmin($request);
        $product = Product::find($id);
        if (! $product) {
            return response()->json(['message' => __('Product not found')], 404);
        }
        $this->validateProduct($request, false);

        $previousImages = array_filter([$product->image, ...($product->images ?? [])]);
        $attributes = $this->productAttributes($request);
        $this->storeImage($request, $attributes);
        if (isset($attributes['name']) && ! $request->filled('slug')) {
            $attributes['slug'] = $this->uniqueSlug($attributes['name'], $product->id);
        }
        $product->fill($attributes)->save();
        if ($request->exists('locations')) {
            $product->locations()->sync($request->input('locations', []));
            Cache::forever('products:version', (string) microtime(true));
        }
        $this->deleteLocalImages(array_diff($previousImages, array_filter([$product->image, ...($product->images ?? [])])));

        return response()->json(ProductResource::make($product->refresh()->load('locations:id,slug,name')));
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->requireAdmin($request);
        $product = Product::find($id);
        if (! $product) {
            return response()->json(['message' => __('Product not found')], 404);
        }

        $images = array_filter([$product->image, ...($product->images ?? [])]);
        $product->delete();
        $this->deleteLocalImages($images);

        return response()->json(['message' => __('Product deleted successfully')]);
    }

    private function validateProduct(Request $request, bool $creating): void
    {
        if (is_string($request->input('locations'))) {
            $decoded = json_decode($request->input('locations'), true);
            $request->merge(['locations' => is_array($decoded) ? $decoded : []]);
        }
        if ($request->filled('currency')) {
            $request->merge(['currency' => strtoupper((string) $request->input('currency'))]);
        }
        $request->validate([
            'name' => [$creating ? 'required' : 'sometimes', 'string', 'min:2', 'max:200'],
            'price' => [$creating ? 'required' : 'sometimes', 'numeric', 'min:0', 'max:100000000000'],
            'currency' => [$creating ? 'required' : 'sometimes', 'in:'.implode(',', \App\Support\Money::supported())],
            'locations' => ['nullable', 'array', 'max:50'],
            'locations.*' => ['string', 'size:24', 'exists:fn_locations,id'],
            'category' => [$creating ? 'required' : 'sometimes', 'string', 'max:100'],
            'subcategory' => ['nullable', 'string', 'max:100'],
            'sku' => ['nullable', 'string', 'max:100', \Illuminate\Validation\Rule::unique('fn_products', 'sku')->ignore($request->route('id'))],
            'originalPrice' => ['nullable', 'numeric', 'min:0', 'max:100000000000'],
            'stockCount' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'stock' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'isFeatured' => ['nullable', 'boolean'],
            'isActive' => ['nullable', 'boolean'],
            'description' => ['nullable', 'string', 'max:5000'],
            'shortDescription' => ['nullable', 'string', 'max:500'],
            'image' => $request->hasFile('image')
                ? ['image', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120']
                : [$creating && ! $request->hasFile('gallery') ? 'required' : 'nullable', 'string', 'max:2048', static function (string $attribute, mixed $value, \Closure $fail): void {
                    if (preg_match('~^/storage/?$~', (string) $value)) {
                        $fail('Choose a real main product image.');
                    }
                }],
            'gallery' => ['nullable', 'array', 'max:8'],
            'gallery.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);
    }

    private function productAttributes(Request $request): array
    {
        $aliases = [
            'shortDescription' => 'short_description',
            'originalPrice' => 'original_price',
            'stockCount' => 'stock_count',
            'stock' => 'stock',
            'inStock' => 'in_stock',
            'reviewsCount' => 'reviews_count',
            'isActive' => 'is_active',
            'isFeatured' => 'is_featured',
            'isOnSale' => 'is_on_sale',
            'metaTitle' => 'meta_title',
            'metaDescription' => 'meta_description',
            'wishlistCount' => 'wishlist_count',
            'areaSqm' => 'area_sqm',
            'rentPeriod' => 'rent_period',
            'alcoholContent' => 'alcohol_content',
        ];
        $allowed = array_merge([
            'name', 'slug', 'sku', 'description', 'price', 'currency', 'category',
            'subcategory', 'tags', 'image', 'images', 'shop', 'rating', 'reviews',
            'inventory', 'keywords', 'views', 'purchases', 'location', 'coordinates',
            'bedrooms', 'bathrooms', 'available', 'type', 'volume', 'region',
        ], array_keys($aliases));
        $attributes = [];

        foreach ($allowed as $key) {
            if ($request->exists($key)) {
                $value = $request->input($key);
                $attributes[$aliases[$key] ?? $key] = $this->decodeJsonValue($value);
            }
        }

        if (isset($attributes['currency'])) {
            $attributes['currency'] = \App\Support\Money::normalizeCurrency($attributes['currency']);
        }
        $currency = $attributes['currency'] ?? \App\Support\Money::normalizeCurrency($request->input('currency'));
        foreach (['price', 'original_price'] as $money) {
            if (isset($attributes[$money]) && $attributes[$money] !== '' && $attributes[$money] !== null) {
                $attributes[$money] = \App\Support\Money::round((float) $attributes[$money], $currency);
            }
        }

        $stock = $attributes['stock_count'] ?? $attributes['stock'] ?? null;
        if ($stock !== null) {
            $attributes['stock'] = (int) $stock;
            $attributes['stock_count'] = (int) $stock;
            $attributes['in_stock'] = (int) $stock > 0;
        }

        return $attributes;
    }

    private function storeImage(Request $request, array &$attributes): void
    {
        foreach (['image', 'mainImage', 'main_image'] as $field) {
            if ($request->hasFile($field)) {
                $attributes['image'] = ImageStore::save($request->file($field), 'products');
                break;
            }
        }

        if ($request->hasFile('gallery')) {
            $images = is_array($attributes['images'] ?? null) ? $attributes['images'] : [];
            foreach ($request->file('gallery') as $file) {
                $images[] = ImageStore::save($file, 'products');
            }
            $attributes['images'] = array_values($images);
        }
        if (array_key_exists('images', $attributes) && ! is_array($attributes['images'])) {
            $attributes['images'] = [];
        }
        if (array_key_exists('images', $attributes)) {
            $attributes['images'] = array_values(array_filter(
                $attributes['images'],
                static fn (mixed $url): bool => is_string($url) && $url !== '' && ! preg_match('~^/storage/?$~', $url)
            ));
        }
        if (array_key_exists('image', $attributes)
            && (! is_string($attributes['image']) || preg_match('~^/storage/?$~', $attributes['image']))) {
            unset($attributes['image']);
        }
        if (! array_key_exists('image', $attributes) && ! empty($attributes['images'])) {
            $attributes['image'] = $attributes['images'][0];
        }
    }

    private function deleteLocalImages(array $urls): void
    {
        foreach ($urls as $url) {
            ImageStore::delete($url); // database picture or file in storage/app/public
        }
    }

    private function decodeJsonValue(mixed $value): mixed
    {
        if (! is_string($value)) {
            return $value;
        }

        $decoded = json_decode($value, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $value;
    }

    private function uniqueSlug(string $name, ?string $exceptId = null): string
    {
        $base = Str::slug($name);
        $slug = $base;
        $suffix = 1;
        $query = static fn (string $value) => Product::where('slug', $value);

        while (($existing = $query($slug)->first()) && $existing->id !== $exceptId) {
            $slug = $base.'-'.$suffix++;
        }

        return $slug;
    }

    private function requireAdmin(Request $request): void
    {
        if ($request->user()?->role !== 'admin') {
            abort(403, __('Access denied'));
        }
    }

    private function ratingSummary($distribution): array
    {
        $result = ['average' => 0, 'count' => 0, 'distribution' => [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0]];
        $weighted = 0;
        foreach ($distribution as $rating => $count) {
            $rating = (int) $rating;
            $count = (int) $count;
            $result['distribution'][$rating] = $count;
            $result['count'] += $count;
            $weighted += $rating * $count;
        }
        if ($result['count'] > 0) {
            $result['average'] = round($weighted / $result['count'], 2);
        }

        return $result;
    }
}