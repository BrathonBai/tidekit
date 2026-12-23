import { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Search, X } from 'lucide-react'
import {
  CATEGORIES,
  CATEGORY_MAP,
  FINISHES,
  PARTS,
  PARTS_BY_CATEGORY,
  type CategoryId,
} from '../data/catalog'
import { formatPrice, type Selection } from '../lib/build'
import { finishThumb, partThumb } from '../lib/thumbs'
import type { View } from '../components/Header'
import { SiteFooter } from '../components/SiteFooter'

interface CatalogPageProps {
  currentSelection: Selection
  onPickCategory: (category: CategoryId) => void
  onNavigate: (view: View) => void
}

interface CatalogItem {
  id: string
  category: CategoryId
  name: string
  series: string
  spec: string
  price: number
  tags: string[]
  img: string | null
  searchText: string
}

type FilterId = 'all' | CategoryId
type SortMode = 'default' | 'low' | 'high'

const TOTAL = PARTS.length + FINISHES.length

export function CatalogPage({ currentSelection, onPickCategory, onNavigate }: CatalogPageProps) {
  const [filter, setFilter] = useState<FilterId>('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortMode>('default')

  const items = useMemo<CatalogItem[]>(() => {
    const partItems = PARTS.map((part) => {
      const cat = CATEGORY_MAP[part.category]
      return {
        id: part.id,
        category: part.category,
        name: part.name,
        series: part.series,
        spec: part.spec,
        price: part.price,
        tags: part.tags,
        img: partThumb(part.id),
        searchText: [part.name, part.series, part.spec, part.description, ...part.tags, cat.label, cat.en].join(' ').toLowerCase(),
      }
    })
    const finishItems = FINISHES.map((finish) => ({
      id: finish.id,
      category: 'finish' as CategoryId,
      name: `${finish.name} 配色`,
      series: finish.en,
      spec: finish.note,
      price: finish.price,
      tags: ['配色', finish.name],
      img: finishThumb(finish.id),
      searchText: [finish.name, finish.en, finish.note, '配色'].join(' ').toLowerCase(),
    }))
    return [...partItems, ...finishItems]
  }, [])

  const filters: { id: FilterId; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: TOTAL },
    ...CATEGORIES.map((cat) => ({
      id: cat.id as FilterId,
      label: cat.label,
      count: cat.id === 'finish' ? FINISHES.length : PARTS_BY_CATEGORY[cat.id].length,
    })),
  ]

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = items.filter((item) => (filter === 'all' || item.category === filter) && (!q || item.searchText.includes(q)))
    if (sort === 'low') return [...list].sort((a, b) => a.price - b.price)
    if (sort === 'high') return [...list].sort((a, b) => b.price - a.price)
    return list
  }, [filter, items, query, sort])

  const activeCategory = filter === 'all' ? null : CATEGORY_MAP[filter]
  const hasFilters = query.trim().length > 0 || filter !== 'all'
  const clear = () => { setQuery(''); setFilter('all'); setSort('default') }

  return (
    <div className="page-v2 catalog-v2">
      <div className="page-inner">
        <header className="page-head catalog-head">
          <div className="page-head-copy">
            <span className="eyebrow">PARTS ARCHIVE / 3D 配件库</span>
            <h1>每一件配件，<br /><em>都是 3D 模型里的一个变量。</em></h1>
            <p>{PARTS.length} 件原创配件与 {FINISHES.length} 种配色。所有缩略图都来自搭配台里同一套 3D 模型，而不是平面插画。</p>
          </div>
          <div className="page-head-side catalog-head-side">
            <div className="head-stat">
              <strong>{TOTAL}</strong>
              <span>项可选<br />{CATEGORIES.length} 个搭配维度</span>
            </div>
            <label className="catalog-search">
              <Search size={15} />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索名称、系列或特性…"
                aria-label="搜索配件名称、系列或特性"
                autoComplete="off"
                spellCheck={false}
              />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="清空搜索"><X size={13} /></button>}
            </label>
          </div>
        </header>

        <div className="catalog-filters">
          <div className="catalog-chips" role="group" aria-label="按类别筛选配件">
            {filters.map((item) => (
              <button key={item.id} type="button" className={filter === item.id ? 'is-active' : ''} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                {item.label}<small>{item.count}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="catalog-result-bar">
          <div>
            <span className="eyebrow">{activeCategory ? `${activeCategory.index} / ${activeCategory.en}` : 'ALL PARTS'}</span>
            <h2>{activeCategory?.label ?? '全部配件'}<small>{filtered.length} 项</small></h2>
          </div>
          <div className="catalog-sort-wrap">
            <label htmlFor="catalog-sort">排序</label>
            <select id="catalog-sort" value={sort} onChange={(event) => setSort(event.target.value as SortMode)}>
              <option value="default">默认顺序</option>
              <option value="low">参考价从低到高</option>
              <option value="high">参考价从高到低</option>
            </select>
          </div>
        </div>

        {filtered.length ? (
          <div className="catalog-grid-v2">
            {filtered.map((item) => {
              const cat = CATEGORY_MAP[item.category]
              const isCurrent = item.category === 'finish'
                ? currentSelection.finish === item.id
                : currentSelection[item.category] === item.id
              return (
                <button key={item.id} type="button" className={`catalog-card-v2 ${isCurrent ? 'is-current' : ''}`} onClick={() => onPickCategory(item.category)} aria-label={`在 3D 搭配台查看 ${item.name}`}>
                  <span className="catalog-card-media">
                    <span className="catalog-card-index">{cat.index} / {item.series}</span>
                    {item.img ? <img src={item.img} alt="" draggable={false} loading="lazy" /> : <span className="catalog-blank-media"><i>—</i><small>CLEAN · 无此部件</small></span>}
                    {isCurrent && <span className="catalog-current"><Check size={10} strokeWidth={3} /> 当前</span>}
                  </span>
                  <span className="catalog-card-copy">
                    <span className="catalog-card-cat">{cat.label}<small>{item.tags.slice(0, 2).join(' · ')}</small></span>
                    <strong>{item.name}</strong>
                    <span className="catalog-card-spec">{item.spec}</span>
                    <span className="catalog-card-foot"><em>{item.price === 0 ? (item.category === 'finish' ? '标准色' : '随附') : formatPrice(item.price)}</em><small>去 3D 搭配 <ArrowUpRight size={12} /></small></span>
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="catalog-empty">
            <span className="empty-orbit"><Search size={20} /></span>
            <strong>没有找到匹配的配件</strong>
            <p>试试搜索「碳纤」「轻量」，或切换其他类别。</p>
            <button type="button" className="btn btn-primary" onClick={clear}>清除筛选</button>
          </div>
        )}

        {hasFilters && filtered.length > 0 && (
          <div className="catalog-filter-note"><span>正在查看 {filtered.length} / {TOTAL} 项</span><button type="button" onClick={clear}><X size={12} />清除筛选</button></div>
        )}

        <section className="page-cta">
          <div><span className="eyebrow">TRY IT ON / 实时试穿</span><h2>看中哪一件？直接装进 3D 模型。</h2></div>
          <p>点击任意配件，会直接回到搭配台并打开对应类别。所有部件都参与实时兼容性校验。</p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('builder')}>回到 3D 搭配台 <ArrowRight size={15} /></button>
        </section>
      </div>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  )
}
