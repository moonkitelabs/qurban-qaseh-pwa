@extends('mail.layout', ['title' => 'Akaun baharu'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $user->name }},</p>
<p style="margin:0 0 12px">Akaun {{ config('korban.brand.name') }} telah dibuka untuk anda ({{ $user->email }}). Tetapkan kata laluan untuk log masuk (pautan sah selama 60 minit):</p>
@include('mail.partials.button', ['url' => $setPasswordUrl, 'label' => 'Tetapkan kata laluan'])
<p style="margin:0;font-size:13px;color:#5B6B60">Jika pautan tamat tempoh, minta Platform Admin menghantar pautan baharu.</p>
@endsection
