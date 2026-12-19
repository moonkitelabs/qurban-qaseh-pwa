<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/** `ProgrammeInput` (frontend/src/api/types.ts). Packages = the offered packages only. */
class ProgrammeRequest extends FormRequest
{
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'title' => ['required', 'string', 'min:3', 'max:160'],
            'slug' => ['required', 'string', 'regex:/^[a-z0-9-]{3,60}$/', Rule::unique('programmes', 'slug')->ignore($id)],
            'country' => ['required', 'string', 'max:80'],
            'region' => ['present', 'nullable', 'string', 'max:160'],
            'description' => ['required', 'string', 'max:5000'],
            'cover_label' => ['present', 'nullable', 'string', 'max:160'],
            'implementer_id' => ['required', 'string', Rule::exists('implementers', 'id')],
            'slaughter_start' => ['required', 'date_format:Y-m-d'],
            'slaughter_end' => ['required', 'date_format:Y-m-d', 'after_or_equal:slaughter_start'],
            'opens_at' => ['required', 'date'],
            'closes_at' => ['required', 'date', 'after:opens_at'],
            'cattle_quota' => ['required', 'integer', 'min:0', 'max:100000'],
            'goat_quota' => ['required', 'integer', 'min:0', 'max:100000'],
            'tag_prefix' => ['required', 'string', 'regex:/^[A-Z0-9]{1,6}-?$/'],
            'local_cost_per_cow' => ['nullable', 'integer', 'min:0'],
            'local_currency' => ['nullable', 'string', 'max:10'],
            'packages' => ['required', 'array', 'min:1', 'max:3'],
            'packages.*.type' => ['required', 'distinct', Rule::in(['bahagian_lembu', 'seekor_lembu', 'kambing'])],
            'packages.*.price_sen' => ['required', 'integer', 'min:100', 'max:100000000'],
            'packages.*.quota' => ['required', 'integer', 'min:0', 'max:100000'],
            'seo_title' => ['present', 'nullable', 'string', 'max:160'],
            'seo_description' => ['present', 'nullable', 'string', 'max:300'],
            'cover_url' => ['nullable', 'string', 'max:500'],
            'highlights' => ['present', 'array', 'max:12'],
            'highlights.*.icon' => ['required', 'string', 'max:20'],
            'highlights.*.title' => ['required', 'string', 'max:120'],
            'highlights.*.text' => ['present', 'nullable', 'string', 'max:600'],
            'gallery' => ['present', 'array', 'max:24'],
            'gallery.*.id' => ['required', 'string', 'max:60'],
            'gallery.*.url' => ['nullable', 'string', 'max:500'],
            'gallery.*.caption' => ['present', 'nullable', 'string', 'max:200'],
            'gallery.*.link_url' => ['nullable', 'url', 'max:500'],
            'partner_note' => ['present', 'nullable', 'string', 'max:300'],
            'publish' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'slug.regex' => 'Format slug tidak sah',
            'slug.unique' => 'Slug telah digunakan',
            'packages.required' => 'Tawarkan sekurang-kurangnya satu pakej',
            'packages.min' => 'Tawarkan sekurang-kurangnya satu pakej',
            'tag_prefix.regex' => 'Awalan tag: huruf besar dan nombor sahaja, cth. TD27-',
            'closes_at.after' => 'Tarikh tutup mesti selepas tarikh buka',
            'slaughter_end.after_or_equal' => 'Tarikh tamat sembelihan mesti pada atau selepas tarikh mula',
        ];
    }
}
