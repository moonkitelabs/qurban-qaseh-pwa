<?php

namespace App\Services;

use DOMDocument;
use DOMElement;
use DOMXPath;

/**
 * Keeps an uploaded SVG logo to drawing elements only: no scripts, event handlers, external references,
 * foreignObject or entities. Returns '' when the file is not a usable SVG.
 */
final class SvgSanitiser
{
    private const ALLOWED = ['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan', 'defs',
        'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'title', 'desc', 'use', 'symbol', 'style'];

    public static function clean(string $svg): string
    {
        if ($svg === '' || strlen($svg) > 2 * 1024 * 1024 || preg_match('/<!DOCTYPE|<!ENTITY/i', $svg)) {
            return '';
        }
        $doc = new DOMDocument;
        $prev = libxml_use_internal_errors(true);
        $ok = $doc->loadXML($svg, LIBXML_NONET | LIBXML_NOBLANKS);
        libxml_clear_errors();
        libxml_use_internal_errors($prev);
        if (! $ok || ! $doc->documentElement || strtolower($doc->documentElement->localName) !== 'svg') {
            return '';
        }
        $xp = new DOMXPath($doc);
        /** @var list<DOMElement> $all */
        $all = iterator_to_array($xp->query('//*') ?: []);
        foreach ($all as $el) {
            if (! in_array(strtolower($el->localName), self::ALLOWED, true)) {
                $el->parentNode?->removeChild($el);

                continue;
            }
            foreach (iterator_to_array($el->attributes ?? []) as $attr) {
                $name = strtolower($attr->nodeName);
                $value = strtolower(trim((string) $attr->nodeValue));
                $badRef = in_array($name, ['href', 'xlink:href'], true) && ! str_starts_with($value, '#');
                if (str_starts_with($name, 'on') || $badRef || str_contains($value, 'javascript:') || preg_match('/url\(\s*[\'"]?\s*(?!#)/', $value)) {
                    $el->removeAttributeNode($attr);
                }
            }
            if (strtolower($el->localName) === 'style') {
                $el->textContent = (string) preg_replace('/@import[^;]*;?|url\([^)]*\)|expression\([^)]*\)/i', '', $el->textContent);
            }
        }
        foreach (iterator_to_array($xp->query('//processing-instruction()') ?: []) as $pi) {
            $pi->parentNode?->removeChild($pi);
        }

        return (string) $doc->saveXML($doc->documentElement);
    }
}
