@extends('mail.layout', ['title' => 'Permohonan diterima'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $agent->contact_name }},</p>
<p style="margin:0 0 12px">Terima kasih. Permohonan <strong>{{ $agent->org_name }}</strong> untuk menjadi ejen {{ config('korban.brand.name') }} telah diterima, bersama halaman ejen yang dicadangkan.</p>
<p style="margin:0 0 12px">Kami akan menyemak dokumen dan halaman anda dan memaklumkan keputusan melalui e-mel ini. Kod yang dicadangkan: <strong>{{ $agent->code }}</strong>.</p>
<p style="margin:0;font-size:13px;color:#5B6B60">Ingat: ejen tidak boleh menerima sebarang bayaran qurban daripada orang ramai. Semua bayaran dibuat terus kepada penganjur.</p>
@endsection
