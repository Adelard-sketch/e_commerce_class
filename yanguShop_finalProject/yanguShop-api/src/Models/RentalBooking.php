<?php
/*
This model stores tenant requests, assigned agents, and rent status.
AI contribution: 20%; Personal effort: 80%.
AI helped me review the main rules behind tenant requests, assigned agents, and rent status.
I learned to check tenant requests, assigned agents, and rent status before relying on its result.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class RentalBooking extends Model
{
    public const STATUSES = ['requested', 'confirmed', 'paid', 'cancelled'];

    public const TOUR_STATUSES = ['not_requested', 'requested', 'scheduled', 'completed'];

    protected $table = 'fn_rental_bookings';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'apartment_id',
        'apartment_title',
        'tenant_user_id',
        'tenant_name',
        'tenant_email',
        'tenant_phone',
        'assigned_agent_id',
        'rent_amount',
        'minimum_rental_months',
        'paid_months',
        'currency',
        'commission_rate',
        'commission_amount',
        'landlord_amount',
        'tour_required',
        'tour_status',
        'preferred_date',
        'preferred_time',
        'tour_date',
        'tour_time',
        'message',
        'status',
        'confirmed_at',
        'confirmed_by',
        'payout_status',
        'payout_reference',
        'payout_note',
        'payout_at',
        'payout_by',
    ];

    protected function casts(): array
    {
        return [
            'rent_amount' => 'float',
            'minimum_rental_months' => 'integer',
            'paid_months' => 'integer',
            'commission_rate' => 'float',
            'commission_amount' => 'float',
            'landlord_amount' => 'float',
            'tour_required' => 'boolean',
            'preferred_date' => 'date',
            'tour_date' => 'date',
            'confirmed_at' => 'datetime',
            'payout_at' => 'datetime',
        ];
    }

    public function apartment(): BelongsTo
    {
        return $this->belongsTo(Apartment::class, 'apartment_id');
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'tenant_user_id');
    }

    public function assignedAgent(): BelongsTo
    {
        return $this->belongsTo(Agent::class, 'assigned_agent_id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class, 'rental_booking_id');
    }

    public function latestPayment(): HasOne
    {
        return $this->hasOne(Payment::class, 'rental_booking_id')->latestOfMany();
    }

    protected static function booted(): void
    {
        static::creating(function (self $booking): void {
            $booking->id ??= bin2hex(random_bytes(12));
        });
    }
}