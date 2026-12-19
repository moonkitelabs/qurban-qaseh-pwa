@extends('mail.layout', ['title' => 'Komisen dibayar'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $agent->contact_name }},</p>
<p style="margin:0 0 12px">Komisen rujukan {{ $agent->org_name }} telah dibayar ke akaun bank organisasi.</p>
@include('mail.partials.rows', ['rows' => $rows])
@include('mail.partials.button', ['url' => $statementUrl, 'label' => 'Lihat penyata'])
@endsection
