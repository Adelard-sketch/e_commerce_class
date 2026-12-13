<?php
/*
This event shares updates about chat messages read behavior.
AI contribution: 95%; Personal effort: 5%.
With AI, I checked the expected behavior around chat messages read behavior.
I learned to keep chat messages read behavior aligned with the rest of the app.
*/

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

class ChatMessagesRead implements ShouldBroadcastNow
{
    use InteractsWithSockets;

    public function __construct(public string $chatId, public string $customerId, public string $readerRole, public string $readAt) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('chat.'.$this->chatId), new PrivateChannel('support'), new PrivateChannel('user.'.$this->customerId)];
    }

    public function broadcastAs(): string
    {
        return 'messages.read';
    }

    public function broadcastWith(): array
    {
        return ['chatId' => $this->chatId, 'readerRole' => $this->readerRole, 'readAt' => $this->readAt];
    }
}