@extends('mail.layout', ['title' => 'Resit'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $firstName }},</p>
<p style="margin:0 0 12px">Terima kasih. Bayaran anda telah diterima. Simpan e-mel ini sebagai resit.</p>
@include('mail.partials.rows', ['rows' => $rows])
<p style="margin:0 0 12px">Ikuti perjalanan qurban anda (video, laporan dan sijil) di halaman status peribadi:</p>
@include('mail.partials.button', ['url' => $statusUrl, 'label' => 'Buka halaman status'])
<p style="margin:0;font-size:12px;color:#5B6B60;word-break:break-all">{{ $statusUrl }}</p>
@endsection
