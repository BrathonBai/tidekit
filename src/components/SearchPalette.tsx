import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  Bookmark,
  BookOpen,
  Boxes,
  CornerDownLeft,
  FileDown,
  Hash,
  Images,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import {
  CATEGORIES,
  CATEGORY_MAP,
  CURATED_BUILDS,
  FINISH_MAP,
  PARTS,
  PART_MAP,
  type CategoryId,
  type CuratedBuild,
} from '../data/catalog'
import { decodeCode, formatPrice, type BuildState } from '../lib/build'
import { categoryThumb, partThumb } from '../lib/thumbs'
import type { View } from './Header'
import { ModalShell } from './ModalShell'

function Thumb({ src }: { src: string | null }) {
  return src
    ? <img className="search-thumb" src={src} alt="" draggable={false} />
    : <span className="search-thumb search-thumb-blank">—</span>
}

interface SearchResult {
  id: string
  group: string
  title: string
  subtitle: string
  icon: ReactNode
  run: () => void
  keepOpen?: boolean
}

interface SearchPaletteProps {
  build: BuildState
  onClose: () => void
  onOpenCategory: (category: CategoryId) => void
  onApplyOption: (optionId: string) => void
  onLoadCurated: (build: CuratedBuild) => void
  onLoadCode: (input: string) => boolean
  onNavigate: (view: View) => void
  onRandom: () => void
  onReset: () => void
  onOpenSaved: () => void
  onOpenExport: () => void
}

const PAGES: { id: View; label: string; sub: string; keywords: string; icon: ReactNode }[] = [
  { id: 'models', label: '真实模型库', sub: 'CC0 实拍级 3D 底模：M4A1 / AK-47 / 狙击步枪', keywords: 'models 模型 真实 cc0 素材 m4a1 ak47 步枪 拆解', icon: <Boxes size={19} /> },
  { id: 'gallery', label: '精选方案', sub: '从六套完整搭配里找灵感', keywords: 'gallery 精选 方案 灵感 社区 浏览', icon: <Images size={19} /> },
  { id: 'catalog', label: '配件库', sub: '按类别浏览全部 45 件配件与 6 种配色', keywords: 'catalog 配件 库 目录 全部 商品', icon: <Boxes size={19} /> },
  { id: 'guide', label: '新手指南', sub: '三步搭出第一套兼容方案', keywords: 'guide 新手指南 帮助 入门 教程 兼容', icon: <BookOpen size={19} /> },
]

const QUICK_CATEGORIES: CategoryId[] = ['receiver', 'handguard', 'barrel', 'optic', 'finish', 'magazine']

function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase()
  return !q || fields.filter(Boolean).join(' ').toLowerCase().includes(q)
}

function codeMatches(query: string, ...fields: string[]): boolean {
  return fields.some((field) => field.toLowerCase().includes(query))
}

export function SearchPalette({
  build,
  onClose,
  onOpenCategory,
  onApplyOption,
  onLoadCurated,
  onLoadCode,
  onNavigate,
  onRandom,
  onReset,
  onOpenSaved,
  onOpenExport,
}: SearchPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim()
    const lower = q.toLowerCase()
    const output: SearchResult[] = []

    const codeSelection = q ? decodeCode(q) : null
    if (codeSelection) {
      output.push({
        id: 'code',
        group: '方案码',
        title: `载入方案码 ${q.toUpperCase()}`,
        subtitle: '将直接还原 11 项选择的完整搭配',
        icon: <Hash size={19} />,
        run: () => onLoadCode(q),
      })
    }

    if (!q) {
      output.push(
        {
          id: 'action-random', group: '快捷操作', title: '随机一套灵感', subtitle: '交给潮汐，生成一套兼容的新搭配',
          icon: <Sparkles size={19} />, run: onRandom,
        },
        {
          id: 'action-export', group: '快捷操作', title: '生成配置单', subtitle: '下载方案图，或复制分享链接与方案码',
          icon: <FileDown size={19} />, run: onOpenExport, keepOpen: true,
        },
        {
          id: 'action-saved', group: '快捷操作', title: '打开我的方案', subtitle: '载入收藏，或粘贴一段方案码',
          icon: <Bookmark size={19} />, run: onOpenSaved, keepOpen: true,
        },
      )

      for (const category of QUICK_CATEGORIES) {
        const def = CATEGORY_MAP[category]
        const subtitle = category === 'finish'
          ? `当前：${FINISH_MAP[build.selection.finish]?.name ?? '潮汐银'}`
          : `当前：${PART_MAP[build.selection[category]]?.name ?? def.label}`
        output.push({
          id: `quick-${category}`, group: '快捷换件', title: `更换${def.label}`, subtitle,
          icon: <Thumb src={categoryThumb(category, build.selection)} />, run: () => onOpenCategory(category),
        })
      }

      for (const curated of CURATED_BUILDS.slice(0, 3)) {
        output.push({
          id: `curated-${curated.id}`, group: '精选方案', title: curated.name, subtitle: `${curated.tags.join(' · ')} · 载入这套方案`,
          icon: <Sparkles size={18} />, run: () => onLoadCurated(curated),
        })
      }

      for (const page of PAGES) {
        output.push({
          id: `page-${page.id}`, group: '浏览', title: `前往${page.label}`, subtitle: page.sub,
          icon: page.icon, run: () => onNavigate(page.id),
        })
      }
      return output
    }

    const matchingCategories = CATEGORIES.filter((cat) => matches(lower, cat.label, cat.en, cat.hint))
    for (const cat of matchingCategories.slice(0, 5)) {
      output.push({
        id: `cat-${cat.id}`, group: '类别', title: `打开「${cat.label}」选项`, subtitle: `${cat.en} · ${cat.hint}`,
        icon: <Thumb src={categoryThumb(cat.id, build.selection)} />, run: () => onOpenCategory(cat.id),
      })
    }

    const matchingParts = PARTS.filter((part) => matches(lower, part.name, part.series, part.spec, part.description, ...part.tags))
    const scoredParts = matchingParts
      .map((part) => ({
        part,
        score: part.name.toLowerCase().includes(lower) ? 3 : part.tags.some((tag) => tag.toLowerCase().includes(lower)) ? 2 : 1,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
    for (const { part } of scoredParts) {
      const cat = CATEGORY_MAP[part.category]
      output.push({
        id: `part-${part.id}`, group: '部件', title: part.name,
        subtitle: `${cat.label} · ${part.series} · ${part.price === 0 ? '随附' : formatPrice(part.price)}`,
        icon: <Thumb src={partThumb(part.id)} />, run: () => onApplyOption(part.id),
      })
    }

    const matchingCurated = CURATED_BUILDS.filter((curated) =>
      matches(lower, curated.name, curated.description, curated.author, ...curated.tags),
    ).slice(0, 4)
    for (const curated of matchingCurated) {
      output.push({
        id: `curated-${curated.id}`, group: '精选方案', title: curated.name,
        subtitle: `${curated.tags.join(' · ')} · 载入这套方案`,
        icon: <Sparkles size={18} />, run: () => onLoadCurated(curated),
      })
    }

    for (const page of PAGES) {
      if (matches(lower, page.label, page.sub, page.keywords)) {
        output.push({
          id: `page-${page.id}`, group: '页面', title: `前往${page.label}`, subtitle: page.sub,
          icon: page.icon, run: () => onNavigate(page.id),
        })
      }
    }

    if (matches(lower, '随机 灵感 换一套 random')) {
      output.push({
        id: 'action-random', group: '操作', title: '随机一套灵感', subtitle: '生成一套兼容的新搭配',
        icon: <Sparkles size={19} />, run: onRandom,
      })
    }
    if (matches(lower, '配置单 导出 下载 分享 图片 export png')) {
      output.push({
        id: 'action-export', group: '操作', title: '生成配置单', subtitle: '下载方案图，或复制分享链接与方案码',
        icon: <FileDown size={19} />, run: onOpenExport, keepOpen: true,
      })
    }
    if (matches(lower, '我的方案 收藏 保存 bookmark saved 方案码')) {
      output.push({
        id: 'action-saved', group: '操作', title: '打开我的方案', subtitle: '载入收藏，或粘贴一段方案码',
        icon: <Bookmark size={19} />, run: onOpenSaved, keepOpen: true,
      })
    }
    if (matches(lower, '还原 重置 默认 reset')) {
      output.push({
        id: 'action-reset', group: '操作', title: '还原默认方案', subtitle: '回到「潮汐巡航」初始搭配',
        icon: <RotateCcw size={18} />, run: onReset,
      })
    }
    return output
  }, [
    build.selection, onApplyOption, onLoadCode, onLoadCurated, onNavigate, onOpenCategory,
    onOpenExport, onOpenSaved, onRandom, onReset, query,
  ])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (activeIndex >= results.length) setActiveIndex(Math.max(0, results.length - 1))
  }, [activeIndex, results.length])

  useEffect(() => {
    const node = document.getElementById(`search-option-${activeIndex}`)
    node?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex])

  const choose = (result: SearchResult | undefined) => {
    if (!result) return
    result.run()
    if (!result.keepOpen) onClose()
  }

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (results.length ? (index + 1) % results.length : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => (results.length ? (index - 1 + results.length) % results.length : 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      choose(results[activeIndex])
    }
  }

  const suggestions = ['红点', '薄荷', '分享', '弹匣']

  return (
    <ModalShell label="搜索 TIDEKIT" onClose={onClose} className="search-modal">
      <div className="search-head">
        <div className="search-head-top">
          <span className="eyebrow">SEARCH / 搜索</span>
          <button type="button" className="icon-button ghost small" onClick={onClose} aria-label="关闭搜索">
            <X size={18} />
          </button>
        </div>
        <div className="search-input-row">
          <Search size={21} strokeWidth={2.1} />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="search-results"
            aria-autocomplete="list"
            aria-activedescendant={results[activeIndex] ? `search-option-${activeIndex}` : undefined}
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="搜索配件、方案、页面，或粘贴方案码…"
            spellCheck={false}
            autoComplete="off"
          />
          {query ? (
            <button type="button" className="search-clear" onClick={() => setQuery('')}>清除</button>
          ) : (
            <kbd>ESC</kbd>
          )}
        </div>
      </div>

      <div className="search-results" id="search-results" role="listbox" aria-label="搜索结果">
        {results.length === 0 ? (
          <div className="search-empty">
            <span className="empty-orbit"><Search size={22} /></span>
            <strong>没有找到「{query.trim()}」</strong>
            <p>换个关键词试试，或者从这些灵感开始：</p>
            <div className="search-suggestions">
              {suggestions.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => setQuery(suggestion)}>{suggestion}</button>
              ))}
            </div>
          </div>
        ) : (
          results.map((result, index) => {
            const showGroup = index === 0 || results[index - 1].group !== result.group
            return (
              <div key={result.id} className="search-result-wrap">
                {showGroup && <div className="search-group-label">{result.group}<span>{index === 0 ? 'TOP' : ''}</span></div>}
                <button
                  type="button"
                  id={`search-option-${index}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  className={`search-option ${activeIndex === index ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(result)}
                >
                  <span className="search-option-icon">{result.icon}</span>
                  <span className="search-option-copy">
                    <strong>{result.title}</strong>
                    <span>{result.subtitle}</span>
                  </span>
                  <CornerDownLeft className="search-option-enter" size={16} />
                </button>
              </div>
            )
          })
        )}
      </div>

      <div className="search-foot">
        <div className="search-keyhints">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>↵</kbd> 打开</span>
          <span><kbd>esc</kbd> 关闭</span>
        </div>
        <span className="search-result-count">{query.trim() ? `${results.length} 条结果` : '输入开始探索'}</span>
      </div>
    </ModalShell>
  )
}
