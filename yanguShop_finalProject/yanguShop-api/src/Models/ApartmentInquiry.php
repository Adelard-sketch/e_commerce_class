<?php
/*
This model stores renter questions and viewing requests.
AI contribution: 36%; Personal effort: 64%.
AI suggestions helped me keep the handling of renter questions and viewing requests consistent.
A useful lesson was to test renter questions and viewing requests with good and bad inputs.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ApartmentInquiry extends Model
{
    protected $table = 'fn_apartment_inquiries';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'apartment_id',
        'user_id',
        'type',
        'name',
        'email',
        'phone',
        'message',
        'preferred_date',
        'preferred_time',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'preferred_date' => 'date',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $inquiry): void {
            $inquiry->id ??= bin2hex(random_bytes(12));
        });
    }

    public function apartment(): BelongsTo
    {
        return $this->belongsTo(Apartment::class, 'apartment_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}