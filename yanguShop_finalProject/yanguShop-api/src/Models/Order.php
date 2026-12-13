<?php
/*
This model stores customer purchases, item totals, and order status.
AI contribution: 26%; Personal effort: 74%.
AI suggestions helped me keep the handling of customer purchases, item totals, and order status consistent.
A useful lesson was to test customer purchases, item totals, and order status with good and bad inputs.
*/

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Order extends Model
{
    protected $table = 'fn_orders';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'order_number',
        'user_id',
        'guest_info',
        'items',
        'subtotal',
        'tax',
        'tax_rate',
        'shipping',
        'discount',
        'total',
        'currency',
        'location_id',
        'exchange_rate',
        'exchange_rate_source',
        'exchange_rate_at',
        'promo_code',
        'promo_discount',
        'status',
        'payment_status',
        'fulfillment_status',
        'shipping_address',
        'billing_address',
        'shipping_method',
        'tracking_number',
        'carrier',
        'payment_method',
        'payment_intent_id',
        'transaction_id',
        'shop_id',
        'order_date',
        'confirmed_at',
        'shipped_at',
        'delivered_at',
        'cancelled_at',
        'customer_notes',
        'internal_notes',
        'status_history',
        'source',
        'referrer',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'created_by',
        'updated_by',
        'cancelled_by',
        'cancellation_reason',
    ];

    protected function casts(): array
    {
        return [
            'items' => 'array',
            'exchange_rate' => 'float',
            'exchange_rate_at' => 'datetime',
            'guest_info' => 'array',
            'shipping_address' => 'array',
            'billing_address' => 'array',
            'shipping_method' => 'array',
            'payment_method' => 'array',
            'status_history' => 'array',
            'subtotal' => 'float',
            'tax' => 'float',
            'tax_rate' => 'float',
            'shipping' => 'float',
            'discount' => 'float',
            'total' => 'float',
            'promo_discount' => 'float',
            'order_date' => 'datetime',
            'confirmed_at' => 'datetime',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    protected static function booted(): void
    {
        static::creating(function (self $order): void {
            $order->id ??= bin2hex(random_bytes(12));
            $order->order_number ??= 'ORD-'.now()->format('YmdHis').'-'.str_pad((string) random_int(0, 999), 3, '0', STR_PAD_LEFT);
            $order->order_date ??= now();
        });
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'location_id');
    }
}