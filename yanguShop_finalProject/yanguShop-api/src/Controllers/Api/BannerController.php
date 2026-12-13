<?php
/*
This controller handles storefront banner content and visibility.
AI contribution: 86%; Personal effort: 14%.
AI helped me compare possible approaches to storefront banner content and visibility.
I learned that clear handling of storefront banner content and visibility makes changes safer.
Pictures are saved through ImageStore, which reports a failed save instead of dropping it (changed with Claude, Anthropic AI, 13 December 2026).
*/

namespace App\Controllers\Api;

use App\Services\ImageStore;
use App\Controllers\Controller;
use App\Models\Banner;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class BannerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Banner::query()->orderBy('order')->latest();
        if ($request->query('active') === 'true') {
            $query->where('is_active', true);
        }

        return ApiResponse::success(
            $query->get()->map(fn (Banner $banner): array => $this->serialize($banner)),
            'Banners retrieved successfully'
        );
    }

    public function show(string $id): JsonResponse
    {
        $banner = Banner::find($id);
        if (!$banner) {
            return ApiResponse::error('Banner not found', 404);
        }

        return ApiResponse::success($this->serialize($banner), 'Banner retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $this->validateBanner($request, true);
        $banner = Banner::create($this->attributes($request));

        return ApiResponse::success($this->serialize($banner), 'Banner created successfully', 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $banner = Banner::find($id);
        if (!$banner) {
            return ApiResponse::error('Banner not found', 404);
        }
        $this->validateBanner($request, false);
        $banner->fill($this->attributes($request))->save();

        return ApiResponse::success($this->serialize($banner->refresh()), 'Banner updated successfully');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $banner = Banner::find($id);
        if (!$banner) {
            return ApiResponse::error('Banner not found', 404);
        }
        $this->removeStoredImage($banner->image);
        $banner->delete();

        return ApiResponse::success(null, 'Banner deleted successfully');
    }

    public function toggle(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $banner = Banner::find($id);
        if (!$banner) {
            return ApiResponse::error('Banner not found', 404);
        }
        $banner->is_active = !$banner->is_active;
        $banner->save();

        return ApiResponse::success(
            $this->serialize($banner),
            'Banner '.($banner->is_active ? 'activated' : 'deactivated').' successfully'
        );
    }

    private function validateBanner(Request $request, bool $creating): void
    {
        $request->validate([
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'image' => $request->hasFile('image')
                ? ['image', 'max:10240']
                : [$creating ? 'required' : 'nullable', 'string', 'max:2048'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'buttonText' => ['nullable', 'string', 'max:255'],
            'buttonLink' => ['nullable', 'string', 'max:2048'],
            'position' => ['nullable', 'in:left,center,right'],
            'isActive' => ['nullable', 'boolean'],
            'order' => ['nullable', 'integer'],
            'startDate' => ['nullable', 'date'],
            'endDate' => ['nullable', 'date'],
            'category' => ['nullable', 'string', 'max:255'],
        ]);
    }

    private function attributes(Request $request): array
    {
        $map = [
            'title' => 'title',
            'subtitle' => 'subtitle',
            'description' => 'description',
            'buttonText' => 'button_text',
            'buttonLink' => 'button_link',
            'position' => 'position',
            'isActive' => 'is_active',
            'order' => 'order',
            'startDate' => 'start_date',
            'endDate' => 'end_date',
            'category' => 'category',
        ];
        $attributes = [];
        foreach ($map as $input => $column) {
            if ($request->exists($input)) {
                $attributes[$column] = $input === 'isActive'
                    ? filter_var($request->input($input), FILTER_VALIDATE_BOOLEAN)
                    : $request->input($input);
            }
        }
        if ($request->hasFile('image')) {
            $attributes['image'] = ImageStore::save($request->file('image'), 'banners');
        } elseif ($request->exists('image')) {
            $attributes['image'] = $request->input('image');
        }

        return $attributes;
    }

    private function serialize(Banner $banner): array
    {
        return [
            '_id' => $banner->id,
            'title' => $banner->title,
            'subtitle' => $banner->subtitle,
            'description' => $banner->description,
            'image' => ImageStore::displayUrl($banner->image),
            'buttonText' => $banner->button_text,
            'buttonLink' => $banner->button_link,
            'position' => $banner->position,
            'isActive' => $banner->is_active,
            'order' => $banner->order,
            'startDate' => $banner->start_date,
            'endDate' => $banner->end_date,
            'category' => $banner->category,
            'createdAt' => $banner->created_at,
            'updatedAt' => $banner->updated_at,
        ];
    }

    private function removeStoredImage(?string $url): void
    {
        ImageStore::delete($url); // database picture or file in storage/app/public
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');
    }
}