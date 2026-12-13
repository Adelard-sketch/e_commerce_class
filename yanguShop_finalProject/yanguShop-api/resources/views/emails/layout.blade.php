<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title', 'YanguShop')</title>
</head>
<body style="margin:0;padding:24px 12px;background:#f3f6fb;color:#243248;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;border-collapse:separate;border-spacing:0;background:#ffffff;border:1px solid #e3e9f1;border-radius:12px;overflow:hidden;">
                    <tr>
                        <td style="padding:0;">
                            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                                <tr>
                                    <td width="33.333%" height="5" style="height:5px;background:#710056;font-size:0;line-height:5px;">&nbsp;</td>
                                    <td width="33.333%" height="5" style="height:5px;background:#ef8121;font-size:0;line-height:5px;">&nbsp;</td>
                                    <td width="33.333%" height="5" style="height:5px;background:#ffffff;font-size:0;line-height:5px;">&nbsp;</td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:24px 32px;background:#053262;color:#ffffff;">
                            <p style="margin:0;font-size:24px;font-weight:bold;letter-spacing:0.2px;">
                                Yangu<span style="color:#ef8121;">Shop</span>
                            </p>
                            <p style="margin:5px 0 0;color:#e3eaf3;font-size:13px;line-height:1.5;">Duka nyumbani kwako</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:32px;">
                            <h1 style="margin:0 0 18px;color:#710056;font-size:25px;line-height:1.3;">@yield('heading')</h1>
                            @yield('content')
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:16px 32px;background:#f3f6fb;border-top:1px solid #e3e9f1;color:#667085;font-size:12px;line-height:1.5;">
                            <p style="margin:0;">YanguShop · {{ date('Y') }}</p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
