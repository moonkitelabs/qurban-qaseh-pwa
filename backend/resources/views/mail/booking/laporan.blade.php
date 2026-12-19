@extends('mail.layout', ['title' => 'Laporan agihan'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $firstName }},</p>
<p style="margin:0 0 12px">Daging qurban anda telah diagihkan. Terima kasih kerana bersama kami.</p>
@include('mail.partials.rows', ['rows' => $rows])
<p style="margin:0 0 8px">Sijil qurban digital tersedia untuk setiap nama peserta:</p>
<ul style="margin:0 0 12px;padding-left:20px;font-size:14px">
@foreach($names as $n)<li>{{ $n }}</li>@endforeach
</ul>
@include('mail.partials.button', ['url' => $statusUrl, 'label' => 'Muat turun sijil'])
<p style="margin:0;font-size:14px">Kongsikan video dan sijil bersama keluarga melalui butang WhatsApp di halaman status.</p>
@endsection
