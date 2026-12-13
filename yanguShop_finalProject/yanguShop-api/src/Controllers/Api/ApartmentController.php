<?php
/*
This controller handles rental listings, details, and city filters.
AI contribution: 76%; Personal effort: 24%.
With AI, I checked the expected behavior around rental listings, details, and city filters.
I learned to keep rental listings, details, and city filters aligned with the rest of the app.
Pictures are saved through ImageStore, which reports a failed save instead of dropping it (changed with Claude, Anthropic AI, 13 December 2026).
*/

namespace App\Controllers\Api;

use App\Services\ImageStore;
use App\Controllers\Controller;
use App\Models\Apartment;
use App\Models\ApartmentInquiry;
use App\Support\ApartmentResource;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use App\Models\Location;
use App\Services\ExchangeRateService;
use App\Support\Money;

class ApartmentController extends Controller
{
    private const SORTS = [
        'newest' => ['created_at', 'desc'],
        '-createdAt' => ['created_at', 'desc'],
        'oldest' => ['created_at', 'asc'],
        'createdAt' => ['created_at', 'asc'],
        'price_asc' => ['price', 'asc'],
        'price' => ['price', 'asc'],
        'price_desc' => ['price', 'desc'],
        '-price' => ['price', 'desc'],
        'title' => ['title', 'asc'],
        'title_asc' => ['title', 'asc'],
        'views' => ['views', 'desc'],
        '-views' => ['views', 'desc'],
    ];

    /** Public listing: active apartments only, cached briefly per query. */
    public function index(Request $request): JsonResponse
    {
        $filters = $this->validateFilters($request);
        $key = 'apartments:list:'.Apartment::cacheVersion().':'.md5(json_encode($filters));

        $payload = Cache::remember($key, 60, function () use ($filters): array {
            $query = Apartment::query()->where('status', 'active');
            $this->applyFilters($query, $filters);

            return $this->paginate($query, $filters, false);
        });

        return ApiResponse::success($payload, 'Apartments retrieved');
    }

    /** Admin listing: every status, with stats for the management screen. */
    public function adminIndex(Request $request): JsonResponse
    {
        $filters = $this->validateFilters($request);
        $query = Apartment::query();
        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }
        $this->applyFilters($query, $filters);

        return ApiResponse::success($this->paginate($query, $filters, true), 'Apartments retrieved');
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $apartment = Apartment::find($id);
        $isAdmin = $request->user('sanctum')?->role === 'admin';

        if (! $apartment || (! $isAdmin && $apartment->status !== 'active')) {
            return ApiResponse::error('Apartment not found', 404);
        }

        $apartment->load('city:id,slug,name');
        if (! $isAdmin) {
            Apartment::whereKey($apartment->id)->increment('views');
        }

        return ApiResponse::success(ApartmentResource::make($apartment, true, $isAdmin), 'Apartment retrieved');
    }

    public function store(Request $request): JsonResponse
    {
        $attributes = $this->validated($request, true);
        $attributes['created_by'] = $request->user()->id;

        $apartment = Apartment::create($attributes);

        return ApiResponse::success(ApartmentResource::make($apartment->load('city:id,slug,name'), true, true), 'Apartment created', 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $apartment = Apartment::find($id);
        if (! $apartment) {
            return ApiResponse::error('Apartment not found', 404);
        }

        $previousImages = $apartment->images ?? [];
        $apartment->fill($this->validated($request, false))->save();
        $this->deleteLocalImages(array_diff($previousImages, $apartment->images ?? []));

        return ApiResponse::success(ApartmentResource::make($apartment->refresh()->load('city:id,slug,name'), true, true), 'Apartment updated');
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(Apartment::STATUSES)]]);
        $apartment = Apartment::find($id);
        if (! $apartment) {
            return ApiResponse::error('Apartment not found', 404);
        }

        $apartment->update(['status' => $data['status']]);

        return ApiResponse::success(ApartmentResource::make($apartment), 'Apartment status updated');
    }

    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:200'],
            'ids.*' => ['string', 'max:24'],
            'action' => ['required', Rule::in(['status', 'delete', 'feature', 'unfeature'])],
            'status' => ['required_if:action,status', Rule::in(Apartment::STATUSES)],
        ]);

        $apartments = Apartment::whereIn('id', $data['ids'])->get();
        DB::transaction(function () use ($apartments, $data): void {
            foreach ($apartments as $apartment) {
                match ($data['action']) {
                    'delete' => $this->deleteApartment($apartment),
                    'feature' => $apartment->update(['featured' => true]),
                    'unfeature' => $apartment->update(['featured' => false]),
                    default => $apartment->update(['status' => $data['status']]),
                };
            }
        });

        return ApiResponse::success(['affected' => $apartments->count()], 'Bulk action applied');
    }

    public function destroy(string $id): JsonResponse
    {
        $apartment = Apartment::find($id);
        if (! $apartment) {
            return ApiResponse::error('Apartment not found', 404);
        }

        $this->deleteApartment($apartment);

        return ApiResponse::success(null, 'Apartment deleted');
    }

    public function stats(): JsonResponse
    {
        $byStatus = Apartment::query()
            ->selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->pluck('count', 'status');
        $totals = Apartment::query()
            ->selectRaw('COUNT(*) as total, COALESCE(SUM(views),0) as views, COALESCE(SUM(contact_count),0) as contacts, COALESCE(SUM(CASE WHEN featured = 1 THEN 1 ELSE 0 END),0) as featured')
            ->first();

        return ApiResponse::success([
            'overview' => [
                'total' => (int) $totals->total,
                'active' => (int) ($byStatus['active'] ?? 0),
                'inactive' => (int) ($byStatus['inactive'] ?? 0),
                'rented' => (int) ($byStatus['rented'] ?? 0),
                'featured' => (int) $totals->featured,
                'totalViews' => (int) $totals->views,
                'totalContacts' => (int) $totals->contacts,
                'averagePriceByCurrency' => Apartment::query()->selectRaw('currency, AVG(price) as avg')->groupBy('currency')
                    ->pluck('avg', 'currency')->map(fn ($v, $c) => Money::round((float) $v, (string) $c))->all(),
                'byCity' => Apartment::query()->leftJoin('fn_locations as l', 'l.id', '=', 'fn_apartments.location_id')
                    ->selectRaw("COALESCE(l.name, '') as city, COUNT(*) as count")->groupBy('l.name')->pluck('count', 'city')->all(),
                'newInquiries' => ApartmentInquiry::where('status', 'new')->count(),
            ],
        ], 'Apartment stats retrieved');
    }

    public function uploadImages(Request $request): JsonResponse
    {
        $request->validate([
            'images' => ['required', 'array', 'min:1', 'max:10'],
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $urls = [];
        $files = $request->file('images');
        if (! is_array($files)) {
            $files = $request->file('apartmentImages');
        }
        foreach (is_array($files) ? $files : [] as $file) {
            $urls[] = ImageStore::save($file, 'apartments');
        }

        return ApiResponse::success(['images' => $urls, 'urls' => $urls], 'Images uploaded', 201);
    }

    public function recordContact(string $id): JsonResponse
    {
        $updated = Apartment::whereKey($id)->where('status', '!=', 'inactive')->increment('contact_count');

        return $updated
            ? ApiResponse::success(null, 'Contact recorded')
            : ApiResponse::error('Apartment not found', 404);
    }

    public function tour(Request $request, string $id): JsonResponse
    {
        return $this->createInquiry($request, $id, 'tour');
    }

    public function message(Request $request, string $id): JsonResponse
    {
        return $this->createInquiry($request, $id, 'message');
    }

    public function inquiries(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['new', 'contacted', 'closed', 'all'])],
            'apartment' => ['nullable', 'string', 'max:24'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $query = ApartmentInquiry::query()->with('apartment:id,title,location')->latest();
        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }
        if (! empty($filters['apartment'])) {
            $query->where('apartment_id', $filters['apartment']);
        }
        $page = $query->paginate((int) ($filters['limit'] ?? 20));

        return ApiResponse::success([
            'inquiries' => $page->getCollection()->map(fn (ApartmentInquiry $inquiry): array => [
                '_id' => $inquiry->id,
                'type' => $inquiry->type,
                'name' => $inquiry->name,
                'email' => $inquiry->email,
                'phone' => $inquiry->phone,
                'message' => $inquiry->message,
                'preferredDate' => $inquiry->preferred_date?->toDateString(),
                'preferredTime' => $inquiry->preferred_time,
                'status' => $inquiry->status,
                'apartment' => $inquiry->apartment ? [
                    '_id' => $inquiry->apartment->id,
                    'title' => $inquiry->apartment->title,
                    'location' => $inquiry->apartment->location,
                ] : null,
                'createdAt' => $inquiry->created_at,
            ]),
            'pagination' => $this->paginationMeta($page),
        ], 'Inquiries retrieved');
    }

    public function updateInquiry(Request $request, string $id): JsonResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in(['new', 'contacted', 'closed'])]]);
        $inquiry = ApartmentInquiry::find($id);
        if (! $inquiry) {
            return ApiResponse::error('Inquiry not found', 404);
        }
        $inquiry->update($data);

        return ApiResponse::success(['_id' => $inquiry->id, 'status' => $inquiry->status], 'Inquiry updated');
    }

    private function createInquiry(Request $request, string $id, string $type): JsonResponse
    {
        $apartment = Apartment::whereKey($id)->where('status', 'active')->first();
        if (! $apartment) {
            return ApiResponse::error('This apartment is not available', 404);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'message' => [$type === 'message' ? 'required' : 'nullable', 'string', 'max:2000'],
            'date' => [$type === 'tour' ? 'required' : 'nullable', 'date', 'after_or_equal:today'],
            'preferredDate' => ['nullable', 'date', 'after_or_equal:today'],
            'time' => ['nullable', 'string', 'max:20'],
            'preferredTime' => ['nullable', 'string', 'max:20'],
        ]);

        $inquiry = ApartmentInquiry::create([
            'apartment_id' => $apartment->id,
            'user_id' => $request->user('sanctum')?->id,
            'type' => $type,
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'message' => $data['message'] ?? null,
            'preferred_date' => $data['date'] ?? $data['preferredDate'] ?? null,
            'preferred_time' => $data['time'] ?? $data['preferredTime'] ?? null,
        ]);
        Apartment::whereKey($apartment->id)->increment('contact_count');

        $label = $type === 'tour' ? 'Tour request sent' : 'Message sent to the landlord';

        return ApiResponse::success(['_id' => $inquiry->id], $label, 201);
    }

    private function validateFilters(Request $request): array
    {
        return $request->validate([
            'q' => ['nullable', 'string', 'max:200'],
            'search' => ['nullable', 'string', 'max:200'],
            'location' => ['nullable', 'string', 'max:150'],
            'city' => ['nullable', 'string', 'max:60'],
            'preferCity' => ['nullable', 'string', 'max:60'],
            'neighborhood' => ['nullable', 'string', 'max:120'],
            'priceCurrency' => ['nullable', 'in:CDF,USD'],
            'type' => ['nullable', 'string', 'max:30'],
            'status' => ['nullable', 'string', Rule::in([...Apartment::STATUSES, 'all'])],
            'available' => ['nullable', Rule::in([...Apartment::AVAILABILITY, 'all'])],
            'minPrice' => ['nullable', 'numeric', 'min:0'],
            'maxPrice' => ['nullable', 'numeric', 'min:0'],
            'bedrooms' => ['nullable', 'integer', 'min:0', 'max:50'],
            'minBedrooms' => ['nullable', 'integer', 'min:0', 'max:50'],
            'featured' => ['nullable', Rule::in(['true', 'false', '1', '0', 'all'])],
            'sort' => ['nullable', 'string', 'max:20'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
    }

    private function applyFilters(Builder $query, array $filters): void
    {
        $term = trim((string) ($filters['q'] ?? $filters['search'] ?? ''));
        if ($term !== '') {
            $query->where(function (Builder $inner) use ($term): void {
                $like = '%'.$term.'%';
                $inner->where('title', 'like', $like)->orWhere('location', 'like', $like)->orWhere('neighborhood', 'like', $like);
            });
        }
        if (! empty($filters['location'])) {
            $query->where('location', 'like', '%'.$filters['location'].'%');
        }
        if (! empty($filters['city']) && $filters['city'] !== 'all') {
            $city = Location::findByKey($filters['city']);
            $query->where('location_id', $city?->id ?? '__none__');
        }
        if (! empty($filters['neighborhood'])) {
            $query->where('neighborhood', 'like', '%'.$filters['neighborhood'].'%');
        }
        if (! empty($filters['preferCity']) && ($prefer = Location::findByKey($filters['preferCity']))) {
            $query->orderByRaw('CASE WHEN location_id = ? THEN 0 ELSE 1 END', [$prefer->id]);
        }
        if (! empty($filters['type']) && $filters['type'] !== 'all') {
            $query->where('type', $filters['type']);
        }
        if (! empty($filters['available']) && $filters['available'] !== 'all') {
            $query->where('available', $filters['available']);
        }
        $rate = (float) (app(ExchangeRateService::class)->current()?->rate ?? 0);
        $usdExpr = $rate > 0 ? "(CASE WHEN currency = 'CDF' THEN price / ".sprintf('%.6F', $rate)." ELSE price END)" : 'price';
        $toUsd = static fn (float $amount): float => ($filters['priceCurrency'] ?? 'USD') === 'CDF' && $rate > 0 ? $amount / $rate : $amount;
        if (isset($filters['minPrice'])) {
            $query->whereRaw("{$usdExpr} >= CAST(? AS DECIMAL(20,6))", [$toUsd((float) $filters['minPrice'])]);
        }
        if (isset($filters['maxPrice'])) {
            $query->whereRaw("{$usdExpr} <= CAST(? AS DECIMAL(20,6))", [$toUsd((float) $filters['maxPrice'])]);
        }
        if (isset($filters['bedrooms'])) {
            $query->where('bedrooms', (int) $filters['bedrooms']);
        }
        if (isset($filters['minBedrooms'])) {
            $query->where('bedrooms', '>=', (int) $filters['minBedrooms']);
        }
        if (isset($filters['featured']) && $filters['featured'] !== 'all') {
            $query->where('featured', in_array($filters['featured'], ['true', '1'], true));
        }

        [$column, $direction] = self::SORTS[$filters['sort'] ?? 'newest'] ?? self::SORTS['newest'];
        if ($column === 'price') {
            $query->orderByRaw("{$usdExpr} {$direction}");
        } else {
            $query->orderBy($column, $direction);
        }
        $query->orderBy('id')->with('city:id,slug,name');
    }

    private function paginate(Builder $query, array $filters, bool $includePrivate): array
    {
        $page = $query->paginate((int) ($filters['limit'] ?? 12));

        return [
            'apartments' => $page->getCollection()
                ->map(fn (Apartment $apartment): array => ApartmentResource::make($apartment, $includePrivate, $includePrivate))
                ->all(),
            'pagination' => $this->paginationMeta($page),
        ];
    }

    private function paginationMeta($page): array
    {
        return [
            'total' => $page->total(),
            'page' => $page->currentPage(),
            'limit' => $page->perPage(),
            'pages' => $page->lastPage(),
        ];
    }

    private function validated(Request $request, bool $creating): array
    {
        if ($request->filled('currency')) {
            $request->merge(['currency' => strtoupper((string) $request->input('currency'))]);
        }
        $required = $creating ? 'required' : 'sometimes';
        $data = $request->validate([
            'title' => [$required, 'string', 'min:3', 'max:200'],
            'description' => [$required, 'string', 'min:10', 'max:5000'],
            'type' => ['nullable', Rule::in(Apartment::TYPES)],
            'location' => [$required, 'string', 'max:255'],
            'locationId' => [$creating ? 'required' : 'sometimes', 'string', 'size:24', 'exists:fn_locations,id'],
            'neighborhood' => ['nullable', 'string', 'max:120'],
            'price' => [$required, 'numeric', 'min:0', 'max:100000000000'],
            'minimumRentalMonths' => ['sometimes', 'integer', 'min:1', 'max:24'],
            'currency' => [$required, Rule::in(Money::supported())],
            'size' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'bedrooms' => [$required, 'integer', 'min:0', 'max:50'],
            'bathrooms' => [$required, 'integer', 'min:0', 'max:50'],
            'floor' => ['nullable', 'integer', 'min:-5', 'max:300'],
            'images' => [$creating ? 'required' : 'nullable', 'array', 'min:1', 'max:15'],
            'images.*' => ['nullable', 'string', 'max:2048'],
            'amenities' => ['nullable', 'array', 'max:40'],
            'amenities.*' => ['nullable', 'string', 'max:100'],
            'available' => ['nullable', Rule::in(Apartment::AVAILABILITY)],
            'availableDate' => ['nullable', 'date'],
            'landlord' => ['nullable', 'array'],
            'landlord.name' => ['nullable', 'string', 'max:150'],
            'landlord.phone' => ['nullable', 'string', 'max:40'],
            'landlord.email' => ['nullable', 'email', 'max:255'],
            'featured' => ['nullable', 'boolean'],
            'status' => ['nullable', Rule::in(Apartment::STATUSES)],
        ]);

        $map = [
            'availableDate' => 'available_date',
            'locationId' => 'location_id',
            'minimumRentalMonths' => 'minimum_rental_months',
        ];
        $attributes = [];
        foreach ($data as $key => $value) {
            $attributes[$map[$key] ?? $key] = $value;
        }
        if (array_key_exists('images', $attributes)) {
            $attributes['images'] = array_values(array_filter(
                array_map(static fn ($v) => trim((string) $v), $attributes['images'] ?? []),
                static fn (string $url): bool => $url !== '' && ! preg_match('~^/storage/?$~', $url)
            ));
        }
        if (array_key_exists('amenities', $attributes)) {
            $attributes['amenities'] = array_values(array_unique(array_filter(array_map(static fn ($v) => trim((string) $v), $attributes['amenities'] ?? []))));
        }
        if (isset($attributes['price'])) {
            $currency = Money::normalizeCurrency($attributes['currency'] ?? $request->input('currency'));
            $attributes['price'] = Money::round((float) $attributes['price'], $currency);
        }
        if (array_key_exists('size', $attributes) && $attributes['size'] === null) {
            $attributes['size'] = 0;
        }
        if ($creating) {
            $attributes['size'] ??= 0;
            $attributes['images'] ??= [];
            $attributes['amenities'] ??= [];
            $attributes['landlord'] ??= [];
        }

        return $attributes;
    }

    private function deleteApartment(Apartment $apartment): void
    {
        $images = $apartment->images ?? [];
        $apartment->delete();
        $this->deleteLocalImages($images);
    }

    private function deleteLocalImages(array $urls): void
    {
        foreach ($urls as $url) {
            ImageStore::delete($url); // database picture or file in storage/app/public
        }
    }
}