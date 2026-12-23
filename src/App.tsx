import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import {
  FINISH_MAP,
  PART_MAP,
  type CategoryId,
  type CuratedBuild,
} from './data/catalog'
import {
  computeBuild,
  decodeCode,
  defaultState,
  encodeCode,
  getConflict,
  isOptionCompatible,
  normalizeSelection,
  randomBuildName,
  randomSelection,
  type BuildState,
  type SavedBuild,
  type Selection,
} from './lib/build'
import { captureStagePng, makePosterFromPng } from './lib/snapshot'
import { Builder } from './components/Builder'
import { ExportModal } from './components/ExportModal'
import { Header, type View } from './components/Header'
import { SavedModal } from './components/SavedModal'
import { SearchPalette } from './components/SearchPalette'
import { ShareModal } from './components/ShareModal'
import { SummarySheet } from './components/SummarySheet'
import { CatalogPage } from './pages/CatalogPage'
import { GalleryPage } from './pages/GalleryPage'
import { GuidePage } from './pages/GuidePage'
import { RealModelsPage } from './pages/RealModelsPage'

type Theme = 'light' | 'dark'
type ModalId = 'search' | 'export' | 'share' | 'saved' | null
type ToastTone = 'info' | 'success' | 'warning'

interface ToastState { id: number; message: string; tone: ToastTone }

const BUILD_KEY = 'tidekit.build.v1'
const SAVED_KEY = 'tidekit.saved.v1'
const THEME_KEY = 'tidekit.theme.v1'
const MAX_SAVED = 30
const MAX_HISTORY = 30

function autoNameForSelection(selection: Selection): string {
  const finish = FINISH_MAP[selection.finish]?.name ?? '潮汐'
  const barrelLength = PART_MAP[selection.barrel]?.metrics?.length ?? 14.5
  const guardLength = PART_MAP[selection.handguard]?.metrics?.length ?? 13
  let suffix = '漫游'
  if (selection.optic === 'op-scope' || barrelLength >= 16) suffix = '远航'
  else if (selection.magazine === 'mg-drum200') suffix = '重装'
  else if (guardLength <= 10) suffix = '轻影'
  else if (finish === '潮汐银' || finish === '深海黑') suffix = '巡航'
  return `${finish}${suffix}`.slice(0, 14)
}

function readInitialBuild(): { state: BuildState; fromCode: boolean } {
  try {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    if (code) {
      const selection = decodeCode(code)
      if (selection && !getConflict(selection)) {
        const requestedName = (params.get('name') ?? '').trim().slice(0, 14)
        return { state: { name: requestedName || autoNameForSelection(selection), selection }, fromCode: true }
      }
    }
  } catch { /* ignore malformed URL */ }

  try {
    const raw = window.localStorage.getItem(BUILD_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { name?: unknown; selection?: unknown }
      const selection = normalizeSelection(parsed.selection)
      if (selection && !getConflict(selection)) {
        const name = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 14) : '我的搭配'
        return { state: { name, selection }, fromCode: false }
      }
    }
  } catch { /* corrupted local build falls back */ }
  return { state: defaultState(), fromCode: false }
}

function readInitialSaved(): SavedBuild[] {
  try {
    const raw = window.localStorage.getItem(SAVED_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return []
      const candidate = entry as Partial<SavedBuild>
      const selection = normalizeSelection(candidate.selection)
      if (!selection || getConflict(selection)) return []
      if (typeof candidate.id !== 'string' || typeof candidate.savedAt !== 'number') return []
      const name = typeof candidate.name === 'string' && candidate.name.trim() ? candidate.name.slice(0, 14) : '未命名方案'
      const result: SavedBuild = { id: candidate.id, name, selection, savedAt: candidate.savedAt }
      if (typeof candidate.poster === 'string' && candidate.poster.startsWith('data:image/')) result.poster = candidate.poster
      return [result]
    }).slice(0, MAX_SAVED)
  } catch { return [] }
}

function readInitialTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch { /* ignore */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `saved-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export default function App() {
  const initialRef = useRef<{ state: BuildState; fromCode: boolean } | null>(null)
  if (!initialRef.current) initialRef.current = readInitialBuild()
  const initial = initialRef.current

  const [view, setView] = useState<View>(initial.fromCode ? 'builder' : 'models')
  const [build, setBuild] = useState<BuildState>(initial.state)
  const [past, setPast] = useState<BuildState[]>([])
  const [future, setFuture] = useState<BuildState[]>([])
  const [drawerCategory, setDrawerCategory] = useState<CategoryId | null>(null)
  const [exploded, setExploded] = useState(false)
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [saved, setSaved] = useState<SavedBuild[]>(readInitialSaved)
  const [theme, setTheme] = useState<Theme>(readInitialTheme)
  const [modal, setModal] = useState<ModalId>(null)
  const [toast, setToast] = useState<ToastState | null>(null)

  const toastIdRef = useRef(0)
  const initialToastShown = useRef(false)
  const pendingExportRef = useRef<number | null>(null)

  const computed = useMemo(() => computeBuild(build.selection), [build.selection])
  const currentCode = useMemo(() => encodeCode(build.selection), [build.selection])
  const isSaved = useMemo(() => saved.some((entry) => encodeCode(entry.selection) === currentCode), [saved, currentCode])
  const shareUrl = useMemo(() => {
    const url = new URL(`${window.location.origin}${window.location.pathname}`)
    url.searchParams.set('code', currentCode)
    if (build.name.trim()) url.searchParams.set('name', build.name.trim().slice(0, 14))
    return url.toString()
  }, [build.name, currentCode])

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    toastIdRef.current += 1
    const id = toastIdRef.current
    setToast({ id, message, tone })
  }, [])

  // Start the dismiss timer after the toast has actually committed. A heavy 3D
  // re-render can otherwise block the main thread long enough that the timer
  // fires before the toast ever gets painted.
  useEffect(() => {
    if (!toast) return
    const id = toast.id
    const timer = window.setTimeout(() => setToast((current) => (current?.id === id ? null : current)), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => () => {
    if (pendingExportRef.current) window.clearTimeout(pendingExportRef.current)
  }, [])

  useEffect(() => { try { window.localStorage.setItem(BUILD_KEY, JSON.stringify(build)) } catch { /* ignore */ } }, [build])
  useEffect(() => { try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(saved)) } catch { /* ignore */ } }, [saved])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { window.localStorage.setItem(THEME_KEY, theme) } catch { /* ignore */ }
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0f1014' : '#e3e5e0')
  }, [theme])

  useEffect(() => {
    if (!initial.fromCode || initialToastShown.current) return
    initialToastShown.current = true
    showToast('已载入分享的 3D 方案，可以继续自由搭配', 'success')
    window.history.replaceState(null, '', window.location.pathname)
  }, [initial.fromCode, showToast])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSummaryOpen(false)
        setModal('search')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const clearPendingExport = () => {
    if (pendingExportRef.current) {
      window.clearTimeout(pendingExportRef.current)
      pendingExportRef.current = null
    }
  }

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'auto' })

  const pushBuild = useCallback((next: BuildState) => {
    setPast((items) => [...items.slice(-(MAX_HISTORY - 1)), build])
    setFuture([])
    setBuild(next)
  }, [build])

  const undo = () => {
    if (!past.length) return
    const previous = past[past.length - 1]
    setPast(past.slice(0, -1))
    setFuture((items) => [build, ...items].slice(0, MAX_HISTORY))
    setBuild(previous)
  }

  const redo = () => {
    if (!future.length) return
    const next = future[0]
    setFuture(future.slice(1))
    setPast((items) => [...items.slice(-(MAX_HISTORY - 1)), build])
    setBuild(next)
  }

  const closeTransient = () => {
    clearPendingExport()
    setDrawerCategory(null)
    setExploded(false)
    setSummaryOpen(false)
    setModal(null)
  }

  const navigate = (next: View) => {
    closeTransient()
    setView(next)
    scrollToTop()
  }

  const openSearch = () => { setSummaryOpen(false); setModal('search') }
  const openSaved = () => { setSummaryOpen(false); setModal('saved') }

  const openSummary = () => { setModal(null); setSummaryOpen(true) }

  const openShare = () => {
    setSummaryOpen(false)
    setDrawerCategory(null)
    setExploded(false)
    if (view !== 'builder') setView('builder')
    setModal('share')
  }

  const openExport = () => {
    clearPendingExport()
    setSummaryOpen(false)
    const wasExploded = exploded
    const hadDrawer = drawerCategory !== null
    const wasOtherView = view !== 'builder'
    setDrawerCategory(null)
    setExploded(false)
    if (wasOtherView) setView('builder')
    let delay = 0
    if (wasOtherView) delay = 520
    else if (wasExploded) delay = 760
    else if (hadDrawer) delay = 300
    if (delay > 0) {
      pendingExportRef.current = window.setTimeout(() => { pendingExportRef.current = null; setModal('export') }, delay)
      if (wasOtherView || wasExploded) showToast('正在整理 3D 视角，马上生成方案图…', 'info')
    } else {
      setModal('export')
    }
  }

  const selectCategory = (category: CategoryId | null) => {
    setDrawerCategory(category)
    if (category) {
      setExploded(false)
      setSummaryOpen(false)
    }
  }

  const selectCategoryFromElsewhere = (category: CategoryId) => {
    setView('builder')
    setDrawerCategory(category)
    setExploded(false)
    setSummaryOpen(false)
    setModal(null)
    scrollToTop()
  }

  const applyOption = (optionId: string): boolean => {
    const finish = FINISH_MAP[optionId]
    const option = PART_MAP[optionId]
    const category: CategoryId | null = option?.category ?? (finish ? 'finish' : null)
    if (!category) return false
    const label = finish ? `${finish.name} 配色` : option?.name ?? '部件'
    const compat = option ? isOptionCompatible(category, optionId, build.selection) : { ok: true }
    if (!compat.ok) {
      showToast(`${label} 与当前搭配不兼容：${compat.reason ?? ''}`, 'warning')
      return false
    }
    if (build.selection[category] === optionId) return true
    pushBuild({ ...build, selection: { ...build.selection, [category]: optionId } })
    showToast(`已换上 ${label}`, 'success')
    return true
  }

  const applyFromSearch = (optionId: string) => {
    const finish = FINISH_MAP[optionId]
    const option = PART_MAP[optionId]
    const category: CategoryId | null = option?.category ?? (finish ? 'finish' : null)
    if (!category) return
    setView('builder')
    const compat = option ? isOptionCompatible(category, optionId, build.selection) : { ok: true }
    if (!compat.ok) {
      setDrawerCategory(category)
      setExploded(false)
      const label = finish ? `${finish.name} 配色` : option?.name ?? '部件'
      showToast(`${label} 与当前搭配不兼容，已打开相关类别：${compat.reason ?? ''}`, 'warning')
      return
    }
    if (build.selection[category] !== optionId) {
      pushBuild({ ...build, selection: { ...build.selection, [category]: optionId } })
      const label = finish ? `${finish.name} 配色` : option?.name ?? '部件'
      showToast(`已换上 ${label}`, 'success')
    }
    setDrawerCategory(null)
    setExploded(false)
    scrollToTop()
  }

  const randomize = () => {
    const selection = randomSelection(build.selection)
    const name = randomBuildName(build.name)
    if (getConflict(selection)) return
    pushBuild({ name, selection })
    setDrawerCategory(null)
    setExploded(false)
    showToast(`随机灵感已生成 · ${name}`, 'success')
  }

  const reset = () => {
    pushBuild(defaultState())
    setDrawerCategory(null)
    setExploded(false)
    showToast('已还原为默认方案「潮汐巡航」', 'info')
  }

  const rename = (name: string) => {
    const next = name.slice(0, 14)
    if (next === build.name) return
    setBuild({ ...build, name: next })
  }

  const makeSavedEntry = (state: BuildState, poster?: string): SavedBuild => {
    const entry: SavedBuild = { id: createId(), name: state.name.trim() || '未命名方案', selection: { ...state.selection }, savedAt: Date.now() }
    if (poster) entry.poster = poster
    return entry
  }

  const saveCurrent = async () => {
    if (isSaved) return false
    const poster = await makePosterFromPng(captureStagePng())
    const entry = makeSavedEntry(build, poster)
    setSaved((items) => [entry, ...items].slice(0, MAX_SAVED))
    showToast('已收藏到我的方案', 'success')
    return true
  }

  const toggleSaveCurrent = async () => {
    const code = encodeCode(build.selection)
    if (saved.some((entry) => encodeCode(entry.selection) === code)) {
      setSaved((items) => items.filter((entry) => encodeCode(entry.selection) !== code))
      showToast('已从我的方案中移除', 'info')
      return
    }
    await saveCurrent()
  }

  const loadCurated = (curated: CuratedBuild) => {
    pushBuild({ name: curated.name, selection: { ...curated.selection } })
    setView('builder')
    setDrawerCategory(null)
    setExploded(false)
    setSummaryOpen(false)
    setModal(null)
    scrollToTop()
    showToast(`已载入方案「${curated.name}」，继续自由改搭吧`, 'success')
  }

  const loadSaved = (entry: SavedBuild) => {
    pushBuild({ name: entry.name, selection: { ...entry.selection } })
    setView('builder')
    setDrawerCategory(null)
    setExploded(false)
    setSummaryOpen(false)
    setModal(null)
    scrollToTop()
    showToast(`已载入方案「${entry.name}」`, 'success')
  }

  const removeSaved = (id: string) => {
    setSaved((items) => items.filter((entry) => entry.id !== id))
    showToast('已删除这条收藏', 'info')
  }

  const loadCode = (input: string): boolean => {
    const selection = decodeCode(input)
    if (!selection || getConflict(selection)) return false
    pushBuild({ name: autoNameForSelection(selection), selection })
    setView('builder')
    setDrawerCategory(null)
    setExploded(false)
    setSummaryOpen(false)
    setModal(null)
    scrollToTop()
    showToast('已载入方案码中的 3D 搭配', 'success')
    return true
  }

  const startBuilding = () => {
    closeTransient()
    setView('builder')
    scrollToTop()
  }

  const toggleExploded = () => {
    clearPendingExport()
    const next = !exploded
    setExploded(next)
    if (next) { setDrawerCategory(null); setSummaryOpen(false) }
  }

  const closeSummary = () => setSummaryOpen(false)

  return (
    <>
      <Header
        view={view}
        onNavigate={navigate}
        onOpenSearch={openSearch}
        onOpenSaved={openSaved}
        savedCount={saved.length}
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === 'light' ? 'dark' : 'light'))}
      />

      {view === 'models' && <RealModelsPage onNavigate={navigate} />}

      {view === 'builder' && (
        <Builder
          build={build}
          computed={computed}
          drawerCategory={drawerCategory}
          exploded={exploded}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          isSaved={isSaved}
          onSelectCategory={selectCategory}
          onPickOption={applyOption}
          onRename={rename}
          onUndo={undo}
          onRedo={redo}
          onReset={reset}
          onRandom={randomize}
          onToggleExploded={toggleExploded}
          onOpenExport={openExport}
          onOpenShare={openShare}
          onOpenSummary={openSummary}
          onOpenSearch={openSearch}
          onToggleSave={toggleSaveCurrent}
          onBlocked={(message) => showToast(message, 'warning')}
        />
      )}

      {view === 'gallery' && <GalleryPage onLoadBuild={loadCurated} onNavigate={navigate} />}
      {view === 'catalog' && <CatalogPage currentSelection={build.selection} onPickCategory={selectCategoryFromElsewhere} onNavigate={navigate} />}
      {view === 'guide' && <GuidePage onStart={startBuilding} onNavigate={navigate} />}

      {modal === 'search' && (
        <SearchPalette
          build={build}
          onClose={() => setModal(null)}
          onOpenCategory={selectCategoryFromElsewhere}
          onApplyOption={applyFromSearch}
          onLoadCurated={loadCurated}
          onLoadCode={loadCode}
          onNavigate={navigate}
          onRandom={randomize}
          onReset={reset}
          onOpenSaved={() => setModal('saved')}
          onOpenExport={openExport}
        />
      )}

      {modal === 'export' && (
        <ExportModal
          build={build}
          computed={computed}
          code={currentCode}
          shareUrl={shareUrl}
          isSaved={isSaved}
          onClose={() => setModal(null)}
          onSave={saveCurrent}
          onToast={showToast}
        />
      )}

      {modal === 'share' && (
        <ShareModal
          build={build}
          computed={computed}
          code={currentCode}
          shareUrl={shareUrl}
          isSaved={isSaved}
          onClose={() => setModal(null)}
          onOpenExport={openExport}
          onToggleSave={toggleSaveCurrent}
          onToast={showToast}
        />
      )}

      {modal === 'saved' && (
        <SavedModal
          saved={saved}
          onClose={() => setModal(null)}
          onLoad={loadSaved}
          onDelete={removeSaved}
          onLoadCode={loadCode}
          onStartBuilding={startBuilding}
        />
      )}

      {summaryOpen && (
        <SummarySheet
          build={build}
          computed={computed}
          isSaved={isSaved}
          onClose={closeSummary}
          onSelectCategory={selectCategoryFromElsewhere}
          onOpenShare={openShare}
          onOpenExport={openExport}
          onToggleSave={toggleSaveCurrent}
        />
      )}

      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toast && (
          <div className={`toast-v2 toast-${toast.tone}`} role="status" key={toast.id}>
            <span>{toast.tone === 'success' ? <CheckCircle2 size={16} /> : toast.tone === 'warning' ? <TriangleAlert size={16} /> : <Info size={16} />}</span>
            <p>{toast.message}</p>
            <button type="button" onClick={() => setToast(null)} aria-label="关闭提示"><X size={13} /></button>
          </div>
        )}
      </div>
    </>
  )
}
