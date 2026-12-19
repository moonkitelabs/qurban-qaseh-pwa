@extends('mail.layout', ['title' => 'Akaun digantung'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $agent->contact_name }},</p>
<p style="margin:0 0 12px">Akaun ejen <strong>{{ $agent->code }}</strong> ({{ $agent->org_name }}) telah digantung. Pautan dan halaman ejen anda tidak lagi aktif. Anda masih boleh log masuk untuk melihat sejarah dan komisen.</p>
@include('mail.partials.rows', ['rows' => [['Sebab', $reason ?: 'Tidak dinyatakan']]])
<p style="margin:0">Hubungi kami jika anda mempunyai pertanyaan.</p>
@endsection
