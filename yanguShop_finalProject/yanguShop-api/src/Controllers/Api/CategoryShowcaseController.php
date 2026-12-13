<?php
/*
This controller handles homepage category showcases.
AI contribution: 75%; Personal effort: 25%.
I used AI to identify where homepage category showcases needs careful handling.
This work showed me why homepage category showcases needs careful checks.
Pictures are saved through ImageStore, which reports a failed save instead of dropping it (changed with Claude, Anthropic AI, 13 December 2026).
*/

namespace App\Controllers\Api;

use App\Services\ImageStore;
use App\Controllers\Controller;
use App\Models\CategoryShowcase;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class CategoryShowcaseController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = CategoryShowcase::query()->orderBy('order')->latest();
        if ($request->query('active') === 'true') {
            $query->where('is_active', true);
        }

        return ApiResponse::success(
            $query->get()->map(fn (CategoryShowcase $category): array => $this->serialize($category)),
            'Category showcases retrieved successfully'
        );
    }

    public function show(string $id): JsonResponse
    {
        $category = CategoryShowcase::find($id);
        if (!$category) {
            return ApiResponse::error('Category showcase not found', 404);
        }

        return ApiResponse::success($this->serialize($category), 'Category showcase retrieved successfully');
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $this->validateCategory($request, true);
        $category = CategoryShowcase::create($this->attributes($request));

        return ApiResponse::success($this->serialize($category), 'Category showcase created successfully', 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $category = CategoryShowcase::find($id);
        if (!$category) {
            return ApiResponse::error('Category showcase not found', 404);
        }
        $this->validateCategory($request, false);
        $category->fill($this->attributes($request))->save();

        return ApiResponse::success($this->serialize($category->refresh()), 'Category showcase updated successfully');
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $category = CategoryShowcase::find($id);
        if (!$category) {
            return ApiResponse::error('Category showcase not found', 404);
        }
        $this->removeStoredImage($category->image);
        $category->delete();

        return ApiResponse::success(null, 'Category showcase deleted successfully');
    }

    public function toggle(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $category = CategoryShowcase::find($id);
        if (!$category) {
            return ApiResponse::error('Category showcase not found', 404);
        }
        $category->is_active = !$category->is_active;
        $category->save();

        return ApiResponse::success(
            $this->serialize($category),
            'Category showcase '.($category->is_active ? 'activated' : 'deactivated').' successfully'
        );
    }

    private function validateCategory(Request $request, bool $creating): void
    {
        $request->validate([
            'title' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'description' => [$creating ? 'required' : 'sometimes', 'string'],
            'category' => [$creating ? 'required' : 'sometimes', 'string', 'max:255'],
            'image' => $request->hasFile('image')
                ? ['image', 'max:10240']
                : [$creating ? 'required' : 'nullable', 'string', 'max:2048'],
            'kicker' => ['nullable', 'string', 'max:255'],
            'span' => ['nullable', 'integer', 'in:1,2'],
            'isActive' => ['nullable', 'boolean'],
            'order' => ['nullable', 'integer'],
            'buttonText' => ['nullable', 'string', 'max:255'],
        ]);
    }

    private function attributes(Request $request): array
    {
        $map = [
            'title' => 'title',
            'kicker' => 'kicker',
            'description' => 'description',
            'category' => 'category',
            'span' => 'span',
            'isActive' => 'is_active',
            'order' => 'order',
            'buttonText' => 'button_text',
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
            $attributes['image'] = ImageStore::save($request->file('image'), 'category-showcases');
        } elseif ($request->exists('image')) {
            $attributes['image'] = $request->input('image');
        }

        return $attributes;
    }

    private function serialize(CategoryShowcase $category): array
    {
        return [
            '_id' => $category->id,
            'title' => $category->title,
            'kicker' => $category->kicker,
            'description' => $category->description,
            'image' => ImageStore::displayUrl($category->image),
            'category' => $category->category,
            'span' => $category->span,
            'isActive' => $category->is_active,
            'order' => $category->order,
            'buttonText' => $category->button_text,
            'createdAt' => $category->created_at,
            'updatedAt' => $category->updated_at,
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