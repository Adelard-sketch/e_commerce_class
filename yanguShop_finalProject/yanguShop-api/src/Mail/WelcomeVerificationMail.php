<?php
/*
This mail class prepares the account verification message.
AI contribution: 39%; Personal effort: 61%.
AI helped me make the purpose of the account verification message clearer.
I learned to keep the account verification message easy to test and maintain.
*/

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Queue\SerializesModels;

class WelcomeVerificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $name,
        public string $code,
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
            subject: 'YanguShop verification code: '.$this->code,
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
            view: 'emails.welcome-verification',
            text: 'emails.welcome-verification-text',
            with: [
                'name' => $this->name,
                'code' => $this->code,
            ],
        );
    }
}