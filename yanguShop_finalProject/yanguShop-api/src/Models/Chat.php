<?php
/*
This model stores support conversation status and participants.
AI contribution: 95%; Personal effort: 5%.
AI helped me compare possible approaches to support conversation status and participants.
I learned that clear handling of support conversation status and participants makes changes safer.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A support conversation between one customer and the YanguShop support team (admins). */
class Chat extends Model
{
    public const STATUSES = ['open', 'pending', 'resolved', 'closed'];

    public const CATEGORIES = ['general', 'order', 'payment', 'product', 'apartment', 'delivery', 'account', 'other'];

    public const PRIORITIES = ['low', 'medium', 'high'];

    protected $table = 'fn_chats';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id', 'user_id', 'subject', 'category', 'status', 'assigned_agent_id', 'priority',
        'last_message', 'last_message_preview', 'last_sender_role',
        'customer_last_read_at', 'support_last_read_at', 'resolved_at', 'resolved_by',
    ];

    // The legacy JSON columns (messages, charts, guest) are not used any more; old messages
    protected $hidden = ['messages', 'charts', 'guest'];

    protected function casts(): array
    {
        return [
            'last_message' => 'datetime',
            'customer_last_read_at' => 'datetime',
            'support_last_read_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (self $chat): void {
            $chat->id ??= bin2hex(random_bytes(12));
            $chat->status ??= 'open';
            $chat->category ??= 'general';
            $chat->priority ??= 'medium';
        });
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_agent_id');
    }

    public function chatMessages(): HasMany
    {
        return $this->hasMany(ChatMessage::class, 'chat_id');
    }

    /** Customers may only see their own conversations; admins see all of them. */
    public function isVisibleTo(?User $user): bool
    {
        if (! $user || $user->is_active === false) {
            return false;
        }

        return $user->role === 'admin' || $this->user_id === $user->id;
    }

    public static function viewerRole(User $user, self $chat): string
    {
        return $user->role === 'admin' && $chat->user_id !== $user->id ? 'support' : 'customer';
    }
}