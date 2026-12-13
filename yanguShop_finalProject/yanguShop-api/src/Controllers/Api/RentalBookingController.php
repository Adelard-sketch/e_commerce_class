<?php
/*
This controller handles rental requests, agent tours, and rent payments.
AI contribution: 79%; Personal effort: 21%.
AI helped me review the main rules behind rental requests, agent tours, and rent payments.
I learned to check rental requests, agent tours, and rent payments before relying on its result.
*/

namespace App\Controllers\Api;

use App\Controllers\Controller;
use App\Models\Agent;
use App\Models\Apartment;
use App\Models\RentalBooking;
use App\Support\ApiResponse;
use App\Support\Money;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class RentalBookingController extends Controller
{
    public function store(Request $request, string $apartmentId): JsonResponse
    {
        $validated = $request->validate([
            'tourRequired' => ['required', 'boolean'],
            'preferredDate' => [Rule::requiredIf($request->boolean('tourRequired')), 'nullable', 'date', 'after_or_equal:today'],
            'preferredTime' => ['nullable', 'string', 'max:20'],
            'message' => ['nullable', 'string', 'max:2000'],
        ]);
        $user = $request->user();

        $booking = DB::transaction(function () use ($apartmentId, $validated, $user): RentalBooking {
            $apartment = Apartment::query()->lockForUpdate()->find($apartmentId);
            abort_unless(
                $apartment && $apartment->status === 'active' && $apartment->available !== 'unavailable',
                404,
                __('This apartment is not available')
            );
            $existing = RentalBooking::query()
                ->where('apartment_id', $apartment->id)
                ->where('tenant_user_id', $user->id)
                ->whereIn('status', ['requested', 'confirmed'])
                ->exists();
            abort_if($existing, 409, __('You already have an active request for this apartment'));

            $rent = Money::round((float) $apartment->price, $apartment->currency);
            $commission = Money::round($rent * 0.05, $apartment->currency);

            $booking = RentalBooking::create([
                'apartment_id' => $apartment->id,
                'apartment_title' => $apartment->title,
                'tenant_user_id' => $user->id,
                'tenant_name' => $user->name ?: $user->email,
                'tenant_email' => $user->email,
                'tenant_phone' => $user->phone,
                'rent_amount' => $rent,
                'minimum_rental_months' => $apartment->minimum_rental_months,
                'paid_months' => 0,
                'currency' => $apartment->currency,
                'commission_rate' => 5,
                'commission_amount' => $commission,
                'landlord_amount' => Money::round($rent - $commission, $apartment->currency),
                'tour_required' => $validated['tourRequired'],
                'tour_status' => $validated['tourRequired'] ? 'requested' : 'not_requested',
                'status' => 'requested',
                'payout_status' => 'not_due',
                'preferred_date' => $validated['preferredDate'] ?? null,
                'preferred_time' => $validated['preferredTime'] ?? null,
                'message' => $validated['message'] ?? null,
            ]);

            $apartment->increment('contact_count');

            return $booking;
        });

        return ApiResponse::success($this->serialize($booking->load(['apartment', 'assignedAgent', 'latestPayment'])), 'Rental request received', 201);
    }

    public function mine(Request $request): JsonResponse
    {
        $bookings = RentalBooking::query()
            ->with(['apartment:id,title,location', 'assignedAgent', 'latestPayment'])
            ->where('tenant_user_id', $request->user()->id)
            ->latest()
            ->limit(100)
            ->get();

        return ApiResponse::success([
            'bookings' => $bookings->map(fn (RentalBooking $booking): array => $this->serialize($booking))->all(),
        ], 'Rental requests retrieved');
    }

    public function adminIndex(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in([...RentalBooking::STATUSES, 'all'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $query = RentalBooking::query()->with(['apartment:id,title,location', 'tenant', 'assignedAgent', 'latestPayment'])->latest();
        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }
        $page = $query->paginate((int) ($filters['limit'] ?? 50));
        $agents = Agent::query()->where('status', 'approved')->where('active', true)
            ->orderBy('name')->get(['id', 'name', 'email', 'phone']);

        return ApiResponse::success([
            'bookings' => $page->getCollection()->map(fn (RentalBooking $booking): array => $this->serialize($booking))->all(),
            'agents' => $agents->map(fn (Agent $agent): array => [
                '_id' => $agent->id,
                'name' => $agent->name,
                'email' => $agent->email,
                'phone' => $agent->phone,
            ])->all(),
            'pagination' => [
                'total' => $page->total(),
                'page' => $page->currentPage(),
                'limit' => $page->perPage(),
                'pages' => $page->lastPage(),
            ],
        ], 'Rental requests retrieved');
    }

    public function agentIndex(Request $request): JsonResponse
    {
        $agent = $this->currentAgent($request);
        $bookings = RentalBooking::query()
            ->with(['apartment:id,title,location', 'tenant', 'latestPayment'])
            ->where('assigned_agent_id', $agent->id)
            ->whereIn('status', ['requested', 'confirmed'])
            ->latest()
            ->limit(100)
            ->get();

        return ApiResponse::success([
            'bookings' => $bookings->map(fn (RentalBooking $booking): array => $this->serialize($booking))->all(),
        ], 'Assigned tours retrieved');
    }

    public function updateAgentTour(Request $request, string $id): JsonResponse
    {
        $agent = $this->currentAgent($request);
        $validated = $request->validate([
            'tourStatus' => ['required', Rule::in(['scheduled', 'completed'])],
            'tourDate' => [Rule::requiredIf($request->input('tourStatus') === 'scheduled'), 'nullable', 'date', 'after_or_equal:today'],
            'tourTime' => ['nullable', 'string', 'max:20'],
        ]);

        $booking = DB::transaction(function () use ($id, $agent, $validated): RentalBooking {
            $booking = RentalBooking::query()->lockForUpdate()->findOrFail($id);
            abort_unless($booking->assigned_agent_id === $agent->id, 403, __('This rental request is not assigned to you'));
            abort_unless($booking->tour_required && in_array($booking->status, ['requested', 'confirmed'], true), 422, __('This tour cannot be updated'));
            abort_if($booking->tour_status === 'completed', 422, __('This tour is already complete'));

            $booking->tour_status = $validated['tourStatus'];
            if ($validated['tourStatus'] === 'scheduled') {
                $booking->tour_date = $validated['tourDate'];
                $booking->tour_time = $validated['tourTime'] ?? null;
            }
            $booking->save();

            return $booking;
        });

        return ApiResponse::success($this->serialize($booking->load(['apartment', 'assignedAgent', 'latestPayment'])), 'Tour updated');
    }

    public function updateAdmin(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'assignedAgentId' => ['sometimes', 'nullable', 'string', 'size:24', 'exists:fn_agents,id'],
            'status' => ['sometimes', Rule::in(['confirmed', 'cancelled'])],
        ]);

        $booking = DB::transaction(function () use ($id, $validated, $request): RentalBooking {
            $booking = RentalBooking::query()->lockForUpdate()->findOrFail($id);
            abort_unless(in_array($booking->status, ['requested', 'confirmed'], true), 422, __('This rental request can no longer be changed'));

            if (array_key_exists('assignedAgentId', $validated)) {
                $agentId = $validated['assignedAgentId'];
                if ($agentId !== null) {
                    $agentIsAvailable = Agent::query()->whereKey($agentId)
                        ->where('status', 'approved')->where('active', true)->exists();
                    abort_unless($agentIsAvailable, 422, __('Choose an approved, active agent'));
                }
                $booking->assigned_agent_id = $agentId;
            }

            if (($validated['status'] ?? null) === 'confirmed') {
                abort_unless($booking->status === 'requested', 422, __('This rental request has already been confirmed'));
                abort_unless($booking->assigned_agent_id, 422, __('Assign an agent before confirming this rental'));
                abort_if($booking->tour_required && $booking->tour_status !== 'completed', 422, __('Complete the requested tour before confirming this rental'));
                $apartment = Apartment::query()->lockForUpdate()->find($booking->apartment_id);
                abort_unless($apartment && $apartment->status === 'active', 422, __('This apartment is no longer available'));
                $anotherConfirmedBooking = RentalBooking::query()
                    ->where('apartment_id', $booking->apartment_id)
                    ->where('id', '!=', $booking->id)
                    ->whereIn('status', ['confirmed', 'paid'])
                    ->exists();
                abort_if($anotherConfirmedBooking, 409, __('Another tenant already has this apartment'));
                $booking->status = 'confirmed';
                $booking->confirmed_at = now();
                $booking->confirmed_by = $request->user()->id;
            } elseif (($validated['status'] ?? null) === 'cancelled') {
                abort_if($booking->payments()->whereIn('status', ['initiated', 'paid'])->exists(), 422, __('A rental with an active payment cannot be cancelled'));
                $booking->status = 'cancelled';
            }

            $booking->save();

            return $booking;
        });

        return ApiResponse::success($this->serialize($booking->load(['apartment', 'tenant', 'assignedAgent', 'latestPayment'])), 'Rental request updated');
    }

    public function recordPayout(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'reference' => ['required', 'string', 'max:120'],
            'note' => ['nullable', 'string', 'max:2000'],
        ]);
        $booking = DB::transaction(function () use ($id, $validated, $request): RentalBooking {
            $booking = RentalBooking::query()->lockForUpdate()->findOrFail($id);
            abort_unless($booking->status === 'paid', 422, __('The tenant payment must be complete before recording a payout'));
            abort_unless($booking->payout_status === 'pending', 422, __('The landlord payout has already been recorded'));

            $booking->forceFill([
                'payout_status' => 'paid',
                'payout_reference' => trim($validated['reference']),
                'payout_note' => $validated['note'] ?? null,
                'payout_at' => now(),
                'payout_by' => $request->user()->id,
            ])->save();

            return $booking;
        });

        return ApiResponse::success($this->serialize($booking->load(['apartment', 'tenant', 'assignedAgent', 'latestPayment'])), 'Landlord payout recorded');
    }

    private function currentAgent(Request $request): Agent
    {
        $agent = Agent::query()->where('user_id', $request->user()->id)
            ->where('status', 'approved')->where('active', true)->first();
        abort_unless($agent, 403, __('An approved, active agent account is required'));

        return $agent;
    }

    private function serialize(RentalBooking $booking): array
    {
        return [
            '_id' => $booking->id,
            'apartment' => [
                '_id' => $booking->apartment_id,
                'title' => $booking->apartment?->title ?: $booking->apartment_title,
                'location' => $booking->apartment?->location,
            ],
            'tenant' => [
                '_id' => $booking->tenant_user_id,
                'name' => $booking->tenant?->name ?: $booking->tenant_name,
                'email' => $booking->tenant?->email ?: $booking->tenant_email,
                'phone' => $booking->tenant?->phone ?: $booking->tenant_phone,
            ],
            'assignedAgent' => $booking->assignedAgent ? [
                '_id' => $booking->assignedAgent->id,
                'name' => $booking->assignedAgent->name,
                'email' => $booking->assignedAgent->email,
                'phone' => $booking->assignedAgent->phone,
            ] : null,
            'rentAmount' => (float) $booking->rent_amount,
            'minimumRentalMonths' => (int) $booking->minimum_rental_months,
            'paidMonths' => (int) $booking->paid_months,
            'currency' => $booking->currency,
            'commissionRate' => (float) $booking->commission_rate,
            'commissionAmount' => (float) $booking->commission_amount,
            'landlordAmount' => (float) $booking->landlord_amount,
            'tourRequired' => (bool) $booking->tour_required,
            'tourStatus' => $booking->tour_status,
            'preferredDate' => $booking->preferred_date?->toDateString(),
            'preferredTime' => $booking->preferred_time,
            'tourDate' => $booking->tour_date?->toDateString(),
            'tourTime' => $booking->tour_time,
            'message' => $booking->message,
            'status' => $booking->status,
            'paymentStatus' => $booking->latestPayment?->status,
            'paymentId' => $booking->latestPayment?->id,
            'payoutStatus' => $booking->payout_status,
            'payoutReference' => $booking->payout_reference,
            'payoutNote' => $booking->payout_note,
            'payoutAt' => $booking->payout_at?->toIso8601String(),
            'createdAt' => $booking->created_at?->toIso8601String(),
        ];
    }
}