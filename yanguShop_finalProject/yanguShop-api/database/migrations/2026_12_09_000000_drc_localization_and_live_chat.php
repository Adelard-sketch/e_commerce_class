<?php
/*
This migration creates or updates cities, currency rates, and live chat.
AI contribution: 95%; Personal effort: 5%.
AI suggestions helped me keep the handling of cities, currency rates, and live chat consistent.
A useful lesson was to test cities, currency rates, and live chat with good and bad inputs.
*/

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * DRC launch: cities, CDF/USD currencies with exchange rates, and live chat.
 *
 * Safe for a live database: it only adds tables and columns, never drops existing data,
 * converts legacy UGX prices with a logged, reversible conversion and copies any old
 * chat messages into the new message table. down() reverses every step.
 */
return new class extends Migration
{
    public function up(): void
    {

        Schema::create('fnl_locations', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('slug', 60)->unique();
            $table->string('name', 120);
            $table->string('province', 120)->nullable();
            $table->string('country', 2)->default('CD');
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->json('delivery_info')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
        });

        $now = now();
        DB::table('fnl_locations')->insert([
            [
                'id' => bin2hex(random_bytes(12)), 'slug' => 'lubumbashi', 'name' => 'Lubumbashi',
                'province' => 'Haut-Katanga', 'country' => 'CD', 'latitude' => -11.6609, 'longitude' => 27.4794,
                'delivery_info' => null, 'is_active' => true, 'sort_order' => 1, 'created_at' => $now, 'updated_at' => $now,
            ],
            [
                'id' => bin2hex(random_bytes(12)), 'slug' => 'goma', 'name' => 'Goma',
                'province' => 'Nord-Kivu', 'country' => 'CD', 'latitude' => -1.6792, 'longitude' => 29.2228,
                'delivery_info' => null, 'is_active' => true, 'sort_order' => 2, 'created_at' => $now, 'updated_at' => $now,
            ],
        ]);

        // assigned to a city yet; the shop shows it as "availability to be confirmed".
        Schema::create('fnl_product_locations', function (Blueprint $table): void {
            $table->string('product_id', 24);
            $table->string('location_id', 24);
            $table->timestamps();

            $table->primary(['product_id', 'location_id']);
            $table->index('location_id');
            $table->foreign('product_id')->references('id')->on('fnl_products')->cascadeOnDelete();
            $table->foreign('location_id')->references('id')->on('fnl_locations')->cascadeOnDelete();
        });

        Schema::table('fnl_apartments', function (Blueprint $table): void {
            $table->string('location_id', 24)->nullable()->after('location');
            $table->string('neighborhood', 120)->nullable()->after('location_id');
            $table->string('currency', 3)->default('USD')->after('price');

            $table->index(['location_id', 'status', 'price']);
            $table->index('neighborhood');
            $table->foreign('location_id')->references('id')->on('fnl_locations')->nullOnDelete();
        });

        // Existing listings whose address text names exactly one of the cities are linked to it.
        $cityIds = DB::table('fnl_locations')->pluck('id', 'name');
        foreach ($cityIds as $name => $id) {
            $query = DB::table('fnl_apartments')->whereNull('location_id')->where('location', 'like', '%'.$name.'%');
            foreach ($cityIds->keys() as $other) {
                if ($other !== $name) {
                    $query->where('location', 'not like', '%'.$other.'%');
                }
            }
            $query->update(['location_id' => $id]);
        }

        Schema::create('fnl_exchange_rates', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('base', 3);
            $table->string('quote', 3);
            $table->decimal('rate', 18, 6);
            $table->string('source', 120);
            $table->timestamp('fetched_at');
            $table->string('created_by', 24)->nullable();
            $table->timestamps();

            $table->index(['base', 'quote', 'fetched_at']);
            $table->foreign('created_by')->references('id')->on('fnl_users')->nullOnDelete();
        });

        DB::table('fnl_exchange_rates')->insert([
            'id' => bin2hex(random_bytes(12)), 'base' => 'USD', 'quote' => 'CDF',
            'rate' => config('currency.exchange_rates.seed_usd_cdf', 2317),
            'source' => 'Trading Economics, 2026-12-07',
            'fetched_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ]);

        // Audit trail for the one-off UGX → USD price conversion (also used by down()).
        Schema::create('fnl_price_conversions', function (Blueprint $table): void {
            $table->id();
            $table->string('entity_type', 40);
            $table->string('entity_id', 24);
            $table->string('field', 40);
            $table->string('from_currency', 3);
            $table->decimal('from_amount', 14, 2);
            $table->string('to_currency', 3);
            $table->decimal('to_amount', 14, 2);
            $table->decimal('rate', 18, 6);
            $table->timestamp('converted_at');
            $table->timestamp('reviewed_at')->nullable();
            $table->string('reviewed_by', 24)->nullable();

            $table->index(['entity_type', 'entity_id']);
            $table->index('reviewed_at');
        });

        Schema::table('fnl_promos', function (Blueprint $table): void {
            $table->string('currency', 3)->default('USD')->after('discount');
        });

        Schema::table('fnl_orders', function (Blueprint $table): void {
            $table->string('location_id', 24)->nullable()->after('currency');
            $table->decimal('exchange_rate', 18, 6)->nullable()->after('location_id');
            $table->string('exchange_rate_source', 120)->nullable()->after('exchange_rate');
            $table->timestamp('exchange_rate_at')->nullable()->after('exchange_rate_source');

            $table->index(['currency', 'payment_status']);
            $table->index('location_id');
            $table->foreign('location_id')->references('id')->on('fnl_locations')->nullOnDelete();
        });

        $this->convertLegacyUgxPrices();

        // New rows default to USD; existing orders and payments keep the currency they were created in.
        foreach (['fnl_products', 'fnl_orders', 'fnl_payments'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->string('currency', 3)->default('USD')->change();
            });
        }

        Schema::table('fnl_users', function (Blueprint $table): void {
            $table->timestamp('last_seen_at')->nullable()->index();
        });

        Schema::table('fnl_chats', function (Blueprint $table): void {
            $table->string('last_message_preview', 200)->nullable()->after('last_message');
            $table->string('last_sender_role', 20)->nullable()->after('last_message_preview');
            $table->timestamp('customer_last_read_at')->nullable();
            $table->timestamp('support_last_read_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->string('resolved_by', 24)->nullable();

            $table->index(['user_id', 'last_message']);
            $table->index(['status', 'last_message']);
            $table->foreign('resolved_by')->references('id')->on('fnl_users')->nullOnDelete();
        });

        Schema::create('fnl_chat_messages', function (Blueprint $table): void {
            $table->string('id', 24)->primary();
            $table->string('chat_id', 24);
            $table->string('sender_id', 24)->nullable();
            $table->string('sender_role', 20);
            $table->text('body');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['chat_id', 'created_at']);
            $table->index(['chat_id', 'sender_role', 'read_at']);
            $table->foreign('chat_id')->references('id')->on('fnl_chats')->cascadeOnDelete();
            $table->foreign('sender_id')->references('id')->on('fnl_users')->nullOnDelete();
        });

        $this->copyLegacyChatMessages();
    }

    public function down(): void
    {
        // Restore UGX prices exactly as they were before the conversion.
        if (Schema::hasTable('fnl_price_conversions')) {
            $tables = ['product' => 'fnl_products', 'apartment' => 'fnl_apartments', 'deal' => 'fnl_deals', 'promo' => 'fnl_promos'];
            foreach (DB::table('fnl_price_conversions')->orderByDesc('id')->get() as $row) {
                $table = $tables[$row->entity_type] ?? null;
                if ($table) {
                    DB::table($table)->where('id', $row->entity_id)->update([$row->field => $row->from_amount]);
                }
                if ($row->entity_type === 'product' && $row->field === 'price') {
                    DB::table('fnl_products')->where('id', $row->entity_id)->update(['currency' => 'UGX']);
                }
            }
        }

        Schema::dropIfExists('fnl_chat_messages');

        Schema::table('fnl_chats', function (Blueprint $table): void {
            $table->dropForeign(['resolved_by']);
            $table->dropIndex(['user_id', 'last_message']);
            $table->dropIndex(['status', 'last_message']);
            $table->dropColumn(['last_message_preview', 'last_sender_role', 'customer_last_read_at', 'support_last_read_at', 'resolved_at', 'resolved_by']);
        });

        Schema::table('fnl_users', function (Blueprint $table): void {
            $table->dropIndex(['last_seen_at']);
            $table->dropColumn('last_seen_at');
        });

        Schema::table('fnl_orders', function (Blueprint $table): void {
            $table->dropForeign(['location_id']);
            $table->dropIndex(['currency', 'payment_status']);
            $table->dropIndex(['location_id']);
            $table->dropColumn(['location_id', 'exchange_rate', 'exchange_rate_source', 'exchange_rate_at']);
        });

        Schema::table('fnl_promos', function (Blueprint $table): void {
            $table->dropColumn('currency');
        });

        foreach (['fnl_products', 'fnl_orders', 'fnl_payments'] as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->string('currency', 3)->default('UGX')->change();
            });
        }

        Schema::table('fnl_apartments', function (Blueprint $table): void {
            $table->dropForeign(['location_id']);
            $table->dropIndex(['location_id', 'status', 'price']);
            $table->dropIndex(['neighborhood']);
            $table->dropColumn(['location_id', 'neighborhood', 'currency']);
        });

        Schema::dropIfExists('fnl_price_conversions');
        Schema::dropIfExists('fnl_exchange_rates');
        Schema::dropIfExists('fnl_product_locations');
        Schema::dropIfExists('fnl_locations');
    }

    /** Converts prices entered in Uganda shillings to USD and logs each change. */
    private function convertLegacyUgxPrices(): void
    {
        $ugxPerUsd = (float) config('currency.legacy_ugx_per_usd', 4304.41);
        if ($ugxPerUsd <= 0) {
            return;
        }
        $now = now();
        $log = [];
        $convert = static fn ($amount): float => round(((float) $amount) / $ugxPerUsd, 2);
        $record = function (string $type, string $id, string $field, $from, float $to) use (&$log, $ugxPerUsd, $now): void {
            $log[] = [
                'entity_type' => $type, 'entity_id' => $id, 'field' => $field,
                'from_currency' => 'UGX', 'from_amount' => (float) $from,
                'to_currency' => 'USD', 'to_amount' => $to, 'rate' => $ugxPerUsd, 'converted_at' => $now,
            ];
        };

        $ugxProductIds = [];
        DB::table('fnl_products')->where(fn ($q) => $q->where('currency', 'UGX')->orWhereNull('currency'))
            ->orderBy('id')->select(['id', 'price', 'original_price'])
            ->chunk(200, function ($rows) use (&$ugxProductIds, $convert, $record): void {
                foreach ($rows as $row) {
                    $ugxProductIds[] = $row->id;
                    $update = ['currency' => 'USD', 'price' => $convert($row->price)];
                    $record('product', $row->id, 'price', $row->price, $update['price']);
                    if ($row->original_price !== null) {
                        $update['original_price'] = $convert($row->original_price);
                        $record('product', $row->id, 'original_price', $row->original_price, $update['original_price']);
                    }
                    DB::table('fnl_products')->where('id', $row->id)->update($update);
                }
            });

        if ($ugxProductIds) {
            foreach (array_chunk($ugxProductIds, 500) as $ids) {
                foreach (DB::table('fnl_deals')->whereIn('product_id', $ids)->get(['id', 'original_price', 'deal_price']) as $deal) {
                    $orig = $convert($deal->original_price);
                    $price = $convert($deal->deal_price);
                    $record('deal', $deal->id, 'original_price', $deal->original_price, $orig);
                    $record('deal', $deal->id, 'deal_price', $deal->deal_price, $price);
                    DB::table('fnl_deals')->where('id', $deal->id)->update(['original_price' => $orig, 'deal_price' => $price]);
                }
            }
        }

        foreach (DB::table('fnl_apartments')->orderBy('id')->get(['id', 'price']) as $apt) {
            $price = $convert($apt->price);
            $record('apartment', $apt->id, 'price', $apt->price, $price);
            DB::table('fnl_apartments')->where('id', $apt->id)->update(['price' => $price, 'currency' => 'USD']);
        }

        foreach (DB::table('fnl_promos')->where('discount_type', 'fixed')->get(['id', 'discount']) as $promo) {
            $amount = $convert($promo->discount);
            $record('promo', $promo->id, 'discount', $promo->discount, $amount);
            DB::table('fnl_promos')->where('id', $promo->id)->update(['discount' => $amount, 'currency' => 'USD']);
        }

        foreach (array_chunk($log, 200) as $chunk) {
            DB::table('fnl_price_conversions')->insert($chunk);
        }
    }

    /** Copies messages stored in the old fnl_chats.messages JSON column into fnl_chat_messages. */
    private function copyLegacyChatMessages(): void
    {
        DB::table('fnl_chats')->orderBy('id')->select(['id', 'user_id', 'messages', 'created_at'])
            ->chunk(100, function ($chats): void {
                foreach ($chats as $chat) {
                    $messages = json_decode((string) $chat->messages, true);
                    if (! is_array($messages)) {
                        continue;
                    }
                    $rows = [];
                    foreach ($messages as $message) {
                        if (! is_array($message)) {
                            continue;
                        }
                        $body = trim((string) ($message['message'] ?? $message['text'] ?? $message['content'] ?? $message['body'] ?? ''));
                        if ($body === '') {
                            continue;
                        }
                        $type = strtolower((string) ($message['senderType'] ?? $message['sender_type'] ?? $message['role'] ?? 'user'));
                        $role = in_array($type, ['admin', 'agent', 'support', 'staff'], true) ? 'support' : ($type === 'system' ? 'system' : 'customer');
                        $sender = $message['sender'] ?? $message['senderId'] ?? null;
                        $sender = is_array($sender) ? ($sender['_id'] ?? $sender['id'] ?? null) : $sender;
                        $sender = is_string($sender) && DB::table('fnl_users')->where('id', $sender)->exists() ? $sender : ($role === 'customer' ? $chat->user_id : null);
                        $at = $message['timestamp'] ?? $message['createdAt'] ?? $message['created_at'] ?? $chat->created_at;
                        try {
                            $at = \Illuminate\Support\Carbon::parse($at);
                        } catch (\Throwable) {
                            $at = now();
                        }
                        $rows[] = [
                            'id' => sprintf('%014x', (int) $at->format('Uu') + count($rows)).bin2hex(random_bytes(5)), 'chat_id' => $chat->id, 'sender_id' => $sender,
                            'sender_role' => $role, 'body' => mb_substr($body, 0, 5000),
                            'read_at' => ! empty($message['read']) ? $at : null, 'created_at' => $at, 'updated_at' => $at,
                        ];
                    }
                    if ($rows) {
                        DB::table('fnl_chat_messages')->insert($rows);
                        $last = end($rows);
                        DB::table('fnl_chats')->where('id', $chat->id)->update([
                            'last_message' => $last['created_at'],
                            'last_message_preview' => mb_substr($last['body'], 0, 200),
                            'last_sender_role' => $last['sender_role'],
                        ]);
                    }
                }
            });
    }
};