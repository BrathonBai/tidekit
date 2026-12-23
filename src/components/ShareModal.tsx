import { useState } from 'react'
import { Bookmark, BookmarkCheck, Check, Copy, FileDown, Link2, X } from 'lucide-react'
import { copyText } from '../lib/clipboard'
import { formatPrice, type BuildState, type ComputedBuild } from '../lib/build'
import { ModalShell } from './ModalShell'

interface ShareModalProps {
  build: BuildState
  computed: ComputedBuild
  code: string
  shareUrl: string
  isSaved: boolean
  onClose: () => void
  onOpenExport: () => void
  onToggleSave: () => void
  onToast: (message: string, tone?: 'info' | 'success' | 'warning') => void
}

export function ShareModal({ build, computed, code, shareUrl, isSaved, onClose, onOpenExport, onToggleSave, onToast }: ShareModalProps) {
  const [copied, setCopied] = useState<'link' | 'code' | null>(null)

  const copy = async (text: string, type: 'link' | 'code') => {
    const ok = await copyText(text)
    if (ok) {
      setCopied(type)
      onToast(type === 'link' ? '分享链接已复制' : '方案码已复制', 'success')
      window.setTimeout(() => setCopied(null), 1600)
    } else {
      onToast('复制失败，请手动选择文本', 'warning')
    }
  }

  return (
    <ModalShell label="分享当前方案" onClose={onClose} className="share-modal">
      <div className="share-head">
        <span className="eyebrow">SHARE BUILD / 分享当前方案</span>
        <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭分享面板"><X size={18} /></button>
      </div>

      <h2>分享方案</h2>
      <p className="share-lead">链接与方案码会按当前的 10 个部件和配色打开同一套 3D 搭配；别人打开后仍然可以继续更换。</p>

      <div className="share-mini">
        <div>
          <span>{build.name.trim() || '未命名方案'}</span>
          <small>{computed.finish.name} · {computed.parts.length + 1} 项 · {formatPrice(computed.price)}</small>
        </div>
        <img src={`/thumbs/finishes/${build.selection.finish}.png`} alt="" />
      </div>

      <div className="share-field">
        <label htmlFor="share-link-input"><Link2 size={14} /> 分享链接</label>
        <div className="share-input-row">
          <input id="share-link-input" type="text" readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} />
          <button type="button" className="btn btn-primary share-copy-btn" onClick={() => copy(shareUrl, 'link')}>
            {copied === 'link' ? <Check size={14} /> : <Copy size={14} />}{copied === 'link' ? '已复制' : '复制链接'}
          </button>
        </div>
      </div>

      <div className="share-field">
        <label htmlFor="share-code-input">方案码</label>
        <div className="share-input-row">
          <input id="share-code-input" className="mono" type="text" readOnly value={code} onFocus={(event) => event.currentTarget.select()} />
          <button type="button" className="btn btn-outline share-copy-btn" onClick={() => copy(code, 'code')}>
            {copied === 'code' ? <Check size={14} /> : <Copy size={14} />}{copied === 'code' ? '已复制' : '复制方案码'}
          </button>
        </div>
      </div>

      <div className="share-actions">
        <button type="button" className={`btn btn-outline ${isSaved ? 'is-saved' : ''}`} onClick={onToggleSave}>
          {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}{isSaved ? '已收藏到此浏览器' : '保存到此浏览器'}
        </button>
        <button type="button" className="btn btn-outline" onClick={() => { onClose(); onOpenExport() }}>
          <FileDown size={15} />生成方案图
        </button>
      </div>
      <p className="share-note">链接与方案码只记录部件选择，不包含个人信息；保存在浏览器的方案不会上传。</p>
    </ModalShell>
  )
}
