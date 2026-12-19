@extends('mail.layout', ['title' => 'Pautan status'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $firstName }},</p>
<p style="margin:0 0 12px">Ini pautan peribadi untuk melihat status tempahan <strong>{{ $ref }}</strong> (video, laporan agihan dan sijil):</p>
@include('mail.partials.button', ['url' => $statusUrl, 'label' => 'Buka halaman status'])
<p style="margin:0 0 12px;font-size:12px;color:#5B6B60;word-break:break-all">{{ $statusUrl }}</p>
<p style="margin:0;font-size:13px;color:#5B6B60">Simpan pautan ini. Sesiapa yang mempunyai pautan ini boleh melihat status tempahan anda.</p>
@endsection
