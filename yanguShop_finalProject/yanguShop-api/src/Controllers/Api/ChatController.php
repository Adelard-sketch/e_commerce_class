<?php
/*
This controller handles support conversations, messages, and typing updates.
AI contribution: 95%; Personal effort: 5%.
AI helped me make the purpose of support conversations, messages, and typing updates clearer.
I learned to keep support conversations, messages, and typing updates easy to test and maintain.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Events\ChatTyping;
use App\Models\Chat;
use App\Models\ChatMessage;
use App\Models\User;
use App\Services\ChatService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Customer ↔ support live chat. Customers see only their own conversations;
 * admins (the support team) see and answer all of them.
 */
class ChatController extends Controller
{
    public function __construct(private readonly ChatService $chats) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'status' => ['nullable', Rule::in([...Chat::STATUSES, 'active', 'all'])],
            'q' => ['nullable', 'string', 'max:120'],
            'unread' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);
        $isSupport = $user->role === 'admin';

        $query = Chat::query()->with(['customer:id,name,email,phone,last_seen_at', 'assignee:id,name']);
        if (! $isSupport) {
            $query->where('user_id', $user->id);
        }
        $this->withUnreadCount($query, $isSupport ? 'support' : 'customer');

        $status = $validated['status'] ?? 'all';
        if ($status === 'active') {
            $query->whereIn('status', ['open', 'pending']);
        } elseif ($status !== 'all') {
            $query->where('status', $status);
        }

        if (! empty($validated['q'])) {
            $term = '%'.str_replace(['%', '_'], ['\%', '\_'], trim($validated['q'])).'%';
            $query->where(function (Builder $q) use ($term, $isSupport): void {
                $q->where('subject', 'like', $term)->orWhere('last_message_preview', 'like', $term);
                if ($isSupport) {
                    $q->orWhereHas('customer', fn (Builder $c) => $c->where('name', 'like', $term)->orWhere('email', 'like', $term));
                }
            });
        }

        if (! empty($validated['unread'])) {
            $otherRoles = $isSupport ? ['customer'] : ['support', 'system'];
            $query->whereHas('chatMessages', fn (Builder $m) => $m->whereIn('sender_role', $otherRoles)->whereNull('read_at'));
        }

        $page = $query->orderByRaw('last_message IS NULL')->orderByDesc('last_message')->orderByDesc('created_at')
            ->paginate((int) ($validated['limit'] ?? 20));

        return response()->json([
            'conversations' => $page->getCollection()->map(fn (Chat $chat) => $this->conversation($chat, $user))->values(),
            'pagination' => [
                'page' => $page->currentPage(),
                'limit' => $page->perPage(),
                'total' => $page->total(),
                'pages' => $page->lastPage(),
            ],
            'supportOnline' => $isSupport ? null : $this->chats->supportOnline(),
        ]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        $user = $request->user();
        $isSupport = $user->role === 'admin';
        $otherRoles = $isSupport ? ['customer'] : ['support', 'system'];

        $messages = ChatMessage::query()
            ->whereIn('sender_role', $otherRoles)
            ->whereNull('read_at')
            ->when(! $isSupport, fn (Builder $q) => $q->whereIn('chat_id', Chat::query()->select('id')->where('user_id', $user->id)));

        return response()->json([
            'unreadMessages' => (clone $messages)->count(),
            'unreadConversations' => (clone $messages)->distinct()->count('chat_id'),
            'openConversations' => $isSupport ? Chat::query()->where('status', 'open')->count() : null,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'subject' => ['nullable', 'string', 'max:150'],
            'category' => ['nullable', Rule::in(Chat::CATEGORIES)],
            'message' => ['required', 'string', 'max:2000'],
            'userId' => ['nullable', 'string', 'size:24', 'exists:fn_users,id'],
        ]);
        $body = trim($validated['message']);
        abort_if($body === '', 422, __('chat.empty_message'));

        $startingForCustomer = ! empty($validated['userId']) && $user->role === 'admin' && $validated['userId'] !== $user->id;
        $customerId = $startingForCustomer ? $validated['userId'] : $user->id;

        if (! $startingForCustomer) {
            $open = Chat::query()->where('user_id', $user->id)->whereIn('status', ['open', 'pending'])->count();
            abort_if($open >= 10, 429, __('chat.too_many_open'));
        }

        $chat = Chat::create([
            'user_id' => $customerId,
            'subject' => trim($validated['subject'] ?? '') ?: mb_strimwidth($body, 0, 60, '…'),
            'category' => $validated['category'] ?? 'general',
            'status' => 'open',
            'assigned_agent_id' => $startingForCustomer ? $user->id : null,
        ]);

        $message = $this->chats->addMessage($chat, $user, $startingForCustomer ? 'support' : 'customer', $body);
        $chat->refresh()->load(['customer:id,name,email,phone,last_seen_at', 'assignee:id,name']);
        $this->withUnreadCountOnModel($chat, $startingForCustomer ? 'support' : 'customer');

        return response()->json([
            'conversation' => $this->conversation($chat, $user),
            'message' => $message->toApi(),
        ], 201);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $chat = $this->findVisible($request, $id);
        $user = $request->user();
        $limit = 30;

        $messages = $chat->chatMessages()->with('sender:id,name')
            ->orderByDesc('id')->limit($limit + 1)->get();
        $hasMore = $messages->count() > $limit;

        $this->withUnreadCountOnModel($chat, Chat::viewerRole($user, $chat));

        return response()->json([
            'conversation' => $this->conversation($chat, $user),
            'messages' => $messages->take($limit)->reverse()->values()->map->toApi(),
            'hasMore' => $hasMore,
        ]);
    }

    /** Older messages, loaded when the user scrolls up. */
    public function messages(Request $request, string $id): JsonResponse
    {
        $chat = $this->findVisible($request, $id);
        $validated = $request->validate([
            'before' => ['nullable', 'string', 'size:24'],
            'after' => ['nullable', 'string', 'size:24'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $limit = (int) ($validated['limit'] ?? 30);
        $query = $chat->chatMessages()->with('sender:id,name');

        if (! empty($validated['after'])) {
            $rows = $query->where('id', '>', $validated['after'])->orderBy('id')->limit($limit)->get();

            return response()->json(['messages' => $rows->map->toApi(), 'hasMore' => false]);
        }

        if (! empty($validated['before'])) {
            $query->where('id', '<', $validated['before']);
        }

        $rows = $query->orderByDesc('id')->limit($limit + 1)->get();

        return response()->json([
            'messages' => $rows->take($limit)->reverse()->values()->map->toApi(),
            'hasMore' => $rows->count() > $limit,
        ]);
    }

    public function send(Request $request, string $id): JsonResponse
    {
        $chat = $this->findVisible($request, $id);
        $user = $request->user();
        $validated = $request->validate(['body' => ['required', 'string', 'max:2000']]);
        $body = trim($validated['body']);
        abort_if($body === '', 422, __('chat.empty_message'));
        abort_if($chat->status === 'closed' && $user->role !== 'admin', 422, __('chat.closed'));

        $message = $this->chats->addMessage($chat, $user, Chat::viewerRole($user, $chat), $body);

        return response()->json(['message' => $message->toApi(), 'conversation' => $this->conversation($chat->refresh()->load(['customer', 'assignee']), $user)], 201);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        $chat = $this->findVisible($request, $id);
        $count = $this->chats->markRead($chat, Chat::viewerRole($request->user(), $chat));

        return response()->json(['marked' => $count]);
    }

    public function typing(Request $request, string $id): JsonResponse
    {
        $chat = $this->findVisible($request, $id);
        $user = $request->user();
        $role = Chat::viewerRole($user, $chat);
        $this->chats->broadcast(new ChatTyping($chat->id, $user->id, $role, $role === 'support' ? __('chat.support_team') : $user->name), true);

        return response()->json(['ok' => true]);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $chat = $this->findVisible($request, $id);
        $user = $request->user();
        $isSupport = $user->role === 'admin';

        $validated = $request->validate([
            'status' => ['nullable', Rule::in($isSupport ? Chat::STATUSES : ['resolved', 'open'])],
            'priority' => ['nullable', Rule::in(Chat::PRIORITIES)],
            'category' => ['nullable', Rule::in(Chat::CATEGORIES)],
            'assignedTo' => ['nullable', 'string', 'size:24'],
        ]);
        if (! $isSupport && (isset($validated['priority']) || isset($validated['assignedTo']) || isset($validated['category']))) {
            abort(403, __('chat.forbidden'));
        }

        if (array_key_exists('assignedTo', $validated) && $validated['assignedTo']) {
            $assignee = User::query()->where('id', $validated['assignedTo'])->where('role', 'admin')->first();
            abort_unless($assignee, 422, __('chat.invalid_assignee'));
            $chat->assigned_agent_id = $assignee->id;
        }
        foreach (['priority', 'category'] as $field) {
            if (! empty($validated[$field])) {
                $chat->{$field} = $validated[$field];
            }
        }
        if (! empty($validated['status']) && $validated['status'] !== $chat->status) {
            $chat->status = $validated['status'];
            $resolved = in_array($chat->status, ['resolved', 'closed'], true);
            $chat->resolved_at = $resolved ? now() : null;
            $chat->resolved_by = $resolved ? $user->id : null;
        }
        $chat->save();
        $chat->load(['customer:id,name,email,phone,last_seen_at', 'assignee:id,name']);
        $this->withUnreadCountOnModel($chat, Chat::viewerRole($user, $chat));

        $payload = $this->conversation($chat, $user);
        $this->chats->notifyUpdated($chat, array_diff_key($payload, ['unreadCount' => true]));

        return response()->json(['conversation' => $payload]);
    }

    private function findVisible(Request $request, string $id): Chat
    {
        $chat = Chat::query()->with(['customer:id,name,email,phone,last_seen_at', 'assignee:id,name'])->find($id);
        abort_unless($chat && $chat->isVisibleTo($request->user()), 404, __('chat.not_found'));

        return $chat;
    }

    private function withUnreadCount(Builder $query, string $viewerRole): void
    {
        $otherRoles = $viewerRole === 'support' ? ['customer'] : ['support', 'system'];
        $query->withCount(['chatMessages as unread_count' => fn (Builder $m) => $m->whereIn('sender_role', $otherRoles)->whereNull('read_at')]);
    }

    private function withUnreadCountOnModel(Chat $chat, string $viewerRole): void
    {
        $otherRoles = $viewerRole === 'support' ? ['customer'] : ['support', 'system'];
        $chat->setAttribute('unread_count', $chat->chatMessages()->whereIn('sender_role', $otherRoles)->whereNull('read_at')->count());
    }

    private function conversation(Chat $chat, User $viewer): array
    {
        $isSupport = $viewer->role === 'admin';
        $customer = $chat->customer;

        return [
            '_id' => $chat->id,
            'id' => $chat->id,
            'subject' => $chat->subject,
            'category' => $chat->category,
            'status' => $chat->status,
            'priority' => $chat->priority,
            'customer' => $customer ? [
                '_id' => $customer->id,
                'name' => $customer->name,
                'email' => $isSupport ? $customer->email : null,
                'phone' => $isSupport ? $customer->phone : null,
                'online' => $this->chats->isOnline($customer),
                'lastSeenAt' => $isSupport ? $customer->last_seen_at?->toIso8601String() : null,
            ] : null,
            'assignee' => $chat->assignee ? ['_id' => $chat->assignee->id, 'name' => $chat->assignee->name] : null,
            'lastMessageAt' => $chat->last_message?->toIso8601String(),
            'lastMessagePreview' => $chat->last_message_preview,
            'lastSenderRole' => $chat->last_sender_role,
            'unreadCount' => (int) ($chat->unread_count ?? 0),
            'customerLastReadAt' => $chat->customer_last_read_at?->toIso8601String(),
            'supportLastReadAt' => $chat->support_last_read_at?->toIso8601String(),
            'resolvedAt' => $chat->resolved_at?->toIso8601String(),
            'createdAt' => $chat->created_at?->toIso8601String(),
        ];
    }
}