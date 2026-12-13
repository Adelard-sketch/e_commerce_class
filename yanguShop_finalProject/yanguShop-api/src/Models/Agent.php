<?php
/*
This model stores agent profiles, approval, and commission.
AI contribution: 38%; Personal effort: 62%.
AI helped me review the main rules behind agent profiles, approval, and commission.
I learned to check agent profiles, approval, and commission before relying on its result.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Agent extends Model
{
    protected $table = 'fn_agents';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'name',
        'user_id',
        'email',
        'phone',
        'whatsapp',
        'address',
        'city',
        'state',
        'bank_account',
        'bank_code',
        'business_name',
        'business_registration',
        'national_id',
        'profile_image',
        'occupation',
        'social_links',
        'status',
        'approved_by',
        'approved_at',
        'rejection_reason',
        'active',
        'commission_rate',
        'total_orders',
        'total_revenue',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'social_links' => 'array',
            'approved_at' => 'datetime',
            'active' => 'boolean',
            'commission_rate' => 'float',
            'total_orders' => 'integer',
            'total_revenue' => 'float',
        ];
    }

    public function promos(): HasMany
    {
        return $this->hasMany(Promo::class, 'agent_id', 'id');
    }

    public function rentalBookings(): HasMany
    {
        return $this->hasMany(RentalBooking::class, 'assigned_agent_id');
    }

    protected static function booted(): void
    {
        static::creating(function (self $agent): void {
            $agent->id ??= bin2hex(random_bytes(12));
        });
    }
}