<?php
/*
This controller handles account sign-up, email codes, and login.
AI contribution: 82%; Personal effort: 18%.
I asked AI to review how this file supports account sign-up, email codes, and login.
The key lesson was to verify account sign-up, email codes, and login instead of trusting assumptions.
*/

namespace App\Controllers\Api;

use Closure;
use App\Controllers\Controller;
use App\Mail\LoginCodeMail;
use App\Mail\WelcomeVerificationMail;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'email' => ['required', 'email', 'max:255', 'unique:fn_users,email'],
            'password' => ['required', 'string', $this->minimumNonWhitespacePasswordLength(6)],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);
        $code = $this->code();
        $user = User::create([
            ...$validated,
            'email' => Str::lower(trim($validated['email'])),
            'role' => 'customer',
            'is_verified' => false,
            'verification_code' => $code,
            'verification_expires' => now()->addHour(),
        ]);

        $emailDeliveryFailed = false;
        try {
            $this->sendWelcomeVerification($user, $code);
        } catch (Throwable $e) {
            $emailDeliveryFailed = true;
            report($e);
        }

        $message = $emailDeliveryFailed
            ? __('Account created. The welcome email could not be sent. Use Resend verification on the login page.')
            : __('Account created. Please login.');

        return response()->json([
            'data' => [
                'message' => $message,
                'email' => $user->email,
                'redirect' => '/login',
                'isVerified' => false,
                'emailDeliveryFailed' => $emailDeliveryFailed,
            ],
            'message' => $message,
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $user = User::where('email', Str::lower(trim($validated['email'])))->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json(['message' => __('Invalid credentials')], 400);
        }
        if (! $user->is_active) {
            return response()->json(['message' => __('Account is inactive')], 400);
        }
        if ($user->role === 'agent' && ! $user->is_agent_approved) {
            return response()->json(['message' => __('Agent account pending approval')], 400);
        }

        $code = $this->code();
        $emailDeliveryFailed = false;
        try {
            $user->forceFill([
                'login_code' => $code,
                'login_expires' => now()->addMinutes(10),
            ])->save();

            try {
                $this->sendCode($user, $code, __('mail_codes.code_subject'));
            } catch (Throwable $e) {
                $emailDeliveryFailed = true;
                report($e);
            }
        } catch (Throwable $e) {
            report($e);
            return response()->json([
                'message' => __('Unable to prepare your login code. Please try again.'),
            ], 503);
        }

        return response()->json([
            'data' => [
                'message' => $emailDeliveryFailed
                    ? __('The login code could not be emailed. Use the verification code from the server.')
                    : __('Login code sent'),
                'email' => $user->email,
                'needCode' => true,
                'via' => ['email' => true, 'whatsapp' => false],
                'isVerified' => (bool) $user->is_verified,
                'emailDeliveryFailed' => $emailDeliveryFailed,
            ],
            'message' => $emailDeliveryFailed
                ? __('The login code could not be emailed. Use the verification code from the server.')
                : __('Login code sent'),
        ]);
    }

    public function verifyEmail(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'code' => ['required', 'string', 'size:6'],
        ]);
        $user = User::where('email', Str::lower(trim($validated['email'])))->first();
        if (! $user) {
            return response()->json(['message' => __('User not found')], 400);
        }
        if ($user->is_verified) {
            return response()->json(['data' => ['message' => __('Already verified')]]);
        }
        if ($user->verification_code !== $validated['code']) {
            return response()->json(['message' => __('Invalid code')], 400);
        }
        if (! $user->verification_expires || $user->verification_expires->isPast()) {
            return response()->json(['message' => __('Code expired')], 400);
        }

        $user->forceFill([
            'is_verified' => true,
            'email_verified' => true,
            'email_verified_at' => now(),
            'verification_code' => null,
            'verification_expires' => null,
        ])->save();

        return response()->json(['data' => $this->authenticatedUser($user)]);
    }

    public function verifyLogin(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'code' => ['required', 'string', 'size:6'],
        ]);
        $user = User::where('email', Str::lower(trim($validated['email'])))->first();
        if (! $user) {
            return response()->json(['message' => __('User not found')], 400);
        }
        if ($user->login_code !== $validated['code']) {
            return response()->json(['message' => __('Invalid code')], 400);
        }
        if (! $user->login_expires || $user->login_expires->isPast()) {
            return response()->json(['message' => __('Code expired')], 400);
        }

        $user->forceFill([
            'login_code' => null,
            'login_expires' => null,
            'last_login' => now(),
            'login_count' => DB::raw('login_count + 1'),
        ])->save();

        return response()->json(['data' => $this->authenticatedUser($user)]);
    }

    public function resendVerification(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate(['email' => ['required', 'email']]);
        $user = User::where('email', Str::lower(trim($validated['email'])))->first();
        if (! $user) {
            return response()->json(['message' => __('User not found')], 400);
        }
        if ($user->is_verified) {
            return response()->json(['data' => ['message' => __('Already verified')]]);
        }

        $code = $this->code();
        $user->forceFill([
            'verification_code' => $code,
            'verification_expires' => now()->addHour(),
        ])->save();
        $emailDeliveryFailed = false;
        try {
            $this->sendWelcomeVerification($user, $code);
        } catch (Throwable $e) {
            $emailDeliveryFailed = true;
            report($e);
        }

        return response()->json([
            'data' => [
                'message' => $emailDeliveryFailed
                    ? __('The verification email could not be sent. Please try again later.')
                    : __('Verification code resent'),
                'emailDeliveryFailed' => $emailDeliveryFailed,
            ],
        ], $emailDeliveryFailed ? 503 : 200);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate(['email' => ['required', 'email']]);
        $user = User::where('email', Str::lower(trim($validated['email'])))->first();
        if (! $user) {
            return response()->json(['message' => __('Email not found. Please check you entered the correct email address')], 400);
        }

        $token = bin2hex(random_bytes(20));
        $user->forceFill([
            'password_reset_token' => hash('sha256', $token),
            'password_reset_plain' => null,
            'password_reset_expires' => now()->addHour(),
        ])->save();
        try {
            Mail::raw(
                'Use this link to reset your YanguShop password: '.rtrim((string) config('app.frontend_url'), '/').'/reset-password?token='.$token.'&email='.urlencode($user->email),
                static fn ($message) => $message->to($user->email)->subject('Reset your YanguShop password')
            );
        } catch (Throwable $e) {
            report($e);

            return response()->json([
                'message' => __('The e-mail could not be sent. Please try again later.'),
            ], 503);
        }

        return response()->json([
            'data' => ['message' => __('Password reset instructions sent to email')],
            'message' => __('Password reset instructions sent to email'),
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', $this->minimumNonWhitespacePasswordLength(6)],
        ]);
        $user = User::where('email', Str::lower(trim($validated['email'])))->first();

        if (! $user || ! $user->password_reset_token
            || ! hash_equals($user->password_reset_token, hash('sha256', $validated['token']))) {
            return response()->json(['message' => __('Invalid token or email')], 400);
        }
        if (! $user->password_reset_expires || $user->password_reset_expires->isPast()) {
            return response()->json(['message' => __('Token expired')], 400);
        }

        $user->forceFill([
            'password' => $validated['password'],
            'password_reset_token' => null,
            'password_reset_plain' => null,
            'password_reset_expires' => null,
        ])->save();

        return response()->json([
            'data' => [
                'message' => __('Password reset successful'),
                ...$this->authenticatedUser($user),
            ],
            'message' => __('Password reset successful'),
        ]);
    }

    private function authenticatedUser(User $user): array
    {
        return [
            'token' => $user->createToken('web')->plainTextToken,
            'user' => self::publicUser($user),
        ];
    }

    /** The signed-in user's profile and saved preferences (language, currency, city). */
    public static function publicUser(User $user): array
    {
        return [
            'id' => $user->id,
            '_id' => $user->id,
            'email' => $user->email,
            'name' => $user->name,
            'role' => $user->role,
            'preferences' => self::preferencesOf($user),
        ];
    }

    public static function preferencesOf(User $user): array
    {
        $prefs = is_array($user->preferences) ? $user->preferences : [];

        return [
            'language' => $prefs['language'] ?? null,
            'currency' => $prefs['currency'] ?? null,
            'location' => $prefs['location'] ?? null,
        ];
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => self::publicUser($request->user())]);
    }

    public function updatePreferences(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'language' => ['nullable', 'in:fr,en,sw'],
            'currency' => ['nullable', 'in:'.implode(',', \App\Support\Money::supported())],
            'location' => ['nullable', 'string', 'max:60', 'exists:fn_locations,slug'],
        ]);
        $user = $request->user();
        $prefs = is_array($user->preferences) ? $user->preferences : [];
        foreach (['language', 'currency', 'location'] as $key) {
            if ($request->exists($key)) {
                $prefs[$key] = $validated[$key] ?? null;
            }
        }
        $user->forceFill(['preferences' => $prefs])->save();

        return response()->json(['user' => self::publicUser($user)]);
    }

    private function minimumNonWhitespacePasswordLength(int $minimum): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) use ($minimum): void {
            $length = preg_match_all('/\S/u', $value);
            if ($length === false || $length < $minimum) {
                $fail("The {$attribute} must contain at least {$minimum} non-space characters.");
            }
        };
    }

    private function code(): string
    {
        return (string) random_int(100000, 999999);
    }

    private function sendCode(User $user, string $code, string $subject): void
    {
        Mail::to($user->email)->send(new LoginCodeMail(
            code: $code,
            emailSubject: $subject,
            intro: __('mail_codes.code_intro'),
            expires: __('mail_codes.code_expires'),
            securityNotice: __('mail_codes.code_security'),
            unrequestedNotice: __('mail_codes.code_unrequested'),
            plainMessage: __('mail_codes.code_email', ['code' => $code]),
        ));
    }

    private function sendWelcomeVerification(User $user, string $code): void
    {
        Mail::to($user->email)->send(new WelcomeVerificationMail($user->name, $code));
    }
}