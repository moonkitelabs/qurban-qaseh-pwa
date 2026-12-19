<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;border:1px solid #E6E0D2;border-radius:8px;font-size:14px">
@foreach($rows as [$k, $v])
<tr><td style="padding:8px 12px;color:#5B6B60;width:40%;border-bottom:1px solid #F1ECDF;vertical-align:top">{{ $k }}</td><td style="padding:8px 12px;font-weight:bold;border-bottom:1px solid #F1ECDF">{{ $v }}</td></tr>
@endforeach
</table>
