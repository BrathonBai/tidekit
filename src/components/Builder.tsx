import { useEffect, useRef, useState } from 'react'
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dices,
  FileDown,
  Focus,
  Info,
  Maximize2,
  Minimize2,
  Orbit,
  RotateCcw,
  Share2,
  Undo2,
  Redo2,
  X as CloseIcon,
} from 'lucide-react'
import {
  CATEGORIES,
  CATEGORY_MAP,
  FINISH_MAP,
  PART_MAP,
  type CategoryId,
} from '../data/catalog'
import { encodeCode, type BuildState, type ComputedBuild } from '../lib/build'
import { categoryThumb } from '../lib/thumbs'
import { BlasterCanvas, type BlasterCameraApi } from '../three/BlasterCanvas'
import { PartDrawer } from './PartDrawer'

interface BuilderProps {
  build: BuildState
  computed: ComputedBuild
  drawerCategory: CategoryId | null
  exploded: boolean
  canUndo: boolean
  canRedo: boolean
  isSaved: boolean
  onSelectCategory: (category: CategoryId | null) => void
  onPickOption: (optionId: string) => void
  onRename: (name: string) => void
  onUndo: () => void
  onRedo: () => void
  onReset: () => void
  onRandom: () => void
  onToggleExploded: () => void
  onOpenExport: () => void
  onOpenShare: () => void
  onOpenSummary: () => void
  onOpenSearch: () => void
  onToggleSave: () => void
  onBlocked: (message: string) => void
}

function railCurrent(category: CategoryId, build: BuildState): string {
  if (category === 'finish') return FINISH_MAP[build.selection.finish]?.name ?? '配色'
  const option = PART_MAP[build.selection[category]]
  if (!option) return ''
  if (category === 'barrel') return `${option.metrics?.length}″`
  if (category === 'magazine') return `${option.metrics?.capacity} 发`
  if (category === 'handguard' || category === 'optic') return option.name.split(' ').slice(0, 2).join(' ')
  return option.name.split(' ')[0]
}

export function Builder({
  build, computed, drawerCategory, exploded, canUndo, canRedo, isSaved,
  onSelectCategory, onPickOption, onRename, onUndo, onRedo, onReset, onRandom,
  onToggleExploded, onOpenExport, onOpenShare, onOpenSummary, onOpenSearch,
  onToggleSave, onBlocked,
}: BuilderProps) {
  const cameraRef = useRef<BlasterCameraApi | null>(null)
  const [autoRotate, setAutoRotate] = useState(false)
  const [zen, setZen] = useState(false)
  const code = encodeCode(build.selection)

  useEffect(() => {
    if (!zen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setZen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [zen])

  const enterZen = () => {
    setZen(true)
    onSelectCategory(null)
  }

  const contextDef = drawerCategory ? CATEGORY_MAP[drawerCategory] : null
  const contextName = drawerCategory === 'finish'
    ? FINISH_MAP[build.selection.finish]?.name
    : drawerCategory ? PART_MAP[build.selection[drawerCategory]]?.name : null

  return (
    <div className={`builder-v2 ${drawerCategory ? 'has-drawer' : ''} ${zen ? 'is-zen' : ''}`}>
      <div className="build-toolbar">
        <div className="build-id">
          <span className="build-kicker">BUILD</span>
          <input
            className="build-name-input"
            aria-label="方案名称"
            value={build.name}
            maxLength={14}
            onChange={(event) => onRename(event.target.value)}
            onBlur={(event) => { if (!event.target.value.trim()) onRename('未命名方案') }}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
            spellCheck={false}
          />
          <span className="build-tag">TX-01</span>
          <span className="save-state"><i />已自动保存</span>
        </div>

        <button className="toolbar-search" type="button" onClick={onOpenSearch} aria-label="搜索配件、方案或粘贴方案码">
          <span>搜索配件或方案码…</span>
          <kbd>⌘K</kbd>
        </button>

        <div className="toolbar-actions">
          <button className="icon-btn toolbar-icon" type="button" onClick={onUndo} disabled={!canUndo} aria-label="撤销" title="撤销"><Undo2 size={15} /></button>
          <button className="icon-btn toolbar-icon" type="button" onClick={onRedo} disabled={!canRedo} aria-label="重做" title="重做"><Redo2 size={15} /></button>
          <span className="toolbar-sep" />
          <button className="tool-btn" type="button" onClick={onRandom} title="随机搭配"><Dices size={15} /><span>随机搭配</span></button>
          <button className="tool-btn" type="button" onClick={onOpenExport} title="生成配置单"><FileDown size={15} /><span>出图</span></button>
          <button className="tool-btn" type="button" onClick={onOpenShare} title="分享当前方案"><Share2 size={15} /><span>分享方案</span></button>
          <button className={`tool-btn ${exploded ? 'is-active' : ''}`} type="button" onClick={onToggleExploded} aria-pressed={exploded} title="结构拆解 / 详细信息"><Info size={15} /><span>详细信息</span></button>
          <button className={`tool-btn save-tool ${isSaved ? 'is-active' : ''}`} type="button" onClick={onToggleSave} aria-pressed={isSaved} title={isSaved ? '从我的方案移除' : '收藏方案'}>
            {isSaved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}<span>{isSaved ? '已收藏' : '收藏'}</span>
          </button>
        </div>
      </div>

      <div className="builder-body">
        <aside className="part-rail" aria-label="部件类别">
          <div className="rail-head"><span className="eyebrow">PARTS</span><span>{CATEGORIES.length}</span></div>
          <div className="rail-list">
            {CATEGORIES.map((cat) => {
              const active = drawerCategory === cat.id
              const thumb = categoryThumb(cat.id, build.selection)
              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`rail-item ${active ? 'is-active' : ''}`}
                  aria-label={`${cat.label}，当前 ${railCurrent(cat.id, build)}`}
                  aria-pressed={active}
                  onClick={() => onSelectCategory(active ? null : cat.id)}
                >
                  <span className="rail-thumb">
                    {thumb ? <img src={thumb} alt="" draggable={false} /> : <i className="rail-blank">—</i>}
                    <em>{cat.index}</em>
                  </span>
                  <span className="rail-name">{cat.label}</span>
                  <span className="rail-current">{railCurrent(cat.id, build)}</span>
                </button>
              )
            })}
          </div>
          <div className="rail-foot">
            <button type="button" onClick={onReset} title="还原默认方案">默认</button>
            <span>SWIPE / SCROLL</span>
          </div>
        </aside>

        {drawerCategory && (
          <>
            <button className="drawer-backdrop" type="button" aria-label="关闭配件面板" onClick={() => onSelectCategory(null)} />
            <PartDrawer
              category={drawerCategory}
              selection={build.selection}
              onClose={() => onSelectCategory(null)}
              onPick={onPickOption}
              onBlocked={onBlocked}
            />
          </>
        )}

        <section className={`stage-3d ${drawerCategory ? 'has-drawer' : ''}`} aria-label="3D 搭配预览">
          <div className="stage-bg-decor" aria-hidden="true">
            <div className="stage-water-ring ring-one" />
            <div className="stage-water-ring ring-two" />
            <div className="stage-water-ring ring-three" />
            <span className="stage-ghost-index">{drawerCategory ? CATEGORY_MAP[drawerCategory].index : '3D'}</span>
            <span className="stage-edge-label">HYDRO SERIES · TX-01 · INTERACTIVE 3D</span>
          </div>

          <BlasterCanvas
            selection={build.selection}
            exploded={exploded}
            cameraRef={cameraRef}
            onPickCategory={(category) => onSelectCategory(category)}
            autoRotate={autoRotate}
          />

          {exploded ? (
            <div className="exploded-bar">
              <span className="eyebrow">EXPLODED / 结构拆解</span>
              <strong>{computed.parts.length + 1} 件</strong>
              <button type="button" onClick={onOpenSummary}>配置清单</button>
              <button type="button" className="exploded-close" onClick={onToggleExploded} aria-label="退出结构拆解"><CloseIcon size={14} /></button>
            </div>
          ) : drawerCategory && contextDef ? (
            <div className="stage-context">
              <span>{contextDef.index} / {contextDef.label}</span>
              <strong>{contextName}</strong>
            </div>
          ) : (
            <div className="stage-live-tag"><i />3D 实时预览</div>
          )}

          <div className="stage-dpad" aria-label="视角控制">
            <div className="dpad-grid">
              <button type="button" className="dpad-btn dpad-up" onClick={() => cameraRef.current?.nudge(0, -0.14)} aria-label="视角上移"><ChevronUp size={15} /></button>
              <button type="button" className="dpad-btn dpad-left" onClick={() => cameraRef.current?.nudge(-0.2, 0)} aria-label="视角左转"><ChevronLeft size={15} /></button>
              <button type="button" className="dpad-btn dpad-center" onClick={() => cameraRef.current?.reset()} aria-label="回到初始视角" title="重置视角"><Focus size={13} /></button>
              <button type="button" className="dpad-btn dpad-right" onClick={() => cameraRef.current?.nudge(0.2, 0)} aria-label="视角右转"><ChevronRight size={15} /></button>
              <button type="button" className="dpad-btn dpad-down" onClick={() => cameraRef.current?.nudge(0, 0.14)} aria-label="视角下移"><ChevronDown size={15} /></button>
            </div>
          </div>

          <div className="stage-bottom-center">
            <button type="button" className="build-chip" onClick={onOpenSummary} aria-label="打开配置清单">
              <span>{computed.parts.length + 1} 项 · {code}</span>
              <em>清单 ↗</em>
            </button>
            <p className="stage-hint stage-hint-desktop">拖动旋转 · 滚轮缩放 · 右键平移</p>
            <p className="stage-hint stage-hint-mobile">单指旋转 · 双指缩放</p>
          </div>

          <div className="stage-round-controls">
            <button type="button" className="round-control" onClick={() => cameraRef.current?.reset()} aria-label="重置视角" title="重置视角"><RotateCcw size={15} /></button>
            <button type="button" className={`round-control ${autoRotate ? 'is-active' : ''}`} onClick={() => setAutoRotate((value) => !value)} aria-label="自动旋转" aria-pressed={autoRotate} title="自动旋转"><Orbit size={16} /></button>
            <button type="button" className="round-control" onClick={() => (zen ? setZen(false) : enterZen())} aria-label={zen ? '退出沉浸预览' : '进入沉浸预览'} aria-pressed={zen} title={zen ? '退出沉浸预览 (Esc)' : '沉浸预览'}>
              {zen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>

          {zen && (
            <button type="button" className="zen-exit" onClick={() => setZen(false)}>退出沉浸预览 <kbd>Esc</kbd></button>
          )}
        </section>
      </div>
    </div>
  )
}
