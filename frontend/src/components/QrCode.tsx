import { useMemo } from 'react'

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}

/** A deterministic QR-like SVG pattern (mock; not a scannable code). */
export function QrCode({ value, size = 160, className, label }: { value: string; size?: number; className?: string; label?: string }) {
  const n = 29
  const cells = useMemo(() => {
    let h = hash(value)
    const next = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296 }
    const out: [number, number][] = []
    const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && next() > 0.52) out.push([x, y])
    return out
  }, [value])
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} fill="#1C2B22" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="#1C2B22" />
    </g>
  )
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} className={className} role="img" aria-label={label ?? `Kod QR untuk ${value}`} shapeRendering="crispEdges">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill="#1C2B22" />)}
      {finder(0, 0)}{finder(n - 7, 0)}{finder(0, n - 7)}
      <rect x={n / 2 - 2.5} y={n / 2 - 2.5} width={5} height={5} rx={1} style={{ fill: 'var(--color-forest)' }} />
      <path d={`M${n / 2} ${n / 2 + 1.4}s-1.6-1-1.6-2.1c0-.6.4-1.1 1-1.1.3 0 .5.1.6.3.1-.2.3-.3.6-.3.6 0 1 .5 1 1.1 0 1.1-1.6 2.1-1.6 2.1z`} style={{ fill: 'var(--color-gold)' }} />
    </svg>
  )
}

/** Mock "download PNG": renders the SVG to a canvas and downloads it. */
export function downloadQrPng(svgEl: SVGSVGElement | null, filename: string) {
  if (!svgEl) return
  const xml = new XMLSerializer().serializeToString(svgEl)
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 600
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 600, 600)
    ctx.drawImage(img, 0, 0, 600, 600)
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = filename
    a.click()
  }
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
}
