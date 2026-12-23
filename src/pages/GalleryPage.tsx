import { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, Heart, Sparkles, TrendingUp } from 'lucide-react'
import { CURATED_BUILDS, type CuratedBuild } from '../data/catalog'
import { computeBuild, formatPrice } from '../lib/build'
import { schemeThumb } from '../lib/thumbs'
import type { View } from '../components/Header'
import { SiteFooter } from '../components/SiteFooter'

interface GalleryPageProps {
  onLoadBuild: (build: CuratedBuild) => void
  onNavigate: (view: View) => void
}

export function GalleryPage({ onLoadBuild, onNavigate }: GalleryPageProps) {
  const [sort, setSort] = useState<'editor' | 'popular'>('editor')

  const builds = useMemo(() => {
    const list = CURATED_BUILDS.map((curated) => ({ curated, computed: computeBuild(curated.selection) }))
    if (sort === 'popular') list.sort((a, b) => b.curated.likes - a.curated.likes)
    return list
  }, [sort])

  return (
    <div className="page-v2 gallery-v2">
      <div className="page-inner">
        <header className="page-head">
          <div className="page-head-copy">
            <span className="eyebrow"><Sparkles size={12} /> COMMUNITY / 方案库</span>
            <h1>整套方案，<br /><em>直接装进 3D 搭配台。</em></h1>
            <p>六套完整的 3D 搭配。喜欢哪一套，就整套载入，再从任意一件开始改成自己的。所有渲染都来自与搭配台相同的 WebGL 模型。</p>
          </div>
          <div className="page-head-side">
            <div className="head-stat">
              <strong>06</strong>
              <span>套完整 3D 方案<br />11 个搭配维度</span>
            </div>
            <div className="sort-seg" role="group" aria-label="排序方式">
              <button type="button" className={sort === 'editor' ? 'is-active' : ''} aria-pressed={sort === 'editor'} onClick={() => setSort('editor')}><Sparkles size={13} />编辑精选</button>
              <button type="button" className={sort === 'popular' ? 'is-active' : ''} aria-pressed={sort === 'popular'} onClick={() => setSort('popular')}><TrendingUp size={13} />人气排序</button>
            </div>
          </div>
        </header>

        <div className="scheme-grid">
          {builds.map(({ curated, computed }, index) => {
            const visualIndex = CURATED_BUILDS.findIndex((item) => item.id === curated.id)
            return (
              <article className={`scheme-card theme-${curated.theme}`} key={curated.id}>
                <div className="scheme-media">
                  <span className="scheme-kicker">{curated.kicker}</span>
                  <span className="scheme-number">{String(visualIndex + 1).padStart(2, '0')}</span>
                  <img src={schemeThumb(curated.id)} alt={`${curated.name} 3D 方案预览`} draggable={false} loading={index > 2 ? 'lazy' : 'eager'} />
                  <span className="scheme-media-foot">{computed.finish.en} / INTERACTIVE 3D</span>
                </div>
                <div className="scheme-body">
                  <div className="scheme-title-row">
                    <h2>{curated.name}</h2>
                    <span className="scheme-likes" title="收藏热度（演示数据）"><Heart size={13} fill="currentColor" />{curated.likes.toLocaleString('zh-CN')}</span>
                  </div>
                  <p>{curated.description}</p>
                  <div className="scheme-tags">{curated.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                  <div className="scheme-specs">
                    <div><span>参考价</span><strong>{formatPrice(computed.price)}</strong></div>
                    <div><span>整枪重量</span><strong>{(computed.weight / 1000).toFixed(2)} kg</strong></div>
                    <div><span>弹匣容量</span><strong>{computed.capacity} 发</strong></div>
                  </div>
                  <div className="scheme-card-foot">
                    <span className="scheme-author"><i>{curated.author.slice(0, 1)}</i>{curated.author}</span>
                    <button type="button" className="btn btn-dark scheme-load" onClick={() => onLoadBuild(curated)}>载入 3D 搭配台 <ArrowUpRight size={15} /></button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>

        <section className="page-cta">
          <div>
            <span className="eyebrow">YOUR TURN / 轮到你</span>
            <h2>不用从零开始，也可以随时推翻重来。</h2>
          </div>
          <p>选一套喜欢的方案载入 3D 搭配台，再从一件护木、一个瞄具开始，慢慢搭成自己的答案。</p>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('builder')}>自己搭一套 <ArrowRight size={15} /></button>
        </section>
      </div>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  )
}
