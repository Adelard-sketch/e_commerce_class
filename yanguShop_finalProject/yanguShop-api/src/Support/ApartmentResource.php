<?php
/*
This helper formats rental details returned by the API.
AI contribution: 42%; Personal effort: 58%.
I used AI to identify where rental details returned by the API needs careful handling.
This work showed me why rental details returned by the API needs careful checks.
*/

namespace App\Support;

use App\Models\Apartment;

class ApartmentResource
{
    /**
     * @param  bool  $detail  When false, the description is shortened for listing cards.
     * @param  bool  $includePrivate  Include landlord contact data for administrator views only.
     */
    public static function make(Apartment $apartment, bool $detail = true, bool $includePrivate = false): array
    {
        $landlord = is_array($apartment->landlord) ? $apartment->landlord : [];

        return [
            '_id' => $apartment->id,
            'title' => $apartment->title,
            'description' => $detail ? $apartment->description : mb_strimwidth((string) $apartment->description, 0, 220, '…'),
            'type' => $apartment->type,
            'location' => $apartment->location,
            'locationId' => $apartment->location_id,
            'city' => $apartment->relationLoaded('city') && $apartment->city
                ? ['_id' => $apartment->city->id, 'slug' => $apartment->city->slug, 'name' => $apartment->city->name]
                : null,
            'neighborhood' => $apartment->neighborhood,
            'price' => (float) $apartment->price,
            'minimumRentalMonths' => (int) $apartment->minimum_rental_months,
            'currency' => $apartment->currency ?: 'USD',
            'size' => (float) $apartment->size,
            'bedrooms' => (int) $apartment->bedrooms,
            'bathrooms' => (int) $apartment->bathrooms,
            'floor' => $apartment->floor,
            // lost pictures are left out; with none left, the "No picture yet" image is shown
            'images' => \App\Services\ImageStore::present($apartment->images) ?: [\App\Services\ImageStore::MISSING],
            'amenities' => array_values($apartment->amenities ?? []),
            'available' => $apartment->available,
            'availableDate' => $apartment->available_date?->toDateString(),
            'landlord' => $includePrivate ? [
                'name' => $landlord['name'] ?? null,
                'phone' => $landlord['phone'] ?? null,
                'email' => $landlord['email'] ?? null,
            ] : null,
            'featured' => (bool) $apartment->featured,
            'status' => $apartment->status,
            'views' => (int) $apartment->views,
            'contactCount' => (int) $apartment->contact_count,
            'createdAt' => $apartment->created_at,
            'updatedAt' => $apartment->updated_at,
        ];
    }
}