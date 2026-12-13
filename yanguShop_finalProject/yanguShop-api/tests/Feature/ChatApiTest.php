<?php
/*
This test checks support messages, access rules, and read state.
AI contribution: 95%; Personal effort: 5%.
AI helped me compare possible approaches to support messages, access rules, and read state.
I learned that clear handling of support messages, access rules, and read state makes changes safer.
*/

namespace Tests\Feature;

use App\Models\Chat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ChatApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_starts_conversation_and_admin_replies_with_read_tracking(): void
    {
        $customer = User::factory()->create(['role' => 'customer', 'name' => 'Amani']);
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Support Lead']);

        $chatId = $this->actingAs($customer)->postJson('/api/chats', [
            'subject' => 'Where is my order?',
            'category' => 'order',
            'message' => '  Hello, my order has not arrived.  ',
        ])->assertCreated()
            ->assertJsonPath('conversation.status', 'open')
            ->assertJsonPath('message.body', 'Hello, my order has not arrived.')
            ->assertJsonPath('message.senderRole', 'customer')
            ->json('conversation._id');

        $this->actingAs($admin)->getJson('/api/chats')
            ->assertOk()
            ->assertJsonPath('conversations.0._id', $chatId)
            ->assertJsonPath('conversations.0.unreadCount', 1)
            ->assertJsonPath('conversations.0.customer.email', $customer->email);
        $this->actingAs($admin)->getJson('/api/chats/unread-count')
            ->assertJsonPath('unreadMessages', 1)->assertJsonPath('unreadConversations', 1);

        $this->actingAs($admin)->postJson("/api/chats/{$chatId}/read")->assertJsonPath('marked', 1);
        $this->actingAs($admin)->postJson("/api/chats/{$chatId}/messages", ['body' => 'It arrives tomorrow.'])
            ->assertCreated()
            ->assertJsonPath('message.senderRole', 'support')
            ->assertJsonPath('conversation.status', 'pending');

        $this->actingAs($customer)->getJson('/api/chats/unread-count')->assertJsonPath('unreadMessages', 1);
        $show = $this->actingAs($customer)->getJson("/api/chats/{$chatId}")->assertOk();
        $this->assertCount(2, $show->json('messages'));
        $this->assertNotNull($show->json('messages.0.readAt'));
        $this->assertNull($show->json('conversation.customer.email'), 'customers do not receive contact details');

        $this->actingAs($customer)->postJson("/api/chats/{$chatId}/read")->assertJsonPath('marked', 1);
        $this->actingAs($customer)->getJson('/api/chats/unread-count')->assertJsonPath('unreadMessages', 0);

        $this->actingAs($admin)->patchJson("/api/chats/{$chatId}", ['status' => 'resolved', 'priority' => 'high'])
            ->assertJsonPath('conversation.status', 'resolved')->assertJsonPath('conversation.priority', 'high');
        $this->actingAs($customer)->postJson("/api/chats/{$chatId}/messages", ['body' => 'Thanks, one more question'])
            ->assertJsonPath('conversation.status', 'open');
    }

    public function test_customers_cannot_read_or_write_other_conversations(): void
    {
        $owner = User::factory()->create(['role' => 'customer']);
        $intruder = User::factory()->create(['role' => 'customer']);
        $agent = User::factory()->create(['role' => 'agent']);
        $chatId = $this->actingAs($owner)->postJson('/api/chats', ['message' => 'Private question'])->json('conversation._id');

        foreach ([$intruder, $agent] as $user) {
            $this->actingAs($user)->getJson("/api/chats/{$chatId}")->assertNotFound();
            $this->actingAs($user)->getJson("/api/chats/{$chatId}/messages")->assertNotFound();
            $this->actingAs($user)->postJson("/api/chats/{$chatId}/messages", ['body' => 'hi'])->assertNotFound();
            $this->actingAs($user)->postJson("/api/chats/{$chatId}/read")->assertNotFound();
            $this->actingAs($user)->getJson('/api/chats')->assertJsonPath('pagination.total', 0);
        }

        $this->actingAs($owner)->patchJson("/api/chats/{$chatId}", ['priority' => 'high'])->assertForbidden();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/chats')->assertUnauthorized();
    }

    public function test_messages_are_validated_and_history_is_paginated(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);
        $chatId = $this->actingAs($customer)->postJson('/api/chats', ['message' => 'First'])->json('conversation._id');

        $this->actingAs($customer)->postJson("/api/chats/{$chatId}/messages", ['body' => '   '])->assertUnprocessable();
        $this->actingAs($customer)->postJson("/api/chats/{$chatId}/messages", ['body' => str_repeat('a', 2001)])
            ->assertUnprocessable()->assertJsonValidationErrors('body');
        $this->actingAs($customer)->postJson('/api/chats', ['message' => ''])->assertUnprocessable();

        $chat = Chat::find($chatId);
        for ($i = 1; $i <= 40; $i++) {
            $chat->chatMessages()->create(['sender_id' => $customer->id, 'sender_role' => 'customer', 'body' => "Message {$i}", 'created_at' => now()->addSeconds($i)]);
        }

        $first = $this->actingAs($customer)->getJson("/api/chats/{$chatId}")->assertJsonPath('hasMore', true);
        $this->assertCount(30, $first->json('messages'));
        $this->assertSame('Message 40', $first->json('messages.29.body'));

        $older = $this->actingAs($customer)->getJson("/api/chats/{$chatId}/messages?before=".$first->json('messages.0._id'))
            ->assertJsonPath('hasMore', false);
        $this->assertCount(11, $older->json('messages'));
        $this->assertSame('First', $older->json('messages.0.body'));

        $newer = $this->actingAs($customer)->getJson("/api/chats/{$chatId}/messages?after=".$first->json('messages.28._id'));
        $this->assertSame(['Message 40'], array_column($newer->json('messages'), 'body'));
    }

    public function test_admin_can_start_conversation_with_customer_and_filter_inbox(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $customer = User::factory()->create(['role' => 'customer', 'name' => 'Grace Kabila']);

        $this->actingAs($admin)->postJson('/api/chats', ['userId' => $customer->id, 'subject' => 'Your delivery', 'message' => 'Your parcel is ready.'])
            ->assertCreated()->assertJsonPath('message.senderRole', 'support');

        $this->actingAs($customer)->getJson('/api/chats')->assertJsonPath('conversations.0.unreadCount', 1);
        $this->actingAs($admin)->getJson('/api/chats?q=Grace')->assertJsonPath('pagination.total', 1);
        $this->actingAs($admin)->getJson('/api/chats?q=nobody')->assertJsonPath('pagination.total', 0);
        $this->actingAs($admin)->getJson('/api/chats?status=resolved')->assertJsonPath('pagination.total', 0);
    }

    public function test_private_channel_authorization_for_broadcasting(): void
    {
        $owner = User::factory()->create(['role' => 'customer']);
        $other = User::factory()->create(['role' => 'customer']);
        $admin = User::factory()->create(['role' => 'admin']);
        $chat = Chat::create(['user_id' => $owner->id, 'subject' => 'Test']);

        $channels = require base_path('core/routes/channels.php');
        $broadcaster = app(\Illuminate\Contracts\Broadcasting\Broadcaster::class);
        $callbacks = (new \ReflectionProperty($broadcaster, 'channels'))->getValue($broadcaster);

        $this->assertTrue($callbacks['chat.{chatId}']($owner, $chat->id));
        $this->assertTrue($callbacks['chat.{chatId}']($admin, $chat->id));
        $this->assertFalse($callbacks['chat.{chatId}']($other, $chat->id));
        $this->assertTrue($callbacks['support']($admin));
        $this->assertFalse($callbacks['support']($owner));
        $this->assertTrue($callbacks['user.{userId}']($owner, $owner->id));
        $this->assertFalse($callbacks['user.{userId}']($other, $owner->id));
    }
}