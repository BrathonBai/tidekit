import {
  ArrowRight,
  Bookmark,
  Boxes,
  Check,
  Command,
  Info,
  MousePointerClick,
  Orbit,
  Palette,
  Ruler,
  Scissors,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import type { View } from '../components/Header'
import { SiteFooter } from '../components/SiteFooter'

interface GuidePageProps {
  onStart: () => void
  onNavigate: (view: View) => void
}

const STEPS = [
  {
    index: '01', kicker: 'PICK A STARTING POINT', title: '先选一个起点', icon: <Sparkles size={19} />,
    body: '从方案库载入一整套 3D 搭配，或直接用默认的「潮汐巡航」。第一套不必一步到位，先确定喜欢的色调和长短比例。',
    tip: '没有灵感时，按「随机搭配」生成一套兼容的新方案。',
  },
  {
    index: '02', kicker: 'BUILD THE CORE', title: '再定 3D 骨架', icon: <Boxes size={19} />,
    body: '从左边的类别栏选择机匣、护木、管组和枪托。整枪是实时渲染的 WebGL 3D 模型：拖动旋转、滚轮缩放、右键平移，随时换角度查看。',
    tip: '唯一的硬规则：管组必须比护木长至少 0.5″。',
  },
  {
    index: '03', kicker: 'MAKE IT YOURS', title: '最后调细节', icon: <Palette size={19} />,
    body: '握把、弹匣、瞄具、枪口、前握、战术灯与配色都可以自由尝试。也可以直接点击 3D 枪身上的任意部件来打开对应类别。',
    tip: '打开「详细信息」进入结构拆解：所有部件会沿 3D 轴展开，并带上可点击的标签。',
  },
]

const FAQS = [
  { q: '这是真正的 3D 模型吗？可以旋转吗？', a: '是。整枪由可交互的 WebGL 3D 几何体组成，不是预渲染图或 2D 插画。你可以在画布上拖动旋转、滚轮缩放、右键平移，也可以用左下角的方向控制盘逐步调整视角。右下角的「重置视角」会回到初始的 3/4 视角。' },
  { q: '哪些配件会互相影响？', a: '只有护木与管组之间存在长度约束：管组必须比护木长至少 0.5″。发生冲突时，对应卡片会自动带上锁，点击可查看原因；其余部件可以自由组合。' },
  { q: '「详细信息」和「结构拆解」是什么？', a: '它们会进入同一个拆解视图：10 个部件和配色层沿 3D 轴分离，标签直接锚定在 3D 场景里；旋转视角时标签也会跟着移动。点击标签或「配置清单」可以打开清单面板。' },
  { q: '我的方案保存在哪里？', a: '当前 3D 搭配会自动保存在当前浏览器；点「收藏」后，会连同这张 3D 渲染的缩略图一起存入「我的方案」。数据不会上传到服务器。换设备时，用分享链接或方案码可以还原。' },
  { q: '方案码和导出图分别包含什么？', a: '方案码形如 TK-00000000000-00，只记录 11 个维度的选择索引，不含个人信息。导出的 PNG 是 1600 × 1260 的 3D 配置单，内含水环背景上的当前 WebGL 渲染快照、规格与完整配件清单。' },
]

export function GuidePage({ onStart, onNavigate }: GuidePageProps) {
  return (
    <div className="page-v2 guide-v2">
      <div className="page-inner">
        <header className="page-head guide-head">
          <div className="page-head-copy">
            <span className="eyebrow"><Info size={12} /> FIELD GUIDE / 使用说明</span>
            <h1>三步，<br /><em>搭出你的第一套 3D 搭配。</em></h1>
            <p>不用背参数，也不用先成为专家。记住一条兼容规则，其余交给鼠标和好奇心——这是一台可以真正转动、拆开、重新组装的 3D 搭配台。</p>
            <div className="guide-head-actions">
              <button type="button" className="btn btn-primary" onClick={onStart}>打开 3D 搭配台 <ArrowRight size={15} /></button>
              <span><ShieldCheck size={14} /> 无需注册 · 自动保存 · 免费输出方案图</span>
            </div>
          </div>
          <div className="guide-route-card">
            <div className="guide-route-head"><span className="eyebrow">THE ROUTE</span><span>3 STEPS / 11 DIMENSIONS</span></div>
            <ol>
              <li><b>01</b><div><strong>选风格</strong><small>均衡 / 轻量 / 长距 / 紧凑</small></div><Check size={15} /></li>
              <li><b>02</b><div><strong>定骨架</strong><small>机匣 → 护木 → 管组 → 枪托</small></div><Check size={15} /></li>
              <li><b>03</b><div><strong>调细节</strong><small>瞄具 / 弹匣 / 握把 / 战术灯 / 配色</small></div><Check size={15} /></li>
              <li className="is-finish"><b>↗</b><div><strong>输出配置单</strong><small>3D 快照 PNG · 分享链接 · 方案码</small></div></li>
            </ol>
            <div className="guide-route-foot"><span>TX-01 / THREE.JS</span><span>10 PARTS + 1 FINISH</span><span>AUTOSAVE ON</span></div>
          </div>
        </header>

        <section className="guide-steps">
          <div className="section-title-row"><div><span className="eyebrow">HOW IT WORKS / 三步上手</span><h2>从空白，到一套完整 3D 搭配。</h2></div></div>
          <div className="guide-step-grid-v2">
            {STEPS.map((step) => (
              <article className="guide-step-v2" key={step.index}>
                <div className="guide-step-top"><span>{step.index}</span><i>{step.icon}</i></div>
                <span className="eyebrow">{step.kicker}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <div className="guide-step-tip"><b />{step.tip}</div>
              </article>
            ))}
          </div>
        </section>

        <section className="rule-block">
          <div className="rule-copy">
            <span className="eyebrow"><Ruler size={12} /> THE ONLY RULE / 唯一硬规则</span>
            <h2>管组要长过护木，<br />至少留出 <em>0.5″</em>。</h2>
            <p>护木包住管组，枪口接在管组前端。如果护木比管组还长，前端就会缩进去，也装不上枪口件。因此搭配台会提前锁住冲突的选项。</p>
            <div className="rule-formula"><span>管组长度</span><i>−</i><span>护木长度</span><i>≥</i><strong>0.5″</strong></div>
          </div>
          <div className="rule-demo">
            <div className="rule-demo-head"><span className="eyebrow">LENGTH CHECK</span><span><Check size={12} /> 兼容示例</span></div>
            <div className="rule-bar-row"><label>管组 14.5″</label><div><i className="barrel" style={{ width: '88%' }} /></div></div>
            <div className="rule-bar-row"><label>护木 13″</label><div><i className="guard" style={{ width: '70%' }} /></div></div>
            <div className="rule-demo-foot"><span>14.5″ − 13″ = <strong>1.5″</strong></span><span>≥ 0.5″ <Check size={15} /></span></div>
          </div>
        </section>

        <section className="guide-shortcuts-v2">
          <div className="section-title-row"><div><span className="eyebrow">TINY SHORTCUTS / 顺手操作</span><h2>几个让 3D 搭配更顺手的细节。</h2></div></div>
          <div className="shortcut-grid-v2">
            <div><i><Orbit size={18} /></i><div><strong>旋转、缩放与平移</strong><p>左键拖动旋转，滚轮缩放，右键拖动平移；手机端用单指旋转、双指缩放。</p></div></div>
            <div><i><MousePointerClick size={18} /></i><div><strong>点击枪身直接换件</strong><p>在 3D 模型上点击任意部件，会直接打开对应类别的配件抽屉；悬停可看到部件名称。</p></div></div>
            <div><i><Scissors size={18} /></i><div><strong>查看结构拆解</strong><p>按「详细信息」让每个部件沿 3D 位置拆开，并显示锚定在模型上的标签。</p></div></div>
            <div><i><Command size={18} /></i><div><strong>方案码与分享</strong><p>按 <kbd>⌘K</kbd> 搜索或粘贴方案码；<Bookmark size={13} /> 收藏会保存当前 3D 缩略图。</p></div></div>
          </div>
        </section>

        <section className="guide-faq-v2">
          <div className="section-title-row"><div><span className="eyebrow">GOOD TO KNOW / 常见问题</span><h2>搭之前，你可能还想知道。</h2></div></div>
          <div className="faq-list-v2">
            {FAQS.map((item, index) => (
              <details key={item.q} open={index === 0}>
                <summary><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.q}</strong><i>+</i></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="page-cta">
          <div><span className="eyebrow">READY WHEN YOU ARE</span><h2>看完了？现在去搭第一套。</h2></div>
          <p>打开 3D 搭配台，从默认的「潮汐巡航」开始，换上第一件护木——一套方案离你只差几次点击。</p>
          <button type="button" className="btn btn-primary" onClick={onStart}>开始 3D 搭配 <ArrowRight size={15} /></button>
        </section>
      </div>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  )
}
