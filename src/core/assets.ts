const images = ['scene', 'can', 'rescan', 'joint', 'lock'] as const
export type Picture = (typeof images)[number]
export type Binary =
  | Picture
  | 'model'
  | 'wasm'
  | 'ortModule'
  | 'vision'
  | 'processor'
  | 'audioWorker'
  | 'audio'
  | 'licenses'
const urls = new Map<Binary, Promise<string>>()

export async function readBytes(key: Binary): Promise<ArrayBuffer> {
  if (document.readyState === 'loading') {
    await new Promise((resolve) =>
      document.addEventListener('DOMContentLoaded', resolve, { once: true }),
    )
  }
  const tag = document.getElementById('ieum-' + key)
  if (!tag?.textContent) throw new Error('리소스를 읽을 수 없어요. ' + key)
  const text = tag.textContent.trim()
  const native = (Uint8Array as unknown as { fromBase64?: (s: string) => Uint8Array<ArrayBuffer> })
    .fromBase64
  let bytes: Uint8Array<ArrayBuffer>
  if (native) bytes = native(text)
  else {
    const raw = atob(text)
    bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  }
  if (tag.dataset.format !== 'gzip') return bytes.buffer
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

export function assetUrl(key: Exclude<Binary, 'licenses' | 'model' | 'wasm'>) {
  const existing = urls.get(key)
  if (existing) return existing
  const type =
    key === 'audio'
      ? 'audio/wav'
      : images.some((name) => key === name)
        ? 'image/webp'
        : 'text/javascript'
  const loading = readBytes(key)
    .then((bytes) => {
      if (key === 'processor')
        return 'data:text/javascript;base64,' + btoa(String.fromCharCode(...new Uint8Array(bytes)))
      return URL.createObjectURL(new Blob([bytes], { type }))
    })
    .catch((err) => {
      urls.delete(key)
      throw err
    })
  urls.set(key, loading)
  return loading
}
