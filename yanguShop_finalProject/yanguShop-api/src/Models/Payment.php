<?php
/*
This model stores payment amount, provider reference, and order link.
AI contribution: 27%; Personal effort: 73%.
With AI, I checked the expected behavior around payment amount, provider reference, and order link.
I learned to keep payment amount, provider reference, and order link aligned with the rest of the app.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $table = 'fn_payments';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'order_id',
        'rental_booking_id',
        'rental_months',
        'user_id',
        'provider',
        'provider_ref',
        'provider_data',
        'currency',
        'amount',
        'method',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'provider_data' => 'array',
            'amount' => 'float',
            'rental_months' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function rentalBooking(): BelongsTo
    {
        return $this->belongsTo(RentalBooking::class, 'rental_booking_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    protected static function booted(): void
    {
        static::creating(function (self $payment): void {
            $payment->id ??= bin2hex(random_bytes(12));
        });
    }
}