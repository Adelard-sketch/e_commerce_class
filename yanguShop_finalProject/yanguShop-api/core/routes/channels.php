<?php
/*
This route file sends requests to channels behavior.
AI contribution: 32%; Personal effort: 68%.
AI helped me review the main rules behind channels behavior.
I learned to check channels behavior before relying on its result.
*/

use App\Models\Chat;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('chat.{chatId}', function (User $user, string $chatId): bool {
    $chat = Chat::query()->select(['id', 'user_id'])->find($chatId);

    return $chat !== null && $chat->isVisibleTo($user);
});

Broadcast::channel('support', fn (User $user): bool => $user->role === 'admin' && $user->is_active !== false);

Broadcast::channel('user.{userId}', fn (User $user, string $userId): bool => $user->id === $userId);

Broadcast::channel('online', fn (User $user): array|false => $user->is_active === false ? false : [
    'id' => $user->id,
    'name' => $user->name,
    'role' => $user->role,
]);