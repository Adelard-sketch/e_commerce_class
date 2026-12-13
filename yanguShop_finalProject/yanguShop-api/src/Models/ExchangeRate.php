<?php
/*
This model stores currency pairs, rate values, and update times.
AI contribution: 42%; Personal effort: 58%.
AI helped me review the main rules behind currency pairs, rate values, and update times.
I learned to check currency pairs, rate values, and update times before relying on its result.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExchangeRate extends Model
{
    protected $table = 'fn_exchange_rates';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'base', 'quote', 'rate', 'source', 'fetched_at', 'created_by'];

    protected function casts(): array
    {
        return ['rate' => 'float', 'fetched_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::creating(function (self $rate): void {
            $rate->id ??= bin2hex(random_bytes(12));
        });
    }

    public function toApi(): array
    {
        return [
            '_id' => $this->id,
            'base' => $this->base,
            'quote' => $this->quote,
            'rate' => $this->rate,
            'source' => $this->source,
            'fetchedAt' => $this->fetched_at?->toIso8601String(),
        ];
    }
}