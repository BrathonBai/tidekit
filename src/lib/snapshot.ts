/** Helpers for turning the live WebGL viewport into shareable / savable images. */

export function captureStagePng(): string | null {
  const canvas = document.querySelector('.blaster-canvas-wrap canvas') as HTMLCanvasElement | null
  if (!canvas) return null
  try {
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('image load failed'))
    image.src = src
  })
}

/** A compact JPEG poster stored alongside saved builds; keeps localStorage small. */
export async function makePosterFromPng(png: string | null | undefined): Promise<string | undefined> {
  if (!png) return undefined
  try {
    const image = await loadImage(png)
    const canvas = document.createElement('canvas')
    canvas.width = 420
    canvas.height = 236
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    const gradient = ctx.createRadialGradient(210, 108, 16, 210, 118, 250)
    gradient.addColorStop(0, '#f3f4ef')
    gradient.addColorStop(1, '#e2e5df')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    const scale = Math.min(canvas.width / image.width, canvas.height / image.height)
    const w = image.width * scale
    const h = image.height * scale
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
    return canvas.toDataURL('image/jpeg', 0.76)
  } catch {
    return undefined
  }
}

export async function capturePosterFromStage(): Promise<string | undefined> {
  const png = captureStagePng()
  return makePosterFromPng(png)
}

/** Trim transparent margins around the live 3D render so exported sheets use their space well. */
export async function cropTransparentPng(png: string, padding = 18): Promise<string> {
  try {
    const image = await loadImage(png)
    const source = document.createElement('canvas')
    source.width = image.width
    source.height = image.height
    const sctx = source.getContext('2d', { willReadFrequently: true })
    if (!sctx) return png
    sctx.drawImage(image, 0, 0)
    const pixels = sctx.getImageData(0, 0, source.width, source.height).data
    let minX = source.width
    let minY = source.height
    let maxX = -1
    let maxY = -1
    for (let y = 0; y < source.height; y += 2) {
      for (let x = 0; x < source.width; x += 2) {
        // Ignore the faint contact-shadow pixels so the solid model can be
        // framed larger inside preview cards and export sheets.
        if (pixels[(y * source.width + x) * 4 + 3] > 72) {
          if (x < minX) minX = x
          if (x > maxX) maxX = x
          if (y < minY) minY = y
          if (y > maxY) maxY = y
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return png
    const sx = Math.max(0, minX - padding)
    const sy = Math.max(0, minY - padding)
    const ex = Math.min(source.width, maxX + padding)
    const ey = Math.min(source.height, maxY + padding)
    const sw = ex - sx
    const sh = ey - sy
    const scale = Math.min(1, 1600 / sw, 1000 / sh)
    const out = document.createElement('canvas')
    out.width = Math.round(sw * scale)
    out.height = Math.round(sh * scale)
    const octx = out.getContext('2d')
    if (!octx) return png
    octx.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height)
    return out.toDataURL('image/png')
  } catch {
    return png
  }
}
