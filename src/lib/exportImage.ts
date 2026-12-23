import { CATEGORY_ORDER, CATEGORY_MAP } from '../data/catalog'
import type { ComputedBuild } from './build'

interface ExportOptions {
  name: string
  code: string
  computed: ComputedBuild
  snapshot: string
}

const W = 1600
const H = 1260
const INK = '#18191c'
const MUTED = '#817c75'
const AQUA = '#3f62f0'
const PAPER = '#f4f1eb'
const FONT_SANS = '"Space Grotesk Variable", "PingFang SC", "Microsoft YaHei", "Helvetica Neue", sans-serif'
const FONT_MONO = '"JetBrains Mono Variable", "SFMono-Regular", Menlo, monospace'

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function setFont(ctx: CanvasRenderingContext2D, size: number, weight: number, family = FONT_SANS, tracking = 0) {
  ctx.font = `${weight} ${size}px ${family}`
  const extended = ctx as CanvasRenderingContext2D & { letterSpacing?: string }
  if ('letterSpacing' in ctx) extended.letterSpacing = `${tracking}px`
}

function brandMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save()
  ctx.translate(x, y)
  const s = size / 44
  ctx.scale(s, s)
  roundRect(ctx, 0, 0, 44, 44, 13)
  ctx.fillStyle = INK
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(22, 8.2)
  ctx.bezierCurveTo(28, 16.1, 34, 21.5, 34, 28.2)
  ctx.arc(22, 28.2, 12, 0, Math.PI, false)
  ctx.closePath()
  ctx.fillStyle = '#5c79ff'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(22, 28, 5, 0.2, 2.7)
  ctx.strokeStyle = INK
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(30.5, 19, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = '#f1bd57'
  ctx.fill()
  ctx.restore()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('无法载入 3D 渲染快照'))
    image.src = src
  })
}

/** Draw a transparent 3D snapshot into a target rectangle with contain behaviour. */
function drawContained(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.min(w / image.width, h / image.height)
  const dw = image.width * scale
  const dh = image.height * scale
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
}

export async function exportBuildImage({ name, code, computed, snapshot }: ExportOptions): Promise<void> {
  await document.fonts.ready.catch(() => undefined)
  const snapshotImage = await loadImage(snapshot)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持导出图片')

  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, W, H)
  for (let x = 0; x <= W; x += 44) {
    ctx.strokeStyle = x % 220 === 0 ? 'rgba(23,24,28,.05)' : 'rgba(23,24,28,.024)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, H)
    ctx.stroke()
  }
  for (let y = 0; y <= H; y += 44) {
    ctx.strokeStyle = y % 220 === 0 ? 'rgba(23,24,28,.05)' : 'rgba(23,24,28,.024)'
    ctx.beginPath()
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(W, y + 0.5)
    ctx.stroke()
  }

  // Header
  brandMark(ctx, 60, 44, 44)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  ctx.fillStyle = INK
  setFont(ctx, 29, 700, FONT_SANS, 0.6)
  ctx.fillText('TIDEKIT', 119, 69)
  setFont(ctx, 11, 600, FONT_MONO, 2)
  ctx.fillStyle = MUTED
  ctx.fillText('潮汐工坊 / 3D BLASTER LAB', 120, 89)

  ctx.textAlign = 'right'
  setFont(ctx, 12, 600, FONT_MONO, 1.7)
  ctx.fillStyle = INK
  ctx.fillText('CONFIGURATION SHEET', W - 60, 65)
  ctx.fillStyle = MUTED
  ctx.fillText('3D 配置单 · 外观搭配演示', W - 60, 86)
  ctx.strokeStyle = 'rgba(23,24,28,.16)'
  ctx.beginPath()
  ctx.moveTo(60, 110)
  ctx.lineTo(W - 60, 110)
  ctx.stroke()

  // Title
  ctx.textAlign = 'left'
  ctx.fillStyle = MUTED
  setFont(ctx, 12, 600, FONT_MONO, 1.9)
  ctx.fillText('3D BUILD / 我的搭配', 62, 144)

  const displayName = (name || '未命名方案').slice(0, 26)
  let titleSize = 60
  setFont(ctx, titleSize, 700, FONT_SANS, 0.2)
  while (ctx.measureText(displayName).width > 1010 && titleSize > 38) {
    titleSize -= 2
    setFont(ctx, titleSize, 700, FONT_SANS, 0.2)
  }
  ctx.fillStyle = INK
  ctx.fillText(displayName, 58, 205)

  // Code pill
  const codeText = code || 'TK-00000000000-00'
  setFont(ctx, 17, 600, FONT_MONO, 0.8)
  const codeWidth = Math.max(292, ctx.measureText(codeText).width + 76)
  const codeX = W - 60 - codeWidth
  roundRect(ctx, codeX, 149, codeWidth, 56, 28)
  ctx.fillStyle = INK
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#eef0ff'
  ctx.fillText(codeText, codeX + codeWidth / 2, 184)
  ctx.beginPath()
  ctx.arc(codeX + 25, 177, 4, 0, Math.PI * 2)
  ctx.fillStyle = AQUA
  ctx.fill()

  // Main WebGL snapshot card
  roundRect(ctx, 52, 234, W - 104, 548, 28)
  ctx.fillStyle = '#fffdf8'
  ctx.fill()
  ctx.strokeStyle = 'rgba(23,24,28,.15)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // water rings behind the render
  ctx.save()
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath()
    ctx.ellipse(800, 500, 510 - i * 92, 150 - i * 28, -0.03, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(63,98,240,${0.2 - i * 0.035})`
    ctx.stroke()
  }
  ctx.restore()

  ctx.textAlign = 'left'
  ctx.fillStyle = MUTED
  setFont(ctx, 11, 600, FONT_MONO, 1.8)
  ctx.fillText('LIVE WEBGL RENDER', 84, 272)
  ctx.fillStyle = INK
  setFont(ctx, 17, 650, FONT_MONO, 0.7)
  ctx.fillText(codeText, 84, 298)

  ctx.textAlign = 'right'
  ctx.fillStyle = MUTED
  setFont(ctx, 11, 600, FONT_MONO, 1.7)
  ctx.fillText('INTERACTIVE 3D / SNAPSHOT', W - 84, 272)
  ctx.fillStyle = INK
  setFont(ctx, 16, 600, FONT_SANS, 0.1)
  ctx.fillText(`${computed.finish.en} · ${computed.parts.length + 1} 项搭配`, W - 84, 297)

  drawContained(ctx, snapshotImage, 108, 286, W - 216, 464)

  ctx.textAlign = 'left'
  setFont(ctx, 11, 600, FONT_MONO, 1.9)
  ctx.fillStyle = MUTED
  ctx.fillText('TIDEKIT · TX–01 MODULAR PLATFORM', 84, 760)
  ctx.textAlign = 'right'
  ctx.fillText('潮汐工坊 / 3D CONFIGURATOR', W - 84, 760)

  // Specs
  const specs = [
    { label: '整套参考价', value: `¥${Math.round(computed.price).toLocaleString('zh-CN')}`, en: 'REFERENCE PRICE' },
    { label: '全长', value: `${computed.length} mm`, en: 'OVERALL LENGTH' },
    { label: '整枪重量', value: `${(computed.weight / 1000).toFixed(2)} kg`, en: 'EST. WEIGHT' },
    { label: '弹匣容量', value: `${computed.capacity} 发`, en: 'MAGAZINE CAPACITY' },
  ]
  const specY = 822
  const colW = (W - 120) / 4
  specs.forEach((spec, index) => {
    const x = 62 + index * colW
    ctx.textAlign = 'left'
    ctx.fillStyle = MUTED
    setFont(ctx, 12, 600, FONT_MONO, 1.5)
    ctx.fillText(spec.en, x, specY)
    setFont(ctx, 14, 550, FONT_SANS, 0.3)
    ctx.fillStyle = MUTED
    ctx.fillText(spec.label, x, specY + 25)
    ctx.fillStyle = INK
    setFont(ctx, 37, 650, FONT_SANS, 0)
    ctx.fillText(spec.value, x - 1, specY + 69)
    if (index > 0) {
      ctx.strokeStyle = 'rgba(23,24,28,.13)'
      ctx.beginPath()
      ctx.moveTo(x - 30, specY - 6)
      ctx.lineTo(x - 30, specY + 74)
      ctx.stroke()
    }
  })

  ctx.strokeStyle = 'rgba(23,24,28,.18)'
  ctx.beginPath()
  ctx.moveTo(60, 916)
  ctx.lineTo(W - 60, 916)
  ctx.stroke()

  // Parts list
  ctx.textAlign = 'left'
  ctx.fillStyle = MUTED
  setFont(ctx, 12, 600, FONT_MONO, 1.8)
  ctx.fillText('装配清单 / PARTS LIST', 62, 947)

  const leftCol = 62
  const rightCol = 830
  const rowStart = 970
  const rowH = 37
  const colWidth = 694
  CATEGORY_ORDER.forEach((category, index) => {
    const col = index < 6 ? 0 : 1
    const row = index < 6 ? index : index - 6
    const x = col === 0 ? leftCol : rightCol
    const y = rowStart + row * rowH
    const cat = CATEGORY_MAP[category]
    const option = computed.parts.find((part) => part.category === category)
    const name = category === 'finish' ? `${computed.finish.name} 配色` : option?.name ?? cat.label
    const price = category === 'finish'
      ? computed.finish.price > 0 ? `+¥${computed.finish.price}` : '标配'
      : (option?.price ?? 0) === 0 ? '随附' : `¥${option?.price ?? 0}`

    ctx.strokeStyle = 'rgba(23,24,28,.1)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y + 28.5)
    ctx.lineTo(x + colWidth, y + 28.5)
    ctx.stroke()

    ctx.textAlign = 'left'
    setFont(ctx, 12, 600, FONT_MONO, 0.8)
    ctx.fillStyle = 'rgba(23,24,28,.42)'
    ctx.fillText(cat.index, x, y + 19)
    setFont(ctx, 15, 600, FONT_SANS, 0.3)
    ctx.fillStyle = MUTED
    ctx.fillText(cat.label, x + 32, y + 19)
    setFont(ctx, 18, 600, FONT_SANS, 0.1)
    ctx.fillStyle = INK
    ctx.fillText(name, x + 92, y + 19)

    ctx.textAlign = 'right'
    setFont(ctx, 15, 600, FONT_MONO, 0.2)
    ctx.fillStyle = price === '随附' || price === '标配' ? MUTED : INK
    ctx.fillText(price, x + colWidth, y + 19)
  })

  // Footer
  ctx.strokeStyle = 'rgba(23,24,28,.16)'
  ctx.beginPath()
  ctx.moveTo(60, 1201)
  ctx.lineTo(W - 60, 1201)
  ctx.stroke()
  ctx.textAlign = 'left'
  ctx.fillStyle = MUTED
  setFont(ctx, 12, 500, FONT_SANS, 0.2)
  ctx.fillText('原创虚构配件 · 仅作外观搭配演示，不含实物交易，不涉及动力改装', 62, 1229)
  ctx.textAlign = 'right'
  setFont(ctx, 11, 600, FONT_MONO, 1.1)
  ctx.fillText('RENDERED IN WEBGL · TIDEKIT / 2026', W - 62, 1229)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('图片生成失败')
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  const safeName = displayName.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, '-')
  anchor.href = url
  anchor.download = `tidekit-3d-${safeName}-${code || 'build'}.png`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}
