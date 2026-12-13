<?php
/*
This event shares updates about chat updated behavior.
AI contribution: 95%; Personal effort: 5%.
AI helped me compare possible approaches to chat updated behavior.
I learned that clear handling of chat updated behavior makes changes safer.
*/

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/** Status, priority or assignment changed (e.g. resolved by support). */
class ChatUpdated implements ShouldBroadcastNow
{
    use InteractsWithSockets;

    public function __construct(public array $chat, public string $customerId) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('chat.'.$this->chat['_id']), new PrivateChannel('support'), new PrivateChannel('user.'.$this->customerId)];
    }

    public function broadcastAs(): string
    {
        return 'chat.updated';
    }

    public function broadcastWith(): array
    {
        return ['chat' => $this->chat];
    }
}