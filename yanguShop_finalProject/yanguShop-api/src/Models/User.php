<?php
/*
This model stores account details, roles, and verification state.
AI contribution: 33%; Personal effort: 67%.
AI suggestions helped me keep the handling of account details, roles, and verification state consistent.
A useful lesson was to test account details, roles, and verification state with good and bad inputs.
*/

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    protected $table = 'fn_users';

    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public $incrementing = false;

    protected $keyType = 'string';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'id',
        'name',
        'email',
        'password',
        'role',
        'phone',
        'avatar',
        'date_of_birth',
        'age',
        'gender',
        'address',
        'is_active',
        'is_verified',
        'email_verified',
        'phone_verified',
        'verification_code',
        'verification_expires',
        'password_reset_token',
        'password_reset_plain',
        'password_reset_expires',
        'login_code',
        'login_expires',
        'two_factor_enabled',
        'two_factor_secret',
        'is_agent_approved',
        'agent_level',
        'commission',
        'preferences',
        'last_login',
        'login_count',
        'ip_address',
        'user_agent',
        'social_logins',
        'wishlist',
        'cart',
        'created_by',
        'updated_by',
        'deleted_by',
        'deleted_at',
        'last_seen_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        'verification_code',
        'password_reset_token',
        'password_reset_plain',
        'login_code',
        'two_factor_secret',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'address' => 'array',
            'preferences' => 'array',
            'social_logins' => 'array',
            'wishlist' => 'array',
            'cart' => 'array',
            'is_active' => 'boolean',
            'is_verified' => 'boolean',
            'email_verified' => 'boolean',
            'phone_verified' => 'boolean',
            'is_agent_approved' => 'boolean',
            'two_factor_enabled' => 'boolean',
            'verification_expires' => 'datetime',
            'password_reset_expires' => 'datetime',
            'login_expires' => 'datetime',
            'last_login' => 'datetime',
            'deleted_at' => 'datetime',
            'last_seen_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $user): void {
            $user->id ??= bin2hex(random_bytes(12));
            $user->email = strtolower(trim($user->email));
        });
    }
}