<?php
/*
This test checks account registration, email verification, and login.
AI contribution: 67%; Personal effort: 33%.
I asked AI to review how this file supports account registration, email verification, and login.
The key lesson was to verify account registration, email verification, and login instead of trusting assumptions.
*/

namespace Tests\Feature;

use App\Mail\WelcomeVerificationMail;
use App\Mail\LoginCodeMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use RuntimeException;
use Tests\TestCase;

class AuthApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_creates_a_customer_and_sends_a_verification_code(): void
    {
        Mail::fake();

        $this->postJson('/api/auth/register', [
            'name' => 'Store User',
            'email' => 'STORE@example.com',
            'password' => 'secret123',
            'role' => 'admin',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'store@example.com')
            ->assertJsonPath('data.isVerified', false);

        $user = User::where('email', 'store@example.com')->firstOrFail();
        $this->assertSame('customer', $user->role);
        $this->assertTrue(password_verify('secret123', $user->password));
        $this->assertNotNull($user->verification_code);

        Mail::assertSent(WelcomeVerificationMail::class, function (WelcomeVerificationMail $mail) use ($user): bool {
            $html = $mail->render();

            return $mail->hasTo($user->email)
                && str_contains($html, 'Welcome to YanguShop, Store User!')
                && str_contains($html, $user->verification_code);
        });
    }

    public function test_spaces_do_not_count_toward_the_minimum_password_length(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Store User',
            'email' => 'short-password@example.com',
            'password' => "abcde     ",
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('password');

        $this->assertDatabaseMissing('fn_users', ['email' => 'short-password@example.com']);
    }

    public function test_login_sends_a_branded_email_with_the_login_code(): void
    {
        Mail::fake();
        $user = User::factory()->create();

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertOk()
            ->assertJsonPath('data.needCode', true);

        Mail::assertSent(LoginCodeMail::class, function (LoginCodeMail $mail) use ($user): bool {
            $html = $mail->render();

            return $mail->hasTo($user->email)
                && str_contains($html, '#710056')
                && str_contains($html, '#ef8121')
                && str_contains($html, '#053262')
                && str_contains($html, $user->login_code);
        });
    }

    public function test_login_does_not_return_a_server_error_when_email_delivery_fails(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP unavailable'));
        $user = User::factory()->create();

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'password',
        ])->assertOk()
            ->assertJsonPath('data.needCode', true)
            ->assertJsonPath('data.emailDeliveryFailed', true);

        $this->assertNotNull($user->fresh()->login_code);
    }

    public function test_registration_does_not_return_a_server_error_when_welcome_email_delivery_fails(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP unavailable'));

        $this->postJson('/api/auth/register', [
            'name' => 'New Store User',
            'email' => 'new-store-user@example.com',
            'password' => 'secret123',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'new-store-user@example.com')
            ->assertJsonPath('data.emailDeliveryFailed', true);

        $this->assertDatabaseHas('fn_users', [
            'email' => 'new-store-user@example.com',
            'is_verified' => false,
        ]);
    }

    public function test_resend_verification_does_not_return_a_server_error_when_email_delivery_fails(): void
    {
        Mail::shouldReceive('to')->andThrow(new RuntimeException('SMTP unavailable'));
        $user = User::factory()->create(['is_verified' => false]);

        $this->postJson('/api/auth/resend', [
            'email' => $user->email,
        ])->assertStatus(503)
            ->assertJsonPath('data.emailDeliveryFailed', true);

        $this->assertNotNull($user->fresh()->verification_code);
    }

    public function test_email_and_login_code_verification_return_sanctum_tokens(): void
    {
        Mail::fake();
        $user = User::factory()->create([
            'is_verified' => false,
            'verification_code' => '123456',
            'verification_expires' => now()->addMinutes(10),
            'login_code' => '654321',
            'login_expires' => now()->addMinutes(10),
        ]);

        $this->postJson('/api/auth/verify', [
            'email' => $user->email,
            'code' => '123456',
        ])->assertOk()
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonStructure(['data' => ['token', 'user' => ['id', 'email', 'name', 'role']]]);

        $this->postJson('/api/auth/login/verify', [
            'email' => $user->email,
            'code' => '654321',
        ])->assertOk()
            ->assertJsonPath('data.user.email', $user->email);
    }
}



