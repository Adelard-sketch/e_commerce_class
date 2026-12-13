<?php
/*
This controller handles agent applications, approvals, and referrals.
AI contribution: 79%; Personal effort: 21%.
AI suggestions helped me keep the handling of agent applications, approvals, and referrals consistent.
A useful lesson was to test agent applications, approvals, and referrals with good and bad inputs.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Agent;
use App\Models\Order;
use App\Models\Promo;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AgentController extends Controller
{
    public function dashboard(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user?->role === 'agent', 403, 'An approved agent account is required');

        $agent = Agent::query()->with('promos')
            ->where('user_id', $user->id)
            ->first();
        abort_if(! $agent, 404, 'Agent profile not found');
        abort_unless($agent->status === 'approved' && $agent->active, 403, 'Agent account is pending approval');

        $promos = $this->agentPromos($agent, $user);
        $codes = $promos->pluck('code');
        $orders = Order::query()->whereIn('promo_code', $codes);
        $rate = (float) $agent->commission_rate / 100;
        $perCurrency = static fn ($query, string $aggregate): array => $query
            ->selectRaw("currency, {$aggregate}(total) as amount")->groupBy('currency')
            ->pluck('amount', 'currency')
            ->map(static fn ($v, $c): float => \App\Support\Money::round((float) $v * $rate, (string) $c))
            ->all();
        $earnings = $perCurrency((clone $orders)->where('payment_status', 'paid'), 'SUM');
        $pending = $perCurrency((clone $orders)->where('payment_status', 'pending'), 'SUM');
        $average = $perCurrency((clone $orders)->whereNotIn('status', ['cancelled']), 'AVG');
        $totalReferrals = (clone $orders)->distinct()->count('user_id');
        $promo = $promos->first(fn (Promo $item): bool => $item->active) ?? $promos->first();

        return response()->json([
            'agent' => [
                'name' => $agent->name,
                'email' => $agent->email,
                'phone' => $agent->phone,
                'businessName' => $agent->business_name,
                'status' => $agent->status,
                'active' => $agent->active,
                'joinDate' => $agent->created_at,
                'commissionRate' => (float) $agent->commission_rate,
            ],
            'promo' => $promo ? ['code' => $promo->code] : null,
            'stats' => [
                'totalReferrals' => $totalReferrals,
                'earningsByCurrency' => (object) $earnings,
                'pendingByCurrency' => (object) $pending,
                'avgCommissionByCurrency' => (object) $average,
            ],
        ]);
    }

    public function referrals(Request $request): JsonResponse
    {
        $agent = $this->currentAgent($request);
        $validated = $request->validate([
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $promos = $this->agentPromos($agent, $request->user());
        $orders = Order::query()
            ->with('user')
            ->whereIn('promo_code', $promos->pluck('code'))
            ->latest();
        $referrals = $orders->paginate((int) ($validated['limit'] ?? 20));

        return response()->json([
            'referrals' => $referrals->getCollection()->map(function (Order $order): array {
                return [
                    'orderNumber' => $order->order_number,
                    'customerName' => $order->user?->name
                        ?? data_get($order->shipping_address, 'name', 'Customer'),
                    'createdAt' => $order->created_at,
                    'amount' => (float) $order->total,
                    'currency' => $order->currency,
                    'status' => $order->status,
                ];
            }),
            'pagination' => [
                'page' => $referrals->currentPage(),
                'limit' => $referrals->perPage(),
                'total' => $referrals->total(),
                'pages' => $referrals->lastPage(),
            ],
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'status' => ['nullable', 'in:pending,approved,rejected'],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $query = Agent::query()->with('promos')->latest();
        if (! empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }
        $agents = $query->paginate((int) ($validated['limit'] ?? 100));

        return response()->json([
            'data' => $agents->getCollection()->map(fn (Agent $agent): array => $this->serializeAgent($agent)),
            'pagination' => [
                'page' => $agents->currentPage(),
                'limit' => $agents->perPage(),
                'total' => $agents->total(),
                'pages' => $agents->lastPage(),
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $agent = Agent::query()->with('promos')->findOrFail($id);

        return response()->json(['data' => $this->serializeAgent($agent, true)]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_unless($user, 401, 'Please sign in before applying to become an agent');
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
            'address' => ['nullable', 'string', 'max:255'],
            'occupation' => ['nullable', 'string', 'max:255'],
            'socialLinks' => ['nullable', 'array'],
            'socialLinks.*' => ['string', 'max:500'],
            'about' => ['nullable', 'string', 'max:2000'],
        ]);
        abort_unless(
            Str::lower(trim($validated['email'])) === Str::lower($user->email),
            422,
            'The application email must match your signed-in account'
        );
        abort_if(Agent::query()->where('user_id', $user->id)->exists(), 422, 'An agent application already exists');

        $agent = Agent::create([
            'name' => $validated['name'],
            'user_id' => $user->id,
            'email' => $user->email,
            'phone' => $validated['phone'] ?? '',
            'address' => $validated['address'] ?? null,
            'occupation' => $validated['occupation'] ?? null,
            'social_links' => $validated['socialLinks'] ?? null,
            'notes' => $validated['about'] ?? null,
            'status' => 'pending',
            'active' => false,
        ]);

        return response()->json([
            'message' => __('Agent application submitted for review'),
            'agent' => $this->serializeAgent($agent),
        ], 201);
    }

    public function adminStore(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:40'],
            'whatsapp' => ['nullable', 'string', 'max:40'],
            'address' => ['nullable', 'string', 'max:255'],
        ]);
        $email = Str::lower(trim($validated['email']));
        $applicant = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();
        abort_if(! $applicant || $applicant->role !== 'customer', 422, 'The email must belong to an existing customer account');
        abort_if(
            Agent::query()->where('user_id', $applicant->id)->orWhere('email', $email)->exists(),
            422,
            'An agent application already exists for this account'
        );

        $agent = Agent::create([
            'name' => $validated['name'],
            'user_id' => $applicant->id,
            'email' => $email,
            'phone' => $validated['phone'],
            'whatsapp' => $validated['whatsapp'] ?? null,
            'address' => $validated['address'] ?? null,
            'status' => 'pending',
            'active' => false,
        ]);

        return response()->json([
            'message' => __('Agent application submitted for review'),
            'agent' => $this->serializeAgent($agent),
        ], 201);
    }

    public function approve(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
            'promo.discount' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'promo.minItems' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $agent = DB::transaction(function () use ($id, $request, $validated): Agent {
            $agent = Agent::query()->lockForUpdate()->findOrFail($id);
            abort_unless($agent->status === 'pending', 422, 'Only pending applications can be approved');
            $user = User::query()->whereKey($agent->user_id)->lockForUpdate()->first();
            abort_if(! $user, 422, 'The applicant must have a linked account before approval');

            $code = 'AG'.Str::upper(substr($agent->id, -6));
            if (Promo::query()->where('code', $code)->exists()) {
                $code .= Str::upper(Str::random(4));
            }
            $discount = (float) ($validated['promo']['discount'] ?? 10);
            Promo::create([
                'code' => $code,
                'description' => 'Agent referral code for '.$agent->name,
                'discount' => $discount,
                'discount_percent' => $discount,
                'discount_type' => 'percentage',
                'agent_id' => $agent->id,
                'assigned_to_agent' => $agent->user_id,
                'created_by' => $request->user()->id,
                'active' => true,
                'min_items' => (int) ($validated['promo']['minItems'] ?? 1),
            ]);

            $agent->forceFill([
                'status' => 'approved',
                'active' => true,
                'approved_by' => $request->user()->id,
                'approved_at' => now(),
                'rejection_reason' => null,
            ])->save();
            $user->forceFill([
                'role' => 'agent',
                'is_agent_approved' => true,
            ])->save();

            return $agent->load('promos');
        });

        return response()->json(['message' => __('Agent approved'), 'agent' => $this->serializeAgent($agent)]);
    }

    public function reject(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:1000'],
        ]);
        $agent = Agent::query()->findOrFail($id);
        abort_unless($agent->status === 'pending', 422, 'Only pending applications can be rejected');
        $agent->forceFill([
            'status' => 'rejected',
            'active' => false,
            'rejection_reason' => $validated['reason'],
        ])->save();

        return response()->json(['message' => __('Agent application rejected')]);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'commissionRate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'promoDiscount' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'promoMinItems' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);
        $agent = Agent::query()->findOrFail($id);
        if (array_key_exists('commissionRate', $validated)) {
            $agent->commission_rate = $validated['commissionRate'];
        }
        if (array_key_exists('notes', $validated)) {
            $agent->notes = $validated['notes'];
        }
        $agent->save();

        if (array_key_exists('promoDiscount', $validated) || array_key_exists('promoMinItems', $validated)) {
            $promo = $agent->promos()->latest()->first();
            if ($promo) {
                if (array_key_exists('promoDiscount', $validated)) {
                    $promo->discount = $validated['promoDiscount'];
                    $promo->discount_percent = $validated['promoDiscount'];
                }
                if (array_key_exists('promoMinItems', $validated)) {
                    $promo->min_items = $validated['promoMinItems'];
                }
                $promo->save();
            }
        }

        return response()->json(['message' => __('Agent updated'), 'agent' => $this->serializeAgent($agent->load('promos'), true)]);
    }

    public function deactivate(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $agent = Agent::query()->findOrFail($id);
        $agent->forceFill(['active' => false])->save();
        User::query()->whereKey($agent->user_id)->update([
            'role' => 'customer',
            'is_agent_approved' => false,
        ]);

        return response()->json(['message' => __('Agent deactivated')]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->authorizeAdmin($request);
        $agent = Agent::query()->findOrFail($id);
        $userId = $agent->user_id;
        $agent->promos()->delete();
        $agent->delete();
        if ($userId) {
            User::query()->whereKey($userId)->update([
                'role' => 'customer',
                'is_agent_approved' => false,
            ]);
        }

        return response()->json(['message' => __('Agent removed')]);
    }

    private function currentAgent(Request $request): Agent
    {
        abort_unless($request->user()?->role === 'agent', 403, 'An approved agent account is required');
        $agent = Agent::query()->where('user_id', $request->user()->id)->first();
        abort_if(! $agent, 404, 'Agent profile not found');
        abort_unless($agent->status === 'approved' && $agent->active, 403, 'Agent account is pending approval');

        return $agent;
    }

    private function agentPromos(Agent $agent, User $user)
    {
        return Promo::query()
            ->where(function ($query) use ($agent, $user): void {
                $query->where('agent_id', $agent->id)
                    ->orWhere('agent_id', $user->id)
                    ->orWhere('assigned_to_agent', $agent->id)
                    ->orWhere('assigned_to_agent', $user->id);
            })
            ->latest()
            ->get();
    }

    private function serializeAgent(Agent $agent, bool $includePrivate = false): array
    {
        $data = [
            '_id' => $agent->id,
            'name' => $agent->name,
            'email' => $agent->email,
            'phone' => $agent->phone,
            'whatsapp' => $agent->whatsapp,
            'address' => $agent->address,
            'city' => $agent->city,
            'state' => $agent->state,
            'businessName' => $agent->business_name,
            'occupation' => $agent->occupation,
            'socialLinks' => $agent->social_links ?? [],
            'status' => $agent->status,
            'active' => $agent->active,
            'commissionRate' => (float) $agent->commission_rate,
            'totalOrders' => $agent->total_orders,
            'totalRevenue' => (float) $agent->total_revenue,
            'code' => $agent->promos->first()?->code,
            'discount' => $agent->promos->first()?->discount,
            'minItems' => $agent->promos->first()?->min_items,
            'createdAt' => $agent->created_at,
        ];
        if ($includePrivate) {
            $data['notes'] = $agent->notes;
            $data['rejectionReason'] = $agent->rejection_reason;
            $data['approvedAt'] = $agent->approved_at;
        }

        return $data;
    }

    private function authorizeAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'admin', 403, 'Access denied');
    }
}