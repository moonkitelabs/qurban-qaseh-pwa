@extends('mail.layout', ['title' => 'Permohonan diluluskan'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $agent->contact_name }},</p>
<p style="margin:0 0 12px">Alhamdulillah, <strong>{{ $agent->org_name }}</strong> telah diluluskan sebagai ejen. Kod ejen anda ialah <strong>{{ $agent->code }}</strong> dan halaman ejen anda kini aktif:</p>
@include('mail.partials.rows', ['rows' => [['Halaman ejen', rtrim(config('korban.brand.site_url'), '/').'/e/'.$agent->code], ['Kod ejen', $agent->code]]])
@if($setPasswordUrl)
<p style="margin:0 0 12px">Tetapkan kata laluan untuk log masuk ke portal ejen (pautan sah selama 60 minit):</p>
@include('mail.partials.button', ['url' => $setPasswordUrl, 'label' => 'Tetapkan kata laluan'])
@else
@include('mail.partials.button', ['url' => $loginUrl, 'label' => 'Log masuk portal ejen'])
@endif
<p style="margin:0;font-size:13px;color:#5B6B60">Ejen tidak boleh menerima sebarang bayaran qurban. Kongsikan pautan anda; pelanggan menempah dan membayar terus kepada penganjur.</p>
@endsection
