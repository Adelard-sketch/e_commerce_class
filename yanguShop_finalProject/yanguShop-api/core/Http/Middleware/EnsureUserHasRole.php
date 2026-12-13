<?php
/*
This middleware checks access checks for protected roles.
AI contribution: 46%; Personal effort: 54%.
With AI, I checked the expected behavior around access checks for protected roles.
I learned to keep access checks for protected roles aligned with the rest of the app.
*/

namespace App\Core\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Server-side role guard. Usage in routes: ->middleware('role:admin') or 'role:admin,agent'.
 * Frontend route guards are only a convenience; this is the real authorization check.
 */
class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['success' => false, 'message' => __('Unauthenticated.')], 401);
        }

        if (! in_array($user->role, $roles, true) || $user->is_active === false) {
            return response()->json(['success' => false, 'message' => __('Access denied')], 403);
        }

        return $next($request);
    }
}