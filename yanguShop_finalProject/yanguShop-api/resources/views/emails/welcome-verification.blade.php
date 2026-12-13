@extends('emails.layout')

@section('title', 'Welcome to YanguShop')
@section('heading')
    Welcome to YanguShop, {{ $name }}!
@endsection

@section('content')
    <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Thanks for creating an account with us. We’re delighted to have you here and look forward to making shopping easy and enjoyable.</p>
    <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">To verify your email and help keep your account secure, use this code:</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border-collapse:separate;border-spacing:0;">
        <tr>
            <td align="center" style="padding:20px 12px;background:#f7f9fc;border:1px solid #dce5ef;border-radius:8px;">
                <span dir="ltr" style="color:#053262;font-size:32px;font-weight:bold;letter-spacing:8px;">{{ $code }}</span>
            </td>
        </tr>
    </table>
    <p style="margin:0 0 16px;color:#475467;font-size:14px;line-height:1.6;">This code expires in one hour. For your security, never share it with anyone.</p>
    <p style="margin:0 0 20px;font-size:16px;line-height:1.6;">Once verified, sign in to explore our products and find something you’ll love.</p>
    <p style="margin:0;font-size:16px;line-height:1.6;">Happy shopping,<br><strong style="color:#053262;">The YanguShop Team</strong></p>
    <p style="margin:20px 0 0;color:#667085;font-size:13px;line-height:1.6;">If you didn’t create a YanguShop account, you can safely ignore this email.</p>
@endsection
