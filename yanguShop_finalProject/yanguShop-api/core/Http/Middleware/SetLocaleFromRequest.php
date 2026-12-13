<?php
/*
This middleware checks the language for each API request.
AI contribution: 35%; Personal effort: 65%.
I asked AI to review how this file supports the language for each API request.
The key lesson was to verify the language for each API request instead of trusting assumptions.
*/

namespace App\Core\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Uses the language chosen in the frontend (X-Locale header, then Accept-Language)
 * so validation and API messages come back in French, English or Swahili.
 */
class SetLocaleFromRequest
{
    public const SUPPORTED = ['fr', 'en', 'sw'];

    public function handle(Request $request, Closure $next): Response
    {
        $requested = strtolower(substr((string) $request->header('X-Locale', ''), 0, 2));

        if (! in_array($requested, self::SUPPORTED, true)) {
            $requested = strtolower(substr((string) $request->getPreferredLanguage(self::SUPPORTED), 0, 2));
        }

        app()->setLocale(in_array($requested, self::SUPPORTED, true) ? $requested : config('app.locale', 'fr'));

        return $next($request);
    }
}