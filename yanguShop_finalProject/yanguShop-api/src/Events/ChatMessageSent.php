<?php
/*
This event shares updates about chat message sent behavior.
AI contribution: 95%; Personal effort: 5%.
AI suggestions helped me keep the handling of chat message sent behavior consistent.
A useful lesson was to test chat message sent behavior with good and bad inputs.
*/

namespace App\Events;

use App\Models\Chat;
use App\Models\ChatMessage;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Delivered instantly to the conversation, the support inbox and the customer's own channel. */
class ChatMessageSent implements ShouldBroadcastNow
{
    use InteractsWithSockets;

    public function __construct(public ChatMessage $message, public Chat $chat) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('chat.'.$this->chat->id),
            new PrivateChannel('support'),
            new PrivateChannel('user.'.$this->chat->user_id),
        ];
    }

    public function broadcastAs(): string
    {
        return 'message.sent';
    }

    public function broadcastWith(): array
    {
        return [
            'message' => $this->message->toApi(),
            'chat' => [
                '_id' => $this->chat->id,
                'subject' => $this->chat->subject,
                'status' => $this->chat->status,
                'lastMessageAt' => $this->chat->last_message?->toIso8601String(),
                'lastMessagePreview' => $this->chat->last_message_preview,
                'lastSenderRole' => $this->chat->last_sender_role,
                'customerName' => $this->chat->customer?->name,
            ],
        ];
    }
}