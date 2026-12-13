<?php
/*
This event shares updates about chat typing behavior.
AI contribution: 95%; Personal effort: 5%.
I asked AI to review how this file supports chat typing behavior.
The key lesson was to verify chat typing behavior instead of trusting assumptions.
*/

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

class ChatTyping implements ShouldBroadcastNow
{
    use InteractsWithSockets;

    public function __construct(public string $chatId, public string $userId, public string $role, public string $name) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('chat.'.$this->chatId)];
    }

    public function broadcastAs(): string
    {
        return 'typing';
    }

    public function broadcastWith(): array
    {
        return ['chatId' => $this->chatId, 'userId' => $this->userId, 'role' => $this->role, 'name' => $this->name];
    }
}