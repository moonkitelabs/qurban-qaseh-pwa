@extends('mail.layout', ['title' => 'Agihan dikemas kini'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $firstName }},</p>
<p style="margin:0 0 12px">Penganjur telah mengemas kini agihan bahagian qurban anda, contohnya supaya nama dalam satu tempahan berada pada lembu yang sama. Qurban anda tidak berubah: program, harga dan tarikh sembelihan kekal.</p>
@include('mail.partials.rows', ['rows' => $rows])
<p style="margin:0 0 12px">Sijil digital dan halaman status anda telah dikemas kini dengan tag baharu.</p>
@include('mail.partials.button', ['url' => $statusUrl, 'label' => 'Lihat status'])
<p style="margin:0;font-size:13px;color:#5B6B60">Tiada tindakan diperlukan. Tiada bayaran tambahan dikenakan.</p>
@endsection
