@extends('mail.layout', ['title' => 'Set semula kata laluan'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum {{ $user->name }},</p>
<p style="margin:0 0 12px">Platform Admin telah meminta kata laluan akaun anda ditetapkan semula. Gunakan pautan ini (sah selama 60 minit):</p>
@include('mail.partials.button', ['url' => $setPasswordUrl, 'label' => 'Tetapkan kata laluan baharu'])
<p style="margin:0;font-size:13px;color:#5B6B60">Jika anda tidak menjangka e-mel ini, hubungi Platform Admin.</p>
@endsection
