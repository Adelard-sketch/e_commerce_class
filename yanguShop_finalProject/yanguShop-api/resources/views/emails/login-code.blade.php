@extends('emails.layout')

@section('title', $emailSubject)
@section('heading', $emailSubject)

@section('content')
    <p style="margin:0 0 20px;font-size:16px;line-height:1.6;">{{ $intro }}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;border-collapse:separate;border-spacing:0;">
        <tr>
            <td align="center" style="padding:20px 12px;background:#f7f9fc;border:1px solid #dce5ef;border-radius:8px;">
                <span dir="ltr" style="color:#053262;font-size:32px;font-weight:bold;letter-spacing:8px;">{{ $code }}</span>
            </td>
        </tr>
    </table>
    <p style="margin:0 0 12px;color:#475467;font-size:14px;line-height:1.6;">{{ $expires }}</p>
    <p style="margin:0 0 12px;color:#475467;font-size:14px;line-height:1.6;">{{ $securityNotice }}</p>
    <p style="margin:0;color:#667085;font-size:14px;line-height:1.6;">{{ $unrequestedNotice }}</p>
@endsection
