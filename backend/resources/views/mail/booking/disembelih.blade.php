@extends('mail.layout', ['title' => 'Telah disembelih'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $firstName }},</p>
<p style="margin:0 0 12px">Alhamdulillah, qurban anda telah disembelih pada <strong>{{ $date }}</strong> di {{ $place }}. Nama peserta dibacakan semasa lafaz.</p>
@include('mail.partials.button', ['url' => $statusUrl, 'label' => 'Tonton video'])
<p style="margin:0;font-size:14px">Laporan agihan dan sijil digital akan menyusul selepas daging diagihkan.</p>
@endsection
