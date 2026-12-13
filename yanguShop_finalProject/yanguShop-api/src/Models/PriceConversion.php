<?php
/*
This model stores the before-and-after record for price changes.
AI contribution: 29%; Personal effort: 71%.
AI helped me compare possible approaches to the before-and-after record for price changes.
I learned that clear handling of the before-and-after record for price changes makes changes safer.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Log of prices converted from UGX to USD when the platform moved to the DRC. */
class PriceConversion extends Model
{
    protected $table = 'fn_price_conversions';

    public $timestamps = false;

    protected $fillable = ['entity_type', 'entity_id', 'field', 'from_currency', 'from_amount', 'to_currency', 'to_amount', 'rate', 'converted_at', 'reviewed_at', 'reviewed_by'];

    protected function casts(): array
    {
        return ['from_amount' => 'float', 'to_amount' => 'float', 'rate' => 'float', 'converted_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }

    public function toApi(): array
    {
        $name = match ($this->entity_type) {
            'product' => Product::query()->whereKey($this->entity_id)->value('name'),
            'apartment' => Apartment::query()->whereKey($this->entity_id)->value('title'),
            'deal' => Deal::query()->whereKey($this->entity_id)->value('title'),
            'promo' => Promo::query()->whereKey($this->entity_id)->value('code'),
            default => null,
        };

        return [
            'id' => $this->id,
            'entityType' => $this->entity_type,
            'entityId' => $this->entity_id,
            'entityName' => $name,
            'field' => $this->field,
            'fromCurrency' => $this->from_currency,
            'fromAmount' => $this->from_amount,
            'toCurrency' => $this->to_currency,
            'toAmount' => $this->to_amount,
            'rate' => $this->rate,
            'convertedAt' => $this->converted_at?->toIso8601String(),
            'reviewedAt' => $this->reviewed_at?->toIso8601String(),
        ];
    }
}