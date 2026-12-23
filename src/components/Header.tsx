import { useEffect, useState } from 'react'
import { Bookmark, Menu, Moon, Search, Sun, X } from 'lucide-react'

export type View = 'builder' | 'models' | 'gallery' | 'catalog' | 'guide'

interface HeaderProps {
  view: View
  onNavigate: (view: View) => void
  onOpenSearch: () => void
  onOpenSaved: () => void
  savedCount: number
  theme: 'light' | 'dark'
  onToggleTheme: () => void
}

const NAV: { id: View; label: string; note: string }[] = [
  { id: 'models', label: '真实模型库', note: 'CC0 3D 素材' },
  { id: 'builder', label: '3D 搭配台', note: '实时装配' },
  { id: 'gallery', label: '方案库', note: '精选搭配' },
  { id: 'catalog', label: '配件库', note: '全部配件' },
  { id: 'guide', label: '使用说明', note: '三步上手' },
]

function BrandGlyph() {
  return (
    <svg className="brand-glyph" viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="currentColor" />
      <path d="M18 6.8c4.7 5.8 8.5 10.2 8.5 15.2a8.5 8.5 0 0 1-17 0c0-5 3.8-9.4 8.5-15.2Z" fill="var(--accent)" />
      <path d="M13.5 21.2c0 3.4 2.2 5.3 5 5.3" fill="none" stroke="#0b0e14" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="22.7" cy="14.9" r="1.9" fill="var(--lime)" />
    </svg>
  )
}

export function Header({ view, onNavigate, onOpenSearch, onOpenSaved, savedCount, theme, onToggleTheme }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const shortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'

  useEffect(() => { setMenuOpen(false) }, [view])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const go = (next: View) => {
    setMenuOpen(false)
    onNavigate(next)
  }

  return (
    <header className="app-header">
      <button className="brand" type="button" onClick={() => go('models')} aria-label="TIDEKIT 潮汐工坊 · 返回真实模型库">
        <BrandGlyph />
        <span className="brand-word">TIDEKIT</span>
        <span className="brand-cn">潮汐工坊</span>
      </button>

      <nav className="header-nav" aria-label="主导航">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            className={view === item.id ? 'is-active' : ''}
            aria-current={view === item.id ? 'page' : undefined}
            onClick={() => go(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="header-right">
        <button className="header-search" type="button" onClick={onOpenSearch} aria-label="搜索配件、方案或粘贴方案码">
          <Search size={15} strokeWidth={2.1} />
          <span className="header-search-text">搜索配件或方案码</span>
          <kbd>{shortcut}</kbd>
        </button>
        <button className="header-icon header-saved" type="button" onClick={onOpenSaved} aria-label={`我的方案，已收藏 ${savedCount} 套`}>
          <Bookmark size={16} strokeWidth={2} />
          <span className="header-saved-text">我的方案</span>
          {savedCount > 0 && <i>{savedCount > 99 ? '99+' : savedCount}</i>}
        </button>
        <button className="header-icon theme-toggle" type="button" onClick={onToggleTheme} aria-label={theme === 'light' ? '切换到深色模式' : '切换到浅色模式'} title={theme === 'light' ? '深色模式' : '浅色模式'}>
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
        <button className="header-icon menu-trigger" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? '关闭菜单' : '打开菜单'} aria-expanded={menuOpen}>
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {menuOpen && (
        <>
          <button className="mobile-menu-backdrop" type="button" tabIndex={-1} aria-label="关闭菜单" onClick={() => setMenuOpen(false)} />
          <div className="mobile-menu" role="dialog" aria-modal="true" aria-label="导航菜单">
            <span className="eyebrow">EXPLORE / 探索</span>
            <nav className="mobile-menu-nav">
              {NAV.map((item) => (
                <button key={item.id} type="button" className={view === item.id ? 'is-active' : ''} onClick={() => go(item.id)}>
                  <span>{item.label}</span>
                  <small>{item.note}</small>
                </button>
              ))}
            </nav>
            <button className="mobile-menu-search" type="button" onClick={() => { setMenuOpen(false); onOpenSearch() }}>
              <Search size={16} />
              <span>搜索配件、方案或方案码</span>
              <kbd>{shortcut}</kbd>
            </button>
          </div>
        </>
      )}
    </header>
  )
}
