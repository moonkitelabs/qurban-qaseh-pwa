@extends('mail.layout', ['title' => 'Agihan bahagian'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $firstName }},</p>
<p style="margin:0 0 12px">Bahagian qurban anda telah ditetapkan kepada haiwan berikut:</p>
@include('mail.partials.rows', ['rows' => $rows])
<p style="margin:0 0 12px">Kami akan menghantar e-mel sebaik sahaja video sembelihan tersedia.</p>
@include('mail.partials.button', ['url' => $statusUrl, 'label' => 'Lihat status'])
@endsection
