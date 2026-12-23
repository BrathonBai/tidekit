import { useMemo, useState, type FormEvent } from 'react'
import { ArrowUpRight, Bookmark, Hash, Trash2, X } from 'lucide-react'
import { CATEGORY_ORDER, type CategoryId } from '../data/catalog'
import { computeBuild, encodeCode, formatPrice, type SavedBuild } from '../lib/build'
import { ModalShell } from './ModalShell'

interface SavedModalProps {
  saved: SavedBuild[]
  onClose: () => void
  onLoad: (entry: SavedBuild) => void
  onDelete: (id: string) => void
  onLoadCode: (input: string) => boolean
  onStartBuilding: () => void
}

function formatSavedAt(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function SavedCard({ entry, onLoad, onDelete }: { entry: SavedBuild; onLoad: () => void; onDelete: () => void }) {
  const computed = useMemo(() => computeBuild(entry.selection as Record<CategoryId, string>), [entry.selection])
  const code = useMemo(() => encodeCode(entry.selection), [entry.selection])
  const poster = entry.poster ?? `/thumbs/finishes/${entry.selection.finish}.png`
  return (
    <div className="saved-card">
      <button type="button" className="saved-card-main" onClick={onLoad} aria-label={`载入方案 ${entry.name}`}>
        <span className="saved-poster"><img src={poster} alt="" draggable={false} /></span>
        <span className="saved-copy">
          <span className="saved-copy-top"><span>{computed.finish.name} · {computed.finish.en}</span><time>{formatSavedAt(entry.savedAt)}</time></span>
          <strong>{entry.name || '未命名方案'}</strong>
          <span className="saved-meta">{formatPrice(computed.price)}<i />{(computed.weight / 1000).toFixed(2)} kg<i />{computed.capacity} 发<i />{code}</span>
          <span className="saved-sub">{computed.parts.length} 个部件 · 综合 {Math.round(Object.values(computed.stats).reduce((sum, value) => sum + value, 0) / 4)}</span>
        </span>
        <span className="saved-go"><ArrowUpRight size={15} /><small>载入</small></span>
      </button>
      <button type="button" className="saved-delete" onClick={onDelete} aria-label={`删除方案 ${entry.name}`} title="删除方案"><Trash2 size={15} /></button>
    </div>
  )
}

export function SavedModal({ saved, onClose, onLoad, onDelete, onLoadCode, onStartBuilding }: SavedModalProps) {
  const [codeInput, setCodeInput] = useState('')
  const [error, setError] = useState('')
  const ordered = useMemo(() => [...saved].sort((a, b) => b.savedAt - a.savedAt), [saved])

  const submitCode = (event: FormEvent) => {
    event.preventDefault()
    const value = codeInput.trim()
    if (!value) {
      setError('先粘贴一段方案码，例如 TK-00000000000-00')
      return
    }
    if (!onLoadCode(value)) setError('这段方案码无效，请检查是否完整复制')
    else setError('')
  }

  return (
    <ModalShell label="我的方案" onClose={onClose} className="saved-modal">
      <header className="saved-head">
        <div>
          <span className="eyebrow">MY BUILDS / 我的方案</span>
          <h2>我的方案 <small>{saved.length} 套</small></h2>
          <p>收藏保存在当前浏览器。换设备时，用分享链接或方案码带走它。</p>
        </div>
        <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭我的方案"><X size={18} /></button>
      </header>

      <form className="code-loader" onSubmit={submitCode} noValidate>
        <Hash size={15} />
        <input
          type="text"
          value={codeInput}
          onChange={(event) => { setCodeInput(event.target.value); if (error) setError('') }}
          placeholder="粘贴方案码，例如 TK-00000000000-00"
          aria-label="粘贴方案码"
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary code-load-btn">载入方案码</button>
      </form>
      {error && <p className="code-error" role="alert">{error}</p>}
      <div className="saved-search-sep" />
      <div className="saved-body">
        {ordered.length ? (
          <div className="saved-list">
            {ordered.map((entry) => (
              <SavedCard key={entry.id} entry={entry} onLoad={() => onLoad(entry)} onDelete={() => onDelete(entry.id)} />
            ))}
          </div>
        ) : (
          <div className="saved-empty">
            <span className="empty-orbit"><Bookmark size={22} /></span>
            <strong>还没有收藏方案</strong>
            <p>在搭配台按下「收藏」，或把上面的方案码贴进来。每一套 3D 搭配都值得被留下。</p>
            <button type="button" className="btn btn-primary" onClick={onStartBuilding}>去搭配第一套 <ArrowUpRight size={15} /></button>
          </div>
        )}
      </div>
      <footer className="saved-foot">
        <span>{saved.length} / 30 套本地收藏</span>
        <span>仅保存在本机浏览器 · 不会上传</span>
      </footer>
    </ModalShell>
  )
}
