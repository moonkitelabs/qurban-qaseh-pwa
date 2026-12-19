@extends('mail.layout', ['title' => 'Keputusan permohonan'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $agent->contact_name }},</p>
<p style="margin:0 0 12px">Terima kasih atas permohonan <strong>{{ $agent->org_name }}</strong>. Buat masa ini permohonan tidak dapat diluluskan.</p>
@include('mail.partials.rows', ['rows' => [['Sebab', $agent->rejection_reason ?? '']]])
<p style="margin:0">Anda boleh memohon semula selepas membetulkan perkara di atas.</p>
@endsection
