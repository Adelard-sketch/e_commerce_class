<?php
/*
This model stores message text, sender, and read status.
AI contribution: 95%; Personal effort: 5%.
I used AI to identify where message text, sender, and read status needs careful handling.
This work showed me why message text, sender, and read status needs careful checks.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChatMessage extends Model
{
    protected $table = 'fn_chat_messages';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['id', 'chat_id', 'sender_id', 'sender_role', 'body', 'read_at'];

    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::creating(function (self $message): void {
            $message->id ??= self::newId();
        });
    }

    /**
     * Time-ordered id: 14 hex digits of microseconds since the epoch + 10 random hex digits.
     * Sorting by id therefore gives the exact sending order, even within the same second.
     */
    public static function newId(?\DateTimeInterface $at = null): string
    {
        $micro = $at ? (int) $at->format('Uu') : (int) floor(microtime(true) * 1_000_000);
        static $last = 0;
        if ($at === null) {
            $micro = max($micro, $last + 1);
            $last = $micro;
        }

        return sprintf('%014x', $micro).bin2hex(random_bytes(5));
    }

    public function chat(): BelongsTo
    {
        return $this->belongsTo(Chat::class, 'chat_id');
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function toApi(): array
    {
        return [
            '_id' => $this->id,
            'id' => $this->id,
            'chatId' => $this->chat_id,
            'senderId' => $this->sender_id,
            'senderRole' => $this->sender_role,
            'senderName' => $this->sender_role === 'support'
                ? ($this->relationLoaded('sender') && $this->sender ? $this->sender->name : null)
                : ($this->relationLoaded('sender') ? $this->sender?->name : null),
            'body' => $this->body,
            'readAt' => $this->read_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}