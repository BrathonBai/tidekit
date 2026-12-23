import { Bookmark, BookmarkCheck, Check, ChevronRight, FileDown, Share2, X } from 'lucide-react'
import {
  CATEGORY_MAP,
  CATEGORY_ORDER,
  SCORE_LABELS,
  PART_MAP,
  type CategoryId,
} from '../data/catalog'
import { SCORE_KEYS, formatPrice, type BuildState, type ComputedBuild } from '../lib/build'
import { finishThumb, partThumb } from '../lib/thumbs'
import { ModalShell } from './ModalShell'

interface SummarySheetProps {
  build: BuildState
  computed: ComputedBuild
  isSaved: boolean
  onClose: () => void
  onSelectCategory: (category: CategoryId) => void
  onOpenShare: () => void
  onOpenExport: () => void
  onToggleSave: () => void
}

function rowPrice(category: CategoryId, build: BuildState, computed: ComputedBuild): string {
  if (category === 'finish') return computed.finish.price > 0 ? `+${formatPrice(computed.finish.price)}` : '标配'
  const option = PART_MAP[build.selection[category]]
  return (option?.price ?? 0) === 0 ? '随附' : formatPrice(option?.price ?? 0)
}

export function SummarySheet({ build, computed, isSaved, onClose, onSelectCategory, onOpenShare, onOpenExport, onToggleSave }: SummarySheetProps) {
  const clearance = ((PART_MAP[build.selection.barrel]?.metrics?.length ?? 0) - (PART_MAP[build.selection.handguard]?.metrics?.length ?? 0)).toFixed(1)

  return (
    <ModalShell label="配置清单" onClose={onClose} className="summary-sheet" layerClassName="summary-layer">
      <header className="sheet-head">
        <div>
          <span className="eyebrow">CONFIG DETAILS / 装配摘要</span>
          <h2>配置清单</h2>
        </div>
        <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭配置清单"><X size={18} /></button>
      </header>

      <div className="sheet-scroll">
        <section className="sheet-summary">
          <div className="sheet-price">
            <span className="eyebrow">整套参考价</span>
            <strong>{formatPrice(computed.price)}</strong>
            <small>含 10 个部件 · 配色 · 不含电池 / 水弹</small>
          </div>
          <dl className="sheet-specs">
            <div><dt>全长</dt><dd>{computed.length}<small>mm</small></dd></div>
            <div><dt>整枪重量</dt><dd>{(computed.weight / 1000).toFixed(2)}<small>kg</small></dd></div>
            <div><dt>弹匣容量</dt><dd>{computed.capacity}<small>发</small></dd></div>
          </dl>
        </section>

        <section className="sheet-section">
          <div className="sheet-section-head"><h3>性能倾向</h3><span>基于搭配件估算</span></div>
          <div className="sheet-scores">
            {SCORE_KEYS.map((key) => (
              <div className="sheet-score-row" key={key}>
                <span>{SCORE_LABELS[key]}</span>
                <div className="sheet-score-track"><i className={`score-${key}`} style={{ width: `${computed.stats[key]}%` }} /></div>
                <strong>{computed.stats[key]}</strong>
              </div>
            ))}
          </div>
        </section>

        <div className={`sheet-compat ${computed.conflict ? 'has-conflict' : ''}`}>
          <span><Check size={14} strokeWidth={2.7} /></span>
          <div>
            <strong>{computed.conflict ? '需要调整' : '全部部件兼容'}</strong>
            <small>{computed.conflict ?? `护木 ${PART_MAP[build.selection.handguard]?.metrics?.length}″ · 管组 ${PART_MAP[build.selection.barrel]?.metrics?.length}″ · 外露余量 ${clearance}″`}</small>
          </div>
        </div>

        <section className="sheet-section">
          <div className="sheet-section-head"><h3>装配清单</h3><span>点击可跳转更换</span></div>
          <div className="sheet-parts">
            {CATEGORY_ORDER.map((category) => {
              const cat = CATEGORY_MAP[category]
              const option = PART_MAP[build.selection[category]]
              const name = category === 'finish' ? `${computed.finish.name} 配色` : option.name
              const img = category === 'finish' ? finishThumb(build.selection.finish) : partThumb(build.selection[category])
              return (
                <button
                  key={category}
                  type="button"
                  className="sheet-part-row"
                  onClick={() => { onSelectCategory(category); onClose() }}
                  aria-label={`${cat.label}：${name}，点击更换`}
                >
                  <span className="sheet-part-thumb">
                    {img ? <img src={img} alt="" draggable={false} loading="lazy" /> : <i>—</i>}
                  </span>
                  <span className="sheet-part-copy">
                    <small>{cat.index} / {cat.label} · {category === 'finish' ? computed.finish.en : option.series}</small>
                    <strong>{name}</strong>
                  </span>
                  <em>{rowPrice(category, build, computed)}</em>
                  <ChevronRight size={14} />
                </button>
              )
            })}
          </div>
        </section>
      </div>

      <footer className="sheet-foot">
        <button type="button" className={`btn btn-outline sheet-save ${isSaved ? 'is-saved' : ''}`} onClick={onToggleSave}>
          {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />} {isSaved ? '已收藏' : '收藏'}
        </button>
        <button type="button" className="btn btn-outline" onClick={() => onOpenShare()}><Share2 size={15} />分享</button>
        <button type="button" className="btn btn-primary" onClick={() => onOpenExport()}><FileDown size={15} />生成方案图</button>
      </footer>
    </ModalShell>
  )
}
