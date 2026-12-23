import type { View } from './Header'

interface SiteFooterProps {
  onNavigate: (view: View) => void
}

export function SiteFooter({ onNavigate }: SiteFooterProps) {
  return (
    <footer className="site-footer">
      <div className="site-footer-brand">
        <span className="footer-mark" aria-hidden="true">◒</span>
        <div>
          <strong>TIDEKIT <span>潮汐工坊</span></strong>
          <p>水弹枪 3D 模型与配件库 · 把每一件，搭成你的样子。</p>
        </div>
      </div>
      <nav className="site-footer-nav" aria-label="页脚导航">
        <button type="button" onClick={() => onNavigate('builder')}>搭配台</button>
        <button type="button" onClick={() => onNavigate('gallery')}>精选方案</button>
        <button type="button" onClick={() => onNavigate('catalog')}>配件库</button>
        <button type="button" onClick={() => onNavigate('guide')}>新手指南</button>
        <a href="/admin">商家后台</a>
      </nav>
      <p className="site-footer-legal">
        本平台为概念演示，不提供实物交易或动力改装；3D 模型来源与许可见模型库卡片与 CREDITS。<br />
        © 2026 TIDEKIT · 潮汐工坊 / 原创虚构配件 · 请遵守当地法律法规。
      </p>
    </footer>
  )
}
