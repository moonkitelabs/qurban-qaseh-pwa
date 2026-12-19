@extends('mail.layout', ['title' => 'Halaman ejen'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $agent->contact_name }},</p>
@if($action === 'lulus')
<p style="margin:0 0 12px">Perubahan halaman ejen anda telah diluluskan dan kini dipaparkan kepada orang ramai.</p>
@elseif($action === 'tolak')
<p style="margin:0 0 12px">Perubahan halaman ejen anda tidak diluluskan. Versi yang sedia ada kekal dipaparkan. Sila kemas kini draf dan hantar semula.</p>
@else
<p style="margin:0 0 12px">Halaman ejen anda telah diturunkan dan pautan anda tidak lagi aktif buat sementara waktu.</p>
@endif
@if($note)
@include('mail.partials.rows', ['rows' => [['Nota penyemak', $note]]])
@endif
@include('mail.partials.button', ['url' => rtrim(config('korban.brand.site_url'), '/').'/agen/halaman', 'label' => 'Buka halaman ejen'])
@endsection
