<?php
/*
This service manages chat messages, unread counts, and broadcasts.
AI contribution: 95%; Personal effort: 5%.
With AI, I checked the expected behavior around chat messages, unread counts, and broadcasts.
I learned to keep chat messages, unread counts, and broadcasts aligned with the rest of the app.
*/

namespace App\Services;

use App\Events\ChatMessageSent;
use App\Events\ChatMessagesRead;
use App\Events\ChatUpdated;
use App\Models\Chat;
use App\Models\ChatMessage;
use App\Models\User;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Support\Facades\DB;
use Throwable;

class ChatService
{
    /** Users seen in the last two minutes count as online. */
    public const ONLINE_SECONDS = 120;

    public function isOnline(?User $user): bool
    {
        return $user?->last_seen_at !== null && $user->last_seen_at->gt(now()->subSeconds(self::ONLINE_SECONDS));
    }

    public function supportOnline(): bool
    {
        return User::query()->where('role', 'admin')->where('is_active', true)
            ->where('last_seen_at', '>', now()->subSeconds(self::ONLINE_SECONDS))->exists();
    }

    public function addMessage(Chat $chat, User $sender, string $role, string $body): ChatMessage
    {
        $message = DB::transaction(function () use ($chat, $sender, $role, $body): ChatMessage {
            $message = ChatMessage::create([
                'chat_id' => $chat->id,
                'sender_id' => $sender->id,
                'sender_role' => $role,
                'body' => $body,
            ]);

            $status = $chat->status;
            if ($role === 'customer') {
                $status = 'open';
            } elseif ($role === 'support' && in_array($chat->status, ['open'], true)) {
                $status = 'pending';
            }

            $chat->forceFill([
                'status' => $status,
                'last_message' => $message->created_at,
                'last_message_preview' => mb_substr($body, 0, 200),
                'last_sender_role' => $role,
                $role === 'support' ? 'support_last_read_at' : 'customer_last_read_at' => $message->created_at,
                'resolved_at' => $status === 'open' ? null : $chat->resolved_at,
            ]);
            if ($role === 'support' && ! $chat->assigned_agent_id) {
                $chat->assigned_agent_id = $sender->id;
            }
            $chat->save();

            return $message;
        });

        $message->setRelation('sender', $sender);
        $chat->loadMissing('customer');
        $this->broadcast(new ChatMessageSent($message, $chat));

        return $message;
    }

    /** Marks the other side's messages as read for this viewer. Returns how many changed. */
    public function markRead(Chat $chat, string $viewerRole): int
    {
        $now = now();
        $otherRoles = $viewerRole === 'support' ? ['customer'] : ['support', 'system'];

        $count = ChatMessage::query()
            ->where('chat_id', $chat->id)
            ->whereIn('sender_role', $otherRoles)
            ->whereNull('read_at')
            ->update(['read_at' => $now]);

        $chat->forceFill([$viewerRole === 'support' ? 'support_last_read_at' : 'customer_last_read_at' => $now])->save();

        if ($count > 0) {
            $this->broadcast(new ChatMessagesRead($chat->id, (string) $chat->user_id, $viewerRole, $now->toIso8601String()));
        }

        return $count;
    }

    public function notifyUpdated(Chat $chat, array $payload): void
    {
        $this->broadcast(new ChatUpdated($payload, (string) $chat->user_id));
    }

    /**
     * Sends an event without ever failing the request: if the WebSocket service is down or not
     * configured, the message is still saved and clients pick it up on their next refresh.
     */
    public function broadcast(ShouldBroadcastNow $event, bool $toOthers = false): void
    {
        if (in_array(config('broadcasting.default'), ['null', null, ''], true)) {
            return;
        }
        try {
            $pending = broadcast($event);
            if ($toOthers) {
                $pending->toOthers();
            }
        } catch (Throwable $e) {
            report($e);
        }
    }
}