@extends('mail.layout', ['title' => 'Kod pengesahan'])
@section('content')
<p style="margin:0 0 12px">Assalamualaikum,</p>
<p style="margin:0 0 12px">Kod pengesahan anda untuk {{ $purposeText }} ialah:</p>
<p style="margin:0 0 16px;font-size:28px;font-weight:bold;letter-spacing:6px;color:#085233">{{ $code }}</p>
<p style="margin:0 0 12px">Kod ini sah selama 10 minit. Jangan kongsi kod ini dengan sesiapa, termasuk ejen atau kakitangan kami.</p>
<p style="margin:0;color:#5B6B60;font-size:13px">Jika anda tidak meminta kod ini, abaikan e-mel ini.</p>
@endsection
