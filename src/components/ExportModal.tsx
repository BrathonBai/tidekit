import { useEffect, useRef, useState } from 'react'
import { Bookmark, BookmarkCheck, Check, Copy, Download, FileImage, Link2, LoaderCircle, X } from 'lucide-react'
import { copyText } from '../lib/clipboard'
import { exportBuildImage } from '../lib/exportImage'
import { captureStagePng, cropTransparentPng } from '../lib/snapshot'
import { formatPrice, type BuildState, type ComputedBuild } from '../lib/build'
import { ModalShell } from './ModalShell'

interface ExportModalProps {
  build: BuildState
  computed: ComputedBuild
  code: string
  shareUrl: string
  isSaved: boolean
  onClose: () => void
  onSave: () => void
  onToast: (message: string, tone?: 'info' | 'success' | 'warning') => void
}

export function ExportModal({ build, computed, code, shareUrl, isSaved, onClose, onSave, onToast }: ExportModalProps) {
  const fallback = `/thumbs/finishes/${build.selection.finish}.png`
  const [snapshot, setSnapshot] = useState<string>(fallback)
  const [downloading, setDownloading] = useState(false)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    let tries = 0
    let timer: number | null = null
    const attempt = () => {
      if (cancelled) return
      const png = captureStagePng()
      if (png) {
        cropTransparentPng(png).then((cropped) => {
          if (!cancelled) setSnapshot(cropped)
        })
        return
      }
      tries += 1
      if (tries < 28) timer = window.setTimeout(attempt, 70)
    }
    timer = window.setTimeout(attempt, 35)
    return () => {
      cancelled = true
      if (timer) window.clearTimeout(timer)
    }
  }, [build.selection, build.name])

  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
  }, [])

  const mark = (kind: 'code' | 'link') => {
    setCopied(kind)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setCopied(null), 1700)
  }

  const copy = async (text: string, kind: 'code' | 'link') => {
    const ok = await copyText(text)
    if (ok) {
      mark(kind)
      onToast(kind === 'code' ? '方案码已复制' : '分享链接已复制', 'success')
    } else {
      onToast('复制失败，请手动选择文本', 'warning')
    }
  }

  const download = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      await exportBuildImage({ name: build.name.trim() || '未命名方案', code, computed, snapshot })
      onToast('方案图已开始下载', 'success')
    } catch (error) {
      console.error(error)
      onToast('方案图导出失败，请稍后再试', 'warning')
    } finally {
      setDownloading(false)
    }
  }

  const displayName = build.name.trim() || '未命名方案'

  return (
    <ModalShell label="生成配置单" onClose={onClose} className="export-modal">
      <div className="export-preview-v2">
        <div className="export-preview-head">
          <span className="export-preview-brand"><i />TIDEKIT <small>潮汐工坊 / 3D LAB</small></span>
          <span className="export-preview-sheet">CONFIGURATION SHEET / 01</span>
        </div>
        <div className="export-preview-title">
          <div>
            <span className="preview-eyebrow">3D BUILD / 我的搭配</span>
            <h3>{displayName}</h3>
          </div>
          <span className="export-preview-code">{code}</span>
        </div>
        <div className="export-preview-canvas">
          <span className="export-preview-stamp">LIVE WEBGL / SNAPSHOT</span>
          <img src={snapshot} alt={`${displayName} 的 3D 搭配预览`} draggable={false} />
        </div>
        <div className="export-preview-specs">
          <div><span>整套参考价</span><strong>{formatPrice(computed.price)}</strong></div>
          <div><span>全长</span><strong>{computed.length}<small>mm</small></strong></div>
          <div><span>整枪重量</span><strong>{(computed.weight / 1000).toFixed(2)}<small>kg</small></strong></div>
          <div><span>弹匣容量</span><strong>{computed.capacity}<small>发</small></strong></div>
        </div>
        <div className="export-preview-foot">
          <span>10 个部件 + 配色 · {computed.finish.name}</span>
          <span>原创虚构配件 · 仅作搭配演示</span>
        </div>
      </div>

      <div className="export-side-v2">
        <div className="export-side-head">
          <span className="eyebrow">EXPORT / 方案输出</span>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭配置单"><X size={18} /></button>
        </div>
        <h2>方案图已就绪</h2>
        <p className="export-lead-v2">下载这张包含当前 3D 视角、规格与完整配件清单的方案图，或把同一套搭配分享给别人。</p>

        <div className="export-code-row">
          <span><FileImage size={14} /> PNG · 1600 × 1260</span>
          <button type="button" onClick={() => copy(code, 'code')}>
            {copied === 'code' ? <Check size={13} /> : <Copy size={13} />}
            {code}
          </button>
        </div>

        <div className="export-actions-v2">
          <button type="button" className="btn btn-primary export-download" onClick={download} disabled={downloading}>
            {downloading ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
            {downloading ? '正在生成…' : '下载方案图 PNG'}
          </button>
          <button type="button" className="btn btn-outline" onClick={() => copy(shareUrl, 'link')}>
            {copied === 'link' ? <Check size={15} /> : <Link2 size={15} />}复制分享链接
          </button>
          <button type="button" className={`btn btn-outline export-save ${isSaved ? 'is-saved' : ''}`} onClick={onSave} disabled={isSaved}>
            {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
            {isSaved ? '已收藏到我的方案' : '收藏到我的方案'}
          </button>
        </div>

        <p className="export-note-v2">打开分享链接或粘贴方案码，会自动还原全部 11 项选择。方案图只保存在你的设备上。</p>
      </div>
    </ModalShell>
  )
}
