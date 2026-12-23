import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, Check, LockKeyhole, RotateCcw, Search, ShieldCheck, X } from 'lucide-react'
import {
  CATEGORY_MAP,
  FINISHES,
  PARTS_BY_CATEGORY,
  type CategoryId,
  type FinishDef,
  type PartOption,
} from '../data/catalog'
import { formatPrice, isOptionCompatible, type Selection } from '../lib/build'
import { finishThumb, partThumb } from '../lib/thumbs'

interface PartDrawerProps {
  category: CategoryId
  selection: Selection
  onClose: () => void
  onPick: (optionId: string) => void
  onBlocked: (message: string) => void
}

function BlankThumb({ label = 'CLEAN' }: { label?: string }) {
  return (
    <span className="blank-thumb" aria-hidden="true">
      <i />
      <small>{label}</small>
    </span>
  )
}

function FinishCard({ finish, selected, onPick }: { finish: FinishDef; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" className={`finish-card ${selected ? 'is-selected' : ''}`} aria-pressed={selected} onClick={onPick}>
      <span className="finish-card-media">
        <img src={finishThumb(finish.id)} alt="" draggable={false} />
        {selected && <span className="part-card-check"><Check size={12} strokeWidth={3} /></span>}
      </span>
      <span className="finish-card-body">
        <span className="finish-card-top"><strong>{finish.name}</strong><em>{finish.price === 0 ? '标配' : `+${formatPrice(finish.price)}`}</em></span>
        <span className="finish-card-en">{finish.en}</span>
        <span className="finish-card-note">{finish.note}</span>
        <span className="finish-swatches" aria-hidden="true">
          {[finish.base, finish.light, finish.dark, finish.accent].map((color) => <i key={color} style={{ background: color }} />)}
        </span>
      </span>
    </button>
  )
}

function PartCard({
  option, selection, selected, blockedReason, onPick, onBlocked,
}: {
  option: PartOption; selection: Selection; selected: boolean; blockedReason: string | null
  onPick: () => void; onBlocked: () => void
}) {
  const blocked = Boolean(blockedReason)
  const img = partThumb(option.id)
  return (
    <button
      type="button"
      className={`part-card ${selected ? 'is-selected' : ''} ${blocked ? 'is-blocked' : ''}`}
      aria-pressed={selected}
      aria-disabled={blocked}
      title={blocked ? `不兼容：${blockedReason}` : option.description}
      onClick={() => (blocked ? onBlocked() : onPick())}
    >
      <span className="part-card-media">
        {option.badge && <span className="part-card-flag">{option.badge}</span>}
        {selected && <span className="part-card-check"><Check size={12} strokeWidth={3.2} /></span>}
        {blocked && <span className="part-card-lock"><LockKeyhole size={12} strokeWidth={2.4} /></span>}
        {img ? <img src={img} alt="" draggable={false} loading="lazy" /> : <BlankThumb />}
      </span>
      <span className="part-card-body">
        <span className="part-card-meta">
          <span>{option.series}</span>
          <em>{option.price === 0 ? '随附' : formatPrice(option.price)}</em>
        </span>
        <strong>{option.name}</strong>
        <span className="part-card-spec">{option.spec}</span>
        {blocked ? (
          <span className="part-card-blocked-note"><LockKeyhole size={10} /> 与当前搭配不兼容</span>
        ) : (
          <span className="part-card-tags">
            {option.tags.slice(0, 2).map((tag) => <i key={tag}>{tag}</i>)}
          </span>
        )}
      </span>
    </button>
  )
}

export function PartDrawer({ category, selection, onClose, onPick, onBlocked }: PartDrawerProps) {
  const def = CATEGORY_MAP[category]
  const options = PARTS_BY_CATEGORY[category]
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('全部')
  const [sorted, setSorted] = useState(false)

  useEffect(() => {
    setQuery('')
    setTag('全部')
    setSorted(false)
  }, [category])

  const tags = useMemo(() => {
    const unique = Array.from(new Set(options.flatMap((option) => option.tags)))
    return ['全部', ...unique.slice(0, 5)]
  }, [options])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = options.filter((option) => {
      const matchesQuery = !q || [option.name, option.series, option.spec, option.description, ...option.tags]
        .join(' ').toLowerCase().includes(q)
      return matchesQuery && (tag === '全部' || option.tags.includes(tag))
    })
    return sorted ? [...list].sort((a, b) => a.price - b.price) : list
  }, [options, query, tag, sorted])

  const finishList = useMemo(() => {
    const q = query.trim().toLowerCase()
    return FINISHES.filter((finish) => !q || [finish.name, finish.en, finish.note].join(' ').toLowerCase().includes(q))
  }, [query])

  const isFinish = category === 'finish'
  const hasFilters = query.trim().length > 0 || tag !== '全部'
  const clearFilters = () => { setQuery(''); setTag('全部') }

  return (
    <section className="part-drawer" aria-label={`${def.label}配件选择`}>
      <header className="drawer-head">
        <div className="drawer-title-row">
          <div>
            <span className="eyebrow">{def.index} / {def.en} · 选择配件</span>
            <h2>{def.label}<small>{isFinish ? FINISHES.length : options.length} 款</small></h2>
          </div>
          <button className="icon-btn ghost drawer-close" type="button" onClick={onClose} aria-label="关闭配件面板">
            <X size={18} strokeWidth={2.1} />
          </button>
        </div>
        <p className="drawer-desc">{def.hint}</p>
      </header>

      <div className="drawer-controls">
        <label className="drawer-search">
          <Search size={14} />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={isFinish ? '搜索配色' : `搜索${def.label}名称或特性`}
            aria-label={isFinish ? '搜索配色' : `搜索${def.label}`}
            autoComplete="off"
            spellCheck={false}
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="清空搜索"><X size={12} /></button>}
        </label>

        {!isFinish && (
          <div className="drawer-filter-row">
            <div className="chip-filter" role="group" aria-label="按特性筛选">
              {tags.map((item) => (
                <button key={item} type="button" className={tag === item ? 'is-active' : ''} aria-pressed={tag === item} onClick={() => setTag(item)}>
                  {item}
                </button>
              ))}
            </div>
            <button type="button" className={`sort-btn ${sorted ? 'is-active' : ''}`} onClick={() => setSorted((value) => !value)} title="按参考价从低到高" aria-pressed={sorted}>
              <ArrowDownUp size={13} />
              <span>{sorted ? '价格↑' : '排序'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="drawer-scroll">
        {isFinish ? (
          finishList.length ? (
            <div className="finish-grid">
              {finishList.map((finish) => (
                <FinishCard key={finish.id} finish={finish} selected={selection.finish === finish.id} onPick={() => onPick(finish.id)} />
              ))}
            </div>
          ) : (
            <div className="drawer-empty">
              <span className="empty-orbit"><Search size={20} /></span>
              <strong>没有找到这个配色</strong>
              <p>换一个关键词试试。</p>
              <button type="button" onClick={clearFilters}><RotateCcw size={13} />清除搜索</button>
            </div>
          )
        ) : filtered.length ? (
          <div className="part-grid">
            {filtered.map((option) => {
              const compat = isOptionCompatible(category, option.id, selection)
              return (
                <PartCard
                  key={option.id}
                  option={option}
                  selection={selection}
                  selected={selection[category] === option.id}
                  blockedReason={compat.ok ? null : compat.reason ?? '与当前选择不兼容'}
                  onPick={() => onPick(option.id)}
                  onBlocked={() => onBlocked(`${option.name} 与当前搭配不兼容：${compat.reason ?? ''}`)}
                />
              )
            })}
          </div>
        ) : (
          <div className="drawer-empty">
            <span className="empty-orbit"><Search size={20} /></span>
            <strong>没有找到匹配的{def.label}</strong>
            <p>试试其他关键词，或清除筛选。</p>
            <button type="button" onClick={clearFilters}><RotateCcw size={13} />重置筛选</button>
          </div>
        )}
      </div>

      <footer className="drawer-foot">
        <ShieldCheck size={14} />
        <span>点选即生效，自动保存。管组需比护木长 ≥ 0.5″，冲突选项已锁定。</span>
      </footer>
    </section>
  )
}
