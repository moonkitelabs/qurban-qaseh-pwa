/** Browser-side image shrinking before upload (keeps the demo store small; the real API stores originals). */

const readAsDataUrl = (file: Blob) => new Promise<string>((res, rej) => {
  const fr = new FileReader()
  fr.onload = () => res(String(fr.result))
  fr.onerror = () => rej(fr.error)
  fr.readAsDataURL(file)
})

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = () => rej(new Error('Fail imej tidak dapat dibaca.'))
    img.src = src
  })
}

/**
 * Returns a data URL. SVGs are kept as they are (rendered only through <img>, so scripts never run).
 * PNG/WebP keep transparency (logos); everything else becomes JPEG.
 */
export async function shrinkImage(file: File, maxDim: number): Promise<string> {
  const raw = await readAsDataUrl(file)
  if (file.type === 'image/svg+xml') return raw
  const img = await loadImage(raw)
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.round(img.naturalWidth * scale), h = Math.round(img.naturalHeight * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp'
  return keepAlpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.8)
}

export const fileToDataUrl = readAsDataUrl
