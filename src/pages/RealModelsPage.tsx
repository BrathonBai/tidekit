import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Boxes,
  Camera,
  ExternalLink,
  MousePointer2,
  RotateCw,
  Scissors,
  ShieldCheck,
} from 'lucide-react'
import { REAL_MODELS, type RealModelDef } from '../data/realModels'
import { RealModelCanvas, type RealCameraApi } from '../three/RealModelCanvas'
import type { View } from '../components/Header'

interface RealModelsPageProps {
  onNavigate: (view: View) => void
}

/**
 * The first real-asset vertical slice: three CC0 firearm bases, rendered from
 * their original GLB meshes (no procedural stand-ins), with source credits,
 * real component selection, isolation/elevation and an animated exploded view.
 */
export function RealModelsPage({ onNavigate }: RealModelsPageProps) {
  const [models, setModels] = useState<RealModelDef[]>(REAL_MODELS)
  const [modelId, setModelId] = useState<RealModelDef['id']>('m4a1')
  const [exploded, setExploded] = useState(false)
  const [autoRotate, setAutoRotate] = useState(false)
  const [activePart, setActivePart] = useState<string | null>(null)
  const cameraRef = useRef<RealCameraApi | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/api/models')
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: unknown) => {
        if (cancelled) return
        const remote = (payload as { models?: RealModelDef[] } | null)?.models
        if (!Array.isArray(remote)) return
        const byId = new Map(REAL_MODELS.map((item) => [item.id, item]))
        for (const item of remote) if (item && typeof item.id === 'string' && Array.isArray(item.parts)) byId.set(item.id, item)
        setModels([...byId.values()])
      })
      .catch(() => { /* static built-in library still works without the API */ })
    return () => { cancelled = true }
  }, [])

  const model = models.find((item) => item.id === modelId) ?? models[0]
  const active = useMemo(() => model?.parts.find((part) => part.id === activePart) ?? null, [activePart, model])
  const totalTris = useMemo(() => models.reduce((sum, item) => sum + (item.totalTris || 0), 0), [models])
  const maxGroups = useMemo(() => models.reduce((max, item) => Math.max(max, item.groupCount || item.parts?.length || 0), 0), [models])

  useEffect(() => {
    setActivePart(null)
    setExploded(false)
    setAutoRotate(false)
  }, [modelId])

  const pickModel = (id: RealModelDef['id']) => {
    if (id === modelId) return
    setModelId(id)
  }

  return (
    <div className="models-page">
      <div className="models-inner">
        <header className="models-head">
          <div className="models-head-copy">
            <span className="eyebrow"><Boxes size={12} /> REAL MODEL ARCHIVE / 真实模型库</span>
            <h1>真实的质感，<em>从真实模型开始。</em></h1>
            <p>不再用程序化块面拼枪。这里的底模来自公开素材库与后台导入：原始 GLB 网格、嵌入 PBR 贴图，后托、弹匣、枪管、瞄具都是真实的独立部件。先看见，再谈搭配。</p>
          </div>
          <div className="models-head-stats">
            <div><strong>{String(models.length).padStart(2, '0')}</strong><span>款真实底模<br />许可逐条标注</span></div>
            <div><strong>{totalTris.toLocaleString('en-US')}</strong><span>个三角面<br />原始 GLB</span></div>
            <div><strong>{String(maxGroups).padStart(2, '0')}</strong><span>组可拆部件<br />单把最多</span></div>
          </div>
        </header>

        <div className="models-layout">
          <aside className="models-side">
            <div className="models-side-head">
              <span className="eyebrow">MODEL LIST / 底模</span>
              <span>{models.length} 款</span>
            </div>
            <div className="models-list">
              {models.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className={`models-list-item ${item.id === modelId ? 'is-active' : ''}`}
                  onClick={() => pickModel(item.id)}
                  aria-pressed={item.id === modelId}
                >
                  <span className="models-list-index">0{index + 1}</span>
                  <span className="models-list-copy">
                    <strong>{item.name}</strong>
                    <small>{item.eyebrow}</small>
                    <em>{item.totalTris.toLocaleString('en-US')} tris · {item.lengthMm ? `${item.lengthMm} mm` : '尺寸未定'}</em>
                  </span>
                  <ArrowUpRight size={15} />
                </button>
              ))}
            </div>
            <div className="models-side-note">
              <span className="models-license"><ShieldCheck size={12} /> SOURCE / LICENSE</span>
              <p>内置三款均为 CC0 1.0；后台导入的模型按登记的许可与来源展示。作者、来源与许可保留在每把模型的卡片里。</p>
              <button type="button" className="models-side-cta" onClick={() => onNavigate('builder')}>
                回到 3D 搭配台 <ArrowUpRight size={13} />
              </button>
            </div>
          </aside>

          <section className="models-stage">
            <div className="models-stage-top">
              <div className="models-stage-title">
                <span className="eyebrow">REAL ASSET / {model.eyebrow}</span>
                <h2>{model.fullName}<small>{model.lengthMm ? `${model.lengthMm} mm` : 'GLB'}</small></h2>
              </div>
              <div className="models-stage-chips">
                <span><ShieldCheck size={12} /> {model.license || '许可待确认'}</span>
                <span>GLB · PBR</span>
                <span>WEBGL</span>
              </div>
            </div>

            <div className="models-canvas-clip">
              <div className="models-ring ring-a" aria-hidden="true" />
              <div className="models-ring ring-b" aria-hidden="true" />
              <RealModelCanvas
                key={model.id}
                model={model}
                exploded={exploded}
                activePart={activePart}
                cameraRef={cameraRef}
                autoRotate={autoRotate}
                onSelectPart={(id) => setActivePart((current) => (current === id ? null : id))}
              />
            </div>

            <div className="models-stage-badge">
              {active ? (
                <><i />当前：{active.label}<small>{active.en}</small></>
              ) : (
                <><i />点击枪身部件或右侧列表</>
              )}
            </div>

            <div className="models-stage-foot">
              <p className="models-hint"><MousePointer2 size={12} /> 拖动旋转 · 滚轮缩放 · 右键平移</p>
              <div className="models-controls" role="group" aria-label="模型视图控制">
                <button type="button" onClick={() => cameraRef.current?.reset()}>
                  <Camera size={14} /> 重置视角
                </button>
                <button
                  type="button"
                  className={autoRotate ? 'is-active' : ''}
                  aria-pressed={autoRotate}
                  onClick={() => setAutoRotate((value) => !value)}
                >
                  <RotateCw size={14} /> 自动旋转
                </button>
                <button
                  type="button"
                  className={exploded ? 'is-active' : ''}
                  aria-pressed={exploded}
                  onClick={() => setExploded((value) => !value)}
                >
                  <Scissors size={14} /> {exploded ? '合拢部件' : '拆解部件'}
                </button>
              </div>
            </div>
          </section>

          <aside className="models-parts">
            <div className="models-parts-head">
              <span className="eyebrow">COMPONENTS / 结构</span>
              <span>{model.groupCount} 组 · {model.totalTris.toLocaleString('en-US')} 面</span>
            </div>
            <h2>真实部件</h2>
            <p className="models-parts-lead">模型里原本就拆好的网格。点 3D 枪身或下面的列表高亮；点「拆解部件」看它们的模块关系。</p>
            <div className="models-part-list">
              {model.parts.map((part, index) => (
                <button
                  key={part.id}
                  type="button"
                  className={`models-part-row ${activePart === part.id ? 'is-active' : ''}`}
                  onClick={() => setActivePart((current) => (current === part.id ? null : part.id))}
                  aria-pressed={activePart === part.id}
                >
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <span>
                    <strong>{part.label}</strong>
                    <small>{part.en} · {part.tri.toLocaleString('en-US')} tris</small>
                  </span>
                  <i />
                </button>
              ))}
            </div>
            <div className="models-source">
              <div className="models-source-row">
                <strong>{model.credit}</strong>
                <span>{model.license}</span>
              </div>
              <p>{model.note}</p>
              {model.sourceUrl ? (
                <a href={model.sourceUrl} target="_blank" rel="noreferrer">
                  {model.sourceLabel} <ExternalLink size={11} />
                </a>
              ) : (
                <span className="models-source-link">{model.sourceLabel || '来源待补充'}</span>
              )}
              <small>GLB 转换：{model.via}</small>
            </div>
          </aside>
        </div>

        <footer className="models-footnote">
          <span>STEP 01 / 真实底模</span>
          <span>下一步：把这些底模拆成可替换的配件库，替换程序化 3D 配件</span>
          <span>真实底模 · 来源与许可逐条标注</span>
          <a href="/admin">商家后台 / ADMIN ↗</a>
        </footer>
      </div>
    </div>
  )
}
