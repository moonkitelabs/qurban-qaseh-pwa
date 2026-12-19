@php($org = app(\App\Services\SettingsStore::class)->group('organiser'))
@php($contact = app(\App\Services\SettingsStore::class)->group('contact'))
<!DOCTYPE html>
<html lang="ms">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{{ $title ?? config('korban.brand.name') }}</title></head>
<body style="margin:0;background:#FBF8F1;font-family:Arial,Helvetica,sans-serif;color:#1C2B22">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBF8F1;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E6E0D2;border-radius:12px">
<tr><td style="background:#085233;color:#ffffff;padding:18px 24px;border-radius:12px 12px 0 0;font-size:18px;font-weight:bold">{{ config('korban.brand.name') }}</td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.55">
@yield('content')
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #E6E0D2;font-size:12px;color:#5B6B60;line-height:1.5">
<p style="margin:0 0 8px"><strong>Amaran penipuan:</strong> {{ $contact['anti_scam_text'] ?? '' }}</p>
<p style="margin:0">{{ $org['name'] ?? '' }} @if(!empty($org['registration_no']))({{ $org['registration_no'] }})@endif<br>{{ $org['address'] ?? '' }}<br>{{ $org['phone'] ?? '' }} · {{ $org['email'] ?? '' }}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
