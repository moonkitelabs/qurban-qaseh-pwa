<!DOCTYPE html>
<html lang="ms">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Tetapkan kata laluan · {{ config('korban.brand.name') }}</title>
<style>body{margin:0;background:#FBF8F1;font-family:system-ui,Arial,sans-serif;color:#1C2B22}main{max-width:420px;margin:48px auto;background:#fff;border:1px solid #E6E0D2;border-radius:12px;padding:28px}h1{font-size:20px;margin:0 0 16px;color:#085233}label{display:block;font-size:14px;font-weight:600;margin:14px 0 6px}input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #C9C2B2;border-radius:8px;font-size:16px}button{margin-top:20px;width:100%;padding:12px;border:0;border-radius:999px;background:#085233;color:#fff;font-weight:700;font-size:16px;cursor:pointer}.err{color:#A3261B;font-size:14px;margin-top:6px}.ok{color:#085233}a{color:#085233}</style>
</head>
<body><main>
<h1>Tetapkan kata laluan</h1>
@if($done)
<p class="ok">Kata laluan telah ditetapkan. Anda boleh log masuk sekarang.</p>
<p><a href="{{ $loginUrl }}">Pergi ke log masuk</a></p>
@else
<p style="font-size:14px;color:#5B6B60">Akaun: <strong>{{ $email }}</strong></p>
@if($error)<p class="err">{{ $error }}</p>@endif
<form method="post" action="{{ url('/kata-laluan') }}">
<input type="hidden" name="token" value="{{ $token }}"><input type="hidden" name="email" value="{{ $email }}">
<label for="password">Kata laluan baharu (sekurang-kurangnya 10 aksara)</label>
<input id="password" name="password" type="password" minlength="10" required autocomplete="new-password">
<label for="password_confirmation">Ulang kata laluan</label>
<input id="password_confirmation" name="password_confirmation" type="password" minlength="10" required autocomplete="new-password">
<button type="submit">Simpan kata laluan</button>
</form>
@endif
</main></body></html>
