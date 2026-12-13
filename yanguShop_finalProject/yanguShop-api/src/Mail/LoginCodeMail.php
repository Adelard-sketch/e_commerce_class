<?php
/*
This mail class prepares the one-time code used during sign-in.
AI contribution: 34%; Personal effort: 66%.
I used AI to identify where the one-time code used during sign-in needs careful handling.
This work showed me why the one-time code used during sign-in needs careful checks.
*/

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Queue\SerializesModels;

class LoginCodeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $code,
        public string $emailSubject,
        public string $intro,
        public string $expires,
        public string $securityNotice,
        public string $unrequestedNotice,
        public string $plainMessage,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(
                (string) config('mail.from.address'),
                (string) config('mail.from.name'),
            ),
            replyTo: [
                new Address(
                    (string) config('mail.from.address'),
                    (string) config('mail.from.name'),
                ),
            ],
            subject: 'YanguShop login code: '.$this->code,
        );
    }

    /** Extra headers that keep auto-replies away and mark the message as normal priority. */
    public function headers(): Headers
    {
        return new Headers(
            text: [
                'X-Auto-Response-Suppress' => 'All',
                'X-Priority' => '3',
            ],
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.login-code',
            text: 'emails.login-code-text',
            with: [
                'code' => $this->code,
                'emailSubject' => $this->emailSubject,
                'intro' => $this->intro,
                'expires' => $this->expires,
                'securityNotice' => $this->securityNotice,
                'unrequestedNotice' => $this->unrequestedNotice,
                'plainMessage' => $this->plainMessage,
            ],
        );
    }
}