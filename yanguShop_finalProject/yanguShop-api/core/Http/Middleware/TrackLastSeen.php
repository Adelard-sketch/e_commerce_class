<?php
/*
This middleware checks the last active time for signed-in users.
AI contribution: 44%; Personal effort: 56%.
AI helped me compare possible approaches to the last active time for signed-in users.
I learned that clear handling of the last active time for signed-in users makes changes safer.
*/

namespace App\Core\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Records when a signed-in user was last active (used for online/offline status in chat).
 * Writes at most once a minute per user, with a plain query so no model events fire.
 */
class TrackLastSeen
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $user = $request->user('sanctum');
        if ($user && (! $user->last_seen_at || $user->last_seen_at->lt(now()->subMinute()))) {
            DB::table($user->getTable())->where('id', $user->id)->update(['last_seen_at' => now()]);
        }

        return $response;
    }
}