import {
  Component,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Database,
  ExternalLink,
  History,
  Layers,
  LoaderCircle,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { REAL_MODELS } from '../data/realModels'
import { ModelPreviewCanvas } from '../three/ModelPreviewCanvas'
import {
  apiRequest,
  formatBytes,
  formatMoney,
  formatTime,
  todayString,
  type AdminModel,
  type AdminState,
  type AdminSummary,
  type Inbound,
  type LedgerEntry,
  type Product,
  type ProductStatus,
} from '../lib/adminTypes'

type TabId = 'products' | 'inbound' | 'models'
type ToastTone = 'info' | 'success' | 'warning'

interface ToastMessage { id: number; message: string; tone: ToastTone }

const FALLBACK_CATEGORIES = ['整枪', '机匣', '护木', '枪管', '枪托', '握把', '弹匣', '瞄具', '枪口', '前握', '战术灯', '配色', '其他']
const TABS: { id: TabId; label: string; note: string; icon: ReactNode }[] = [
  { id: 'products', label: '商品库', note: 'SKU · 价格 · 库存', icon: <Database size={16} /> },
  { id: 'inbound', label: '入库登记', note: '采购入库 · 库存流水', icon: <ClipboardList size={16} /> },
  { id: 'models', label: '模型导入', note: '多格式转换 · 3D 预览', icon: <Boxes size={16} /> },
]

function getMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function initialTab(): TabId {
  const tab = new URLSearchParams(window.location.search).get('tab')
  return tab === 'inbound' || tab === 'models' ? tab : 'products'
}

function inputValue(value: string | number | undefined | null): string {
  return value == null ? '' : String(value)
}

class PreviewBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidUpdate(previous: { resetKey?: string }) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false })
  }
  render() {
    if (this.state.failed) {
      return <div className="admin-preview-failed"><AlertTriangle size={18} /><strong>3D 预览加载失败</strong><small>请确认转换后的 GLB 可以正常解析，或重新上传尝试。</small></div>
    }
    return this.props.children
  }
}

function Drawer({ title, eyebrow, onClose, children, footer }: { title: string; eyebrow: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  return (
    <div className="admin-drawer-layer" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="admin-drawer-backdrop" aria-label="关闭弹窗" onClick={onClose} />
      <aside className="admin-drawer">
        <header className="admin-drawer-head">
          <div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>
          <button type="button" className="icon-btn ghost" onClick={onClose} aria-label="关闭弹窗"><X size={18} /></button>
        </header>
        <div className="admin-drawer-scroll">{children}</div>
        <footer className="admin-drawer-foot">{footer}</footer>
      </aside>
    </div>
  )
}

function StatCards({ summary }: { summary: AdminSummary }) {
  return (
    <div className="admin-stats">
      <div className="admin-stat"><span className="eyebrow">SKU / 商品</span><strong>{summary.skuCount}</strong><small>在册商品数</small></div>
      <div className="admin-stat"><span className="eyebrow">ON HAND / 库存</span><strong>{summary.totalStock}<em>件</em></strong><small>可用 {summary.availableStock} · 占用 {summary.totalReserved}</small></div>
      <div className="admin-stat"><span className="eyebrow">INVENTORY VALUE</span><strong>{formatMoney(summary.inventoryValue)}</strong><small>按最新采购成本估算</small></div>
      <div className={`admin-stat ${summary.lowStockCount ? 'is-warn' : ''}`}><span className="eyebrow">LOW STOCK / 预警</span><strong>{summary.lowStockCount}<em>项</em></strong><small>{summary.lowStockCount ? '库存已到预警线或以下' : '所有商品库存充足'}</small></div>
      <div className="admin-stat"><span className="eyebrow">MODEL LIBRARY / 模型</span><strong>{summary.publishedModels ?? 0}<em>/ {summary.modelCount ?? 0}</em></strong><small>已发布 / 已导入模型</small></div>
    </div>
  )
}

// ─────────────────────────────── Products tab ───────────────────────────────
interface ProductForm {
  sku: string
  name: string
  category: string
  platform: string
  spec: string
  unit: string
  cost: string
  price: string
  minStock: string
  location: string
  supplier: string
  modelId: string
  status: ProductStatus
  note: string
  initialStock: string
}

function emptyProductForm(categories: string[]): ProductForm {
  return { sku: '', name: '', category: categories[0] || '其他', platform: '', spec: '', unit: '件', cost: '0', price: '0', minStock: '0', location: '', supplier: '', modelId: '', status: 'active', note: '', initialStock: '0' }
}

function productToForm(product: Product): ProductForm {
  return {
    sku: product.sku, name: product.name, category: product.category, platform: product.platform || '', spec: product.spec || '',
    unit: product.unit || '件', cost: inputValue(product.cost), price: inputValue(product.price), minStock: inputValue(product.minStock),
    location: product.location || '', supplier: product.supplier || '', modelId: product.modelId || '', status: product.status,
    note: product.note || '', initialStock: '0',
  }
}

interface ProductsTabProps {
  state: AdminState
  reload: () => Promise<void>
  notify: (message: string, tone?: ToastTone) => void
  onGoInbound: (productId: string | null) => void
}

function ProductsTab({ state, reload, notify, onGoInbound }: ProductsTabProps) {
  const categories = state.categories?.length ? state.categories : FALLBACK_CATEGORIES
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState<'all' | ProductStatus>('all')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState<ProductForm>(() => emptyProductForm(categories))
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const modelChoices = useMemo(() => [
    ...REAL_MODELS.map((model) => ({ id: model.id, name: model.name, file: model.file, builtin: true })),
    ...state.models.filter((model) => model.status === 'published').map((model) => ({ id: model.id, name: model.name, file: model.file, builtin: false })),
  ], [state.models])

  const modelLabel = (modelId: string) => modelChoices.find((model) => model.id === modelId)?.name || (modelId ? '模型已不可用' : '未关联')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.products.filter((product) => {
      if (category !== 'all' && product.category !== category) return false
      if (status !== 'all' && product.status !== status) return false
      if (!q) return true
      return [product.sku, product.name, product.spec, product.platform, product.supplier, product.location].some((value) => value.toLowerCase().includes(q))
    })
  }, [state.products, query, category, status])

  const openCreate = () => {
    setEditing(null); setForm(emptyProductForm(categories)); setFormError(''); setDrawerOpen(true)
  }
  const openEdit = (product: Product) => {
    setEditing(product); setForm(productToForm(product)); setFormError(''); setDrawerOpen(true)
  }
  const set = (field: keyof ProductForm) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true); setFormError('')
    try {
      const chosen = modelChoices.find((model) => model.id === form.modelId)
      const body = {
        ...form,
        cost: Number(form.cost) || 0, price: Number(form.price) || 0, minStock: Math.max(0, Math.round(Number(form.minStock) || 0)),
        initialStock: editing ? undefined : Math.max(0, Math.round(Number(form.initialStock) || 0)),
        modelUrl: chosen?.file || '',
      }
      if (editing) await apiRequest(`/api/admin/products/${editing.id}`, { method: 'PATCH', body: JSON.stringify(body) })
      else await apiRequest('/api/admin/products', { method: 'POST', body: JSON.stringify(body) })
      await reload()
      setDrawerOpen(false)
      notify(editing ? `商品 ${body.sku} 已更新` : `商品 ${body.sku} 已登记`)
    } catch (error) { setFormError(getMessage(error)) } finally { setSaving(false) }
  }

  const empty = state.products.length === 0

  return (
    <section className="admin-tab-section">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">PRODUCT MASTER / 商品主数据</span>
          <h1>商品库 <small>SKU</small></h1>
          <p>每个 SKU 都有成本、参考价、库存与库位。3D 模型只是商品的一个属性——有模型的 SKU 才会出现在前台的 3D 搭配与展示里。</p>
        </div>
        <button type="button" className="btn btn-primary admin-head-action" onClick={openCreate}><Plus size={15} /> 登记新商品</button>
      </div>

      <div className="admin-toolbar">
        <label className="admin-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 SKU、名称、规格、供应商…" aria-label="搜索商品" /></label>
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="按分类筛选">
          <option value="all">全部分类</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value as 'all' | ProductStatus)} aria-label="按状态筛选">
          <option value="all">全部状态</option><option value="active">在售</option><option value="draft">草稿</option><option value="archived">已归档</option>
        </select>
        <span className="admin-count">{filtered.length} / {state.products.length} 个 SKU</span>
      </div>

      {empty ? (
        <div className="admin-empty admin-empty-large">
          <span className="empty-orbit"><PackagePlus size={22} /></span>
          <strong>先登记第一件商品</strong>
          <p>做个 SKU，填好采购成本与参考价，再去「入库登记」把货入到库里。已有 3D 模型的话，可以在商品表单里直接关联。</p>
          <button type="button" className="btn btn-primary" onClick={openCreate}><Plus size={15} /> 登记新商品</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="admin-empty"><strong>没有匹配的商品</strong><p>换一个关键词或筛选条件试试。</p><button type="button" className="btn btn-outline" onClick={() => { setQuery(''); setCategory('all'); setStatus('all') }}>清除筛选</button></div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table admin-products-table">
            <thead><tr><th>SKU</th><th>商品</th><th>分类 / 平台</th><th>库存</th><th>成本 / 参考价</th><th>3D 模型</th><th /></tr></thead>
            <tbody>
              {filtered.map((product) => {
                const low = product.status === 'active' && product.stock <= product.minStock
                return (
                  <tr key={product.id}>
                    <td><code className="admin-sku">{product.sku}</code><span className={`admin-status-pill is-${product.status}`}>{product.status === 'active' ? '在售' : product.status === 'draft' ? '草稿' : '已归档'}</span></td>
                    <td><div className="admin-product-copy"><strong>{product.name}</strong><small>{product.spec || '未填写规格'}</small></div></td>
                    <td><div className="admin-product-copy"><span>{product.category}</span><small>{product.platform || '平台未填'} · {product.location || '库位未填'}</small></div></td>
                    <td><div className="admin-stock-cell"><strong className={low ? 'is-low' : ''}>{product.stock} <small>{product.unit || '件'}</small></strong><small>{low ? `低于预警线 ${product.minStock}` : `预警 ${product.minStock} · 占用 ${product.reserved}`}</small></div></td>
                    <td><div className="admin-price-cell"><strong>{formatMoney(product.price)}</strong><small>成本 {formatMoney(product.cost)}</small></div></td>
                    <td><span className={`admin-model-link ${product.modelId ? '' : 'is-empty'}`}>{modelLabel(product.modelId)}</span></td>
                    <td><div className="admin-row-actions"><button type="button" className="admin-mini-btn" onClick={() => openEdit(product)}><Pencil size={12} /> 编辑</button><button type="button" className="admin-mini-btn" disabled={product.status === 'archived'} onClick={() => onGoInbound(product.id)}><PackagePlus size={12} /> 入库</button></div></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {drawerOpen && (
        <Drawer
          title={editing ? `编辑商品 · ${editing.sku}` : '登记新商品'}
          eyebrow={editing ? 'EDIT PRODUCT / 修改 SKU' : 'NEW PRODUCT / 新建 SKU'}
          onClose={() => setDrawerOpen(false)}
          footer={<><button type="button" className="btn btn-outline" onClick={() => setDrawerOpen(false)}>取消</button><button type="submit" form="product-form" className="btn btn-primary" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />} {editing ? '保存修改' : '登记商品'}</button></>}
        >
          <form id="product-form" className="admin-form" onSubmit={save}>
            {formError && <div className="admin-form-error" role="alert"><AlertTriangle size={14} /> {formError}</div>}
            <div className="admin-form-grid">
              <label className="admin-field"><span>SKU <em>*</em></span><input className="admin-input mono" value={form.sku} onChange={set('sku')} placeholder="例如 AR-STK-001" autoFocus /></label>
              <label className="admin-field"><span>商品名称 <em>*</em></span><input className="admin-input" value={form.name} onChange={set('name')} placeholder="例如 M4A1 战术后托" /></label>
              <label className="admin-field"><span>分类</span><select className="admin-input" value={form.category} onChange={set('category')}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label className="admin-field"><span>适配平台</span><input className="admin-input" value={form.platform} onChange={set('platform')} placeholder="例如 AR / M4 平台" /></label>
              <label className="admin-field wide"><span>规格</span><input className="admin-input" value={form.spec} onChange={set('spec')} placeholder="材质、尺寸、接口或其它关键规格" /></label>
              <label className="admin-field"><span>单位</span><input className="admin-input" value={form.unit} onChange={set('unit')} placeholder="件 / 套 / 个" /></label>
              <label className="admin-field"><span>状态</span><select className="admin-input" value={form.status} onChange={set('status')}><option value="active">在售</option><option value="draft">草稿</option><option value="archived">已归档</option></select></label>
              <label className="admin-field"><span>采购成本（元）</span><input className="admin-input" inputMode="decimal" value={form.cost} onChange={set('cost')} /></label>
              <label className="admin-field"><span>对外参考价（元）</span><input className="admin-input" inputMode="decimal" value={form.price} onChange={set('price')} /></label>
              <label className="admin-field"><span>低库存预警</span><input className="admin-input" inputMode="numeric" value={form.minStock} onChange={set('minStock')} /></label>
              {!editing && <label className="admin-field"><span>期初库存</span><input className="admin-input" inputMode="numeric" value={form.initialStock} onChange={set('initialStock')} /><small>用入库登记入库更推荐；这里只用于期初盘点。</small></label>}
              <label className="admin-field"><span>库位</span><input className="admin-input" value={form.location} onChange={set('location')} placeholder="例如 A-02-03" /></label>
              <label className="admin-field"><span>默认供应商</span><input className="admin-input" value={form.supplier} onChange={set('supplier')} /></label>
              <label className="admin-field wide"><span>关联 3D 模型</span><select className="admin-input" value={form.modelId} onChange={set('modelId')}><option value="">不关联模型</option>{modelChoices.map((model) => <option key={model.id} value={model.id}>{model.builtin ? '内置 · ' : '导入 · '}{model.name}</option>)}</select><small>前台会展示「已发布」的关联模型；后台导入的模型需先发布。</small></label>
              <label className="admin-field wide"><span>备注</span><textarea className="admin-input" rows={3} value={form.note} onChange={set('note')} /></label>
            </div>
            <div className="admin-form-hint"><ShieldCheck size={13} /> 库存数量请通过「入库登记」变更，保留完整流水；商品编辑只维护主数据。</div>
          </form>
        </Drawer>
      )}
    </section>
  )
}

// ─────────────────────────────── Inbound tab ───────────────────────────────
interface LineDraft { key: string; productId: string; quantity: string; unitCost: string }
let lineSequence = 0

function makeLineDraft(productId = '', product?: Product): LineDraft {
  lineSequence += 1
  return { key: `line-${lineSequence}`, productId, quantity: '1', unitCost: product ? String(product.cost) : '' }
}

interface InboundTabProps {
  state: AdminState
  reload: () => Promise<void>
  notify: (message: string, tone?: ToastTone) => void
  prefillProductId: string | null
  clearPrefill: () => void
  onGoProducts: () => void
}

function InboundTab({ state, reload, notify, prefillProductId, clearPrefill, onGoProducts }: InboundTabProps) {
  const activeProducts = useMemo(() => state.products.filter((product) => product.status !== 'archived'), [state.products])
  const [date, setDate] = useState(todayString())
  const [supplier, setSupplier] = useState(state.inbounds[0]?.supplier || state.products[0]?.supplier || '')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<LineDraft[]>(() => [makeLineDraft(prefillProductId || '', activeProducts.find((product) => product.id === prefillProductId))])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<Inbound | null>(null)

  useEffect(() => {
    if (!prefillProductId) return
    const product = state.products.find((item) => item.id === prefillProductId)
    if (product) setLines([makeLineDraft(product.id, product)])
    clearPrefill()
  }, [prefillProductId, state.products, clearPrefill])

  const suppliers = useMemo(() => [...new Set([...state.inbounds.map((item) => item.supplier), ...state.products.map((item) => item.supplier)].filter(Boolean))], [state.inbounds, state.products])
  const totals = useMemo(() => lines.filter((line) => line.productId).reduce((acc, line) => {
    const qty = Number(line.quantity) || 0
    const cost = Number(line.unitCost) || 0
    acc.qty += qty; acc.cost += qty * cost
    return acc
  }, { qty: 0, cost: 0 }), [lines])

  const updateLine = (key: string, patch: Partial<LineDraft>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))
  const chooseProduct = (key: string, productId: string) => {
    const product = state.products.find((item) => item.id === productId)
    updateLine(key, { productId, unitCost: product ? String(product.cost) : '' })
  }
  const addLine = () => setLines((current) => [...current, makeLineDraft()])
  const removeLine = (key: string) => setLines((current) => (current.length === 1 ? [makeLineDraft()] : current.filter((line) => line.key !== key)))

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('')
    if (!supplier.trim()) { setError('请填写供应商'); return }
    if (!lines.some((line) => line.productId)) { setError('请至少选择一件商品'); return }
    const payload = {
      date, supplier: supplier.trim(), note: note.trim(),
      lines: lines.filter((line) => line.productId).map((line) => ({ productId: line.productId, quantity: Number(line.quantity) || 0, unitCost: Number(line.unitCost) || 0 })),
    }
    setSaving(true)
    try {
      const data = await apiRequest<{ inbound: Inbound }>('/api/admin/inbounds', { method: 'POST', body: JSON.stringify(payload) })
      setLastSaved(data.inbound); setNote(''); setLines([makeLineDraft()])
      await reload()
      notify(`入库成功 · ${data.inbound.number}`)
    } catch (error) { setError(getMessage(error)) } finally { setSaving(false) }
  }

  if (!state.products.length) {
    return (
      <section className="admin-tab-section">
        <div className="admin-page-head"><div><span className="eyebrow">STOCK INBOUND / 库存入库</span><h1>入库登记</h1><p>把采购到货的商品按 SKU 入库；确认入库后库存与流水都会自动更新。</p></div></div>
        <div className="admin-empty admin-empty-large"><span className="empty-orbit"><ClipboardList size={22} /></span><strong>还没有可入库的商品</strong><p>先在商品库登记 SKU，再回来录入采购入库单。</p><button type="button" className="btn btn-primary" onClick={onGoProducts}>去登记商品 <ChevronRight size={15} /></button></div>
      </section>
    )
  }

  return (
    <section className="admin-tab-section">
      <div className="admin-page-head">
        <div><span className="eyebrow">STOCK INBOUND / 库存入库</span><h1>入库登记 <small>INBOUND</small></h1><p>按进货单录入到货数量与采购单价；确认后库存增加、成本价更新，并留下可追溯的库存流水。</p></div>
      </div>

      <div className="admin-inbound-grid">
        <form className="admin-card admin-inbound-form" onSubmit={submit}>
          <div className="admin-card-head"><div><span className="eyebrow">NEW RECEIPT</span><h2>新建入库单</h2></div><span className="admin-doc-mark">INBOUND</span></div>
          {error && <div className="admin-form-error" role="alert"><AlertTriangle size={14} /> {error}</div>}
          <div className="admin-form-grid">
            <label className="admin-field"><span>入库日期</span><input className="admin-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
            <label className="admin-field"><span>供应商 <em>*</em></span><input className="admin-input" list="admin-suppliers" value={supplier} onChange={(event) => setSupplier(event.target.value)} placeholder="供应商 / 档口 / 采购批次" /><datalist id="admin-suppliers">{suppliers.map((item) => <option key={item} value={item} />)}</datalist></label>
            <label className="admin-field wide"><span>备注</span><input className="admin-input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="快递单号、批次、颜色等（可选）" /></label>
          </div>

          <div className="admin-lines">
            <div className="admin-lines-head"><span>入库明细</span><button type="button" className="admin-mini-btn" onClick={addLine}><Plus size={12} /> 加一行</button></div>
            {lines.map((line, index) => {
              const subtotal = (Number(line.quantity) || 0) * (Number(line.unitCost) || 0)
              return (
                <div className="admin-line-row" key={line.key}>
                  <span className="admin-line-num">{String(index + 1).padStart(2, '0')}</span>
                  <label><span>商品 SKU</span><select value={line.productId} onChange={(event) => chooseProduct(line.key, event.target.value)}><option value="">选择商品…</option>{activeProducts.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name}（现有 {product.stock}）</option>)}</select></label>
                  <label className="admin-line-qty"><span>数量</span><input inputMode="numeric" value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} /></label>
                  <label className="admin-line-cost"><span>采购单价</span><input inputMode="decimal" value={line.unitCost} onChange={(event) => updateLine(line.key, { unitCost: event.target.value })} /></label>
                  <div className="admin-line-sub"><span>小计</span><strong>{formatMoney(subtotal)}</strong></div>
                  <button type="button" className="admin-line-remove" onClick={() => removeLine(line.key)} aria-label={`移除第 ${index + 1} 行`}><X size={14} /></button>
                </div>
              )
            })}
          </div>

          <div className="admin-inbound-total"><span>合计 <strong>{totals.qty}</strong> 件</span><strong>{formatMoney(totals.cost)}</strong></div>
          <div className="admin-inbound-actions">
            {lastSaved && <div className="admin-success-inline"><CheckCircle2 size={15} /><span>已入库 <strong>{lastSaved.number}</strong> · {lastSaved.totalQty} 件 · {formatMoney(lastSaved.totalCost)}</span></div>}
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? <LoaderCircle size={15} className="spin" /> : <ClipboardList size={15} />} 确认入库</button>
          </div>
        </form>

        <aside className="admin-card admin-inbound-history">
          <div className="admin-card-head"><div><span className="eyebrow">RECEIPTS</span><h2>最近入库单</h2></div><span className="admin-count">{state.inbounds.length} 张</span></div>
          {state.inbounds.length === 0 ? <p className="admin-muted-text">还没有入库记录。</p> : (
            <div className="admin-inbound-list">
              {state.inbounds.slice(0, 8).map((inbound) => (
                <article key={inbound.id} className="admin-inbound-item">
                  <div className="admin-inbound-top"><code>{inbound.number}</code><time>{inbound.date}</time></div>
                  <div className="admin-inbound-meta"><strong>{inbound.supplier}</strong><span>{inbound.totalQty} 件 · {formatMoney(inbound.totalCost)}</span></div>
                  <small>{inbound.lines.map((line) => `${line.sku} ×${line.quantity}`).join(' · ')}</small>
                </article>
              ))}
            </div>
          )}
        </aside>
      </div>

      <div className="admin-card admin-ledger">
        <div className="admin-card-head"><div><span className="eyebrow">STOCK LEDGER</span><h2>最近库存流水</h2></div><span className="admin-count">最近 {Math.min(30, state.ledger.length)} 条</span></div>
        {state.ledger.length === 0 ? <p className="admin-muted-text">暂无库存流水。提交入库单后，这里会记录每一笔增减。</p> : (
          <div className="admin-table-wrap is-plain">
            <table className="admin-table admin-ledger-table">
              <thead><tr><th>时间</th><th>SKU</th><th>变动</th><th>结余</th><th>原因</th><th>关联单号</th></tr></thead>
              <tbody>
                {state.ledger.slice(0, 30).map((entry: LedgerEntry) => (
                  <tr key={entry.id}>
                    <td><time>{formatTime(entry.at)}</time></td>
                    <td><code className="admin-sku">{entry.sku}</code></td>
                    <td><span className={`admin-ledger-change ${entry.quantity >= 0 ? 'is-plus' : 'is-minus'}`}>{entry.quantity >= 0 ? '+' : ''}{entry.quantity}</span></td>
                    <td><span className="admin-ledger-balance">{entry.before} <ChevronRight size={11} /> <strong>{entry.after}</strong></span></td>
                    <td>{entry.reason}</td>
                    <td><code className="admin-ref">{entry.refNumber || entry.refType}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}

// ─────────────────────────────── Models tab ───────────────────────────────
interface ModelDraft {
  name: string
  fullName: string
  eyebrow: string
  credit: string
  sourceLabel: string
  sourceUrl: string
  license: string
  licenseUrl: string
  note: string
}

function modelToDraft(model: AdminModel): ModelDraft {
  return {
    name: model.name || '', fullName: model.fullName || '', eyebrow: model.eyebrow || '', credit: model.credit || '',
    sourceLabel: model.sourceLabel || '', sourceUrl: model.sourceUrl || '', license: model.license || '', licenseUrl: model.licenseUrl || '', note: model.note || '',
  }
}

interface ModelsTabProps {
  state: AdminState
  reload: () => Promise<void>
  notify: (message: string, tone?: ToastTone) => void
}

function ModelsTab({ state, reload, notify }: ModelsTabProps) {
  const [selectedId, setSelectedId] = useState<string | null>(state.models[0]?.id ?? null)
  const [draft, setDraft] = useState<ModelDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState<'draft' | 'published' | 'delete' | null>(null)
  const [previewReady, setPreviewReady] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = useMemo(() => state.models.find((model) => model.id === selectedId) ?? null, [state.models, selectedId])

  useEffect(() => {
    if (selectedId && state.models.some((model) => model.id === selectedId)) return
    setSelectedId(state.models[0]?.id ?? null)
  }, [state.models, selectedId])

  useEffect(() => {
    setDraft(selected ? modelToDraft(selected) : null)
    setSaveError('')
  }, [selected?.id, selected?.updatedAt])

  useEffect(() => {
    setPreviewReady(false)
  }, [selected?.id])

  const upload = async (incoming: FileList | File[]) => {
    const files = Array.from(incoming)
    if (!files.length || busy) return
    setBusy(true); setUploadError('')
    try {
      const data = new FormData()
      for (const file of files) data.append('files', file)
      const response = await apiRequest<{ model: AdminModel }>('/api/admin/models/import', { method: 'POST', body: data })
      await reload()
      setSelectedId(response.model.id)
      notify(`模型已导入 · ${response.model.originalFormat || 'GLB'} → GLB`)
    } catch (error) { setUploadError(getMessage(error)) } finally {
      setBusy(false); setDragging(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault(); setDragging(false)
    if (event.dataTransfer.files?.length) void upload(event.dataTransfer.files)
  }

  const update = (field: keyof ModelDraft) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setDraft((current) => (current ? { ...current, [field]: event.target.value } : current))
  }

  const patchModel = async (status: 'draft' | 'published') => {
    if (!selected || !draft || saving) return
    if (status === 'published' && (!draft.name.trim() || !draft.license.trim() || draft.license.trim() === '待确认' || !draft.credit.trim() || draft.credit.trim() === '待补充')) {
      setSaveError('发布前请填写模型名称、作者 / 来源、许可；不能以「待确认 / 待补充」发布。')
      return
    }
    setSaving(status === 'published' ? 'published' : 'draft'); setSaveError('')
    try {
      await apiRequest(`/api/admin/models/${selected.id}`, { method: 'PATCH', body: JSON.stringify({ ...draft, status }) })
      await reload()
      notify(status === 'published' ? '已完成发布，前台模型库可见' : '已保存为草稿')
    } catch (error) { setSaveError(getMessage(error)) } finally { setSaving(null) }
  }

  const remove = async () => {
    if (!selected || saving) return
    if (!window.confirm(`删除模型「${selected.name}」以及对应的源文件、转换后的 GLB？此操作无法撤销。`)) return
    setSaving('delete'); setSaveError('')
    try {
      await apiRequest(`/api/admin/models/${selected.id}`, { method: 'DELETE' })
      setSelectedId(null); await reload(); notify('已删除导入模型')
    } catch (error) { setSaveError(getMessage(error)) } finally { setSaving(null) }
  }

  const previewUrl = selected ? `${selected.file}?v=${selected.createdAt || 0}` : ''
  const isPublished = selected?.status === 'published'

  return (
    <section className="admin-tab-section">
      <div className="admin-page-head">
        <div>
          <span className="eyebrow">MODEL INGEST / 模型导入与转码</span>
          <h1>模型导入 <small>INGEST</small></h1>
          <p>把 GLB / glTF / FBX / OBJ(+MTL) / STL / DAE / 3DS / PLY / X3D 或带贴图的 ZIP 拖进来，统一转成 GLB，解析三角面与网格节点，并立刻在下方用 WebGL 预览。</p>
        </div>
      </div>

      <div className="admin-models-layout">
        <aside className="admin-models-side">
          <div
            className={`admin-dropzone ${dragging ? 'is-dragging' : ''} ${busy ? 'is-busy' : ''}`}
            onClick={() => { if (!busy) inputRef.current?.click() }}
            onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
            onDragLeave={(event) => { event.preventDefault(); setDragging(false) }}
            onDrop={onDrop}
            role="button" tabIndex={0}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); inputRef.current?.click() } }}
            aria-label="上传模型文件"
          >
            <input ref={inputRef} type="file" multiple hidden accept=".glb,.gltf,.fbx,.obj,.mtl,.stl,.dae,.3ds,.ply,.x3d,.x,.zip,.bin,.png,.jpg,.jpeg,.webp,.tga,.bmp,.tif,.tiff" onChange={(event) => { if (event.target.files) void upload(event.target.files) }} />
            {busy ? <LoaderCircle size={22} className="spin" /> : <Upload size={22} />}
            <strong>{busy ? '上传并转换中…' : '把模型或 ZIP 拖到这里'}</strong>
            <span>或点击选择文件 · 可多选模型 + 贴图</span>
            <small>最大 80 MB / 个 · ZIP 解压后 300 MB 以内</small>
          </div>
          {uploadError && <div className="admin-form-error" role="alert"><AlertTriangle size={14} /> {uploadError}</div>}
          <div className="admin-model-list-head"><span className="eyebrow">IMPORTED MODELS</span><span>{state.models.length} 个</span></div>
          {state.models.length === 0 ? (
            <p className="admin-muted-text admin-models-empty">还没有导入模型。上传一个 GLB 或带贴图的 ZIP 后，这里会出现模型列表。</p>
          ) : (
            <div className="admin-model-list">
              {state.models.map((model, index) => (
                <button key={model.id} type="button" className={`admin-model-item ${model.id === selectedId ? 'is-active' : ''}`} onClick={() => setSelectedId(model.id)} aria-pressed={model.id === selectedId}>
                  <span className="admin-model-item-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="admin-model-item-copy"><strong>{model.name || '未命名模型'}</strong><small>{model.originalFormat || 'GLB'} → GLB · {model.totalTris.toLocaleString('en-US')} 面</small></span>
                  <span className={`admin-model-dot is-${model.status}`} title={model.status === 'published' ? '已发布' : '草稿'} />
                </button>
              ))}
            </div>
          )}
          <div className="admin-formats"><strong>支持的源格式</strong><p>GLB · glTF · FBX · OBJ (+MTL) · STL · DAE · 3DS · PLY · X3D · ZIP</p><small>有外部贴图或 .bin 时，请把主文件与依赖一起压成 ZIP 上传，或一次多选。暂不支持 .max / .c4d 等闭源工程格式。</small></div>
        </aside>

        <div className="admin-model-work">
          {!selected || !draft ? (
            <div className="admin-empty admin-empty-large"><span className="empty-orbit"><Boxes size={22} /></span><strong>上传一个 3D 模型，马上看到转换结果</strong><p>左侧拖入 GLB 或带贴图的 ZIP。转换完成后，这里会直接出现 WebGL 预览、三角面/网格节点统计和发布表单。</p></div>
          ) : (
            <>
              <div className="admin-card admin-preview-card">
                <div className="admin-card-head">
                  <div><span className="eyebrow">LIVE WEBGL PREVIEW / 转换结果</span><h2>{selected.name || '未命名模型'}<small>{selected.originalFormat || 'GLB'} → GLB</small></h2></div>
                  <div className="admin-preview-flags"><span className={`admin-status-pill is-${selected.status}`}>{selected.status === 'published' ? '已发布' : '草稿'}</span><span className="admin-format-chip">{selected.originalFormat || 'GLB'}</span></div>
                </div>
                <div className="admin-preview-stage">
                  <PreviewBoundary resetKey={selected.id}>
                    <ModelPreviewCanvas key={selected.id} url={previewUrl} onReady={() => setPreviewReady(true)} />
                  </PreviewBoundary>
                  {!previewReady && <div className="admin-preview-loading"><LoaderCircle size={18} className="spin" /> 正在加载预览…</div>}
                  <span className="admin-preview-hint"><Upload size={11} /> 拖动旋转 · 滚轮缩放 · 右键平移</span>
                </div>
                <div className="admin-model-facts">
                  <div><span>三角面</span><strong>{selected.totalTris.toLocaleString('en-US')}</strong></div>
                  <div><span>可拆分组</span><strong>{selected.groupCount}</strong></div>
                  <div><span>长边尺寸</span><strong>{selected.lengthMm ? `${selected.lengthMm} mm` : '—'}</strong></div>
                  <div><span>材质 / 贴图</span><strong>{selected.stats?.materials ?? '—'} / {selected.stats?.images ?? '—'}</strong></div>
                  <div><span>源文件</span><strong title={selected.originalFile}>{selected.originalFile?.split('/').pop() || '—'}</strong></div>
                  <div><span>大小</span><strong>{formatBytes(selected.originalSize)} → {formatBytes(selected.convertedSize)}</strong></div>
                </div>
                {!!selected.warnings?.length && (
                  <div className="admin-warnings"><AlertTriangle size={14} /><div>{selected.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</div></div>
                )}
              </div>

              <div className="admin-card admin-model-meta">
                <div className="admin-card-head"><div><span className="eyebrow">MODEL RECORD / 模型记录</span><h2>来源与元数据</h2></div><span className="admin-doc-mark">{selected.via}</span></div>
                {saveError && <div className="admin-form-error" role="alert"><AlertTriangle size={14} /> {saveError}</div>}
                <div className="admin-form-grid">
                  <label className="admin-field"><span>显示名称 <em>*</em></span><input className="admin-input" value={draft.name} onChange={update('name')} /></label>
                  <label className="admin-field"><span>完整名称</span><input className="admin-input" value={draft.fullName} onChange={update('fullName')} /></label>
                  <label className="admin-field"><span>标签 / 副标题</span><input className="admin-input" value={draft.eyebrow} onChange={update('eyebrow')} /></label>
                  <label className="admin-field"><span>作者 / 来源方 <em>*</em></span><input className="admin-input" value={draft.credit} onChange={update('credit')} placeholder="例如 nisu / 3DModelsCC0" /></label>
                  <label className="admin-field"><span>许可 <em>*</em></span><input className="admin-input" list="admin-licenses" value={draft.license} onChange={update('license')} placeholder="例如 CC0 1.0" /><datalist id="admin-licenses"><option value="CC0 1.0" /><option value="CC BY 4.0" /><option value="CC BY-NC 4.0" /><option value="自有版权" /><option value="仅授权展示" /></datalist></label>
                  <label className="admin-field"><span>许可链接</span><input className="admin-input" value={draft.licenseUrl} onChange={update('licenseUrl')} placeholder="https://…" /></label>
                  <label className="admin-field"><span>来源说明</span><input className="admin-input" value={draft.sourceLabel} onChange={update('sourceLabel')} /></label>
                  <label className="admin-field"><span>来源链接</span><input className="admin-input" value={draft.sourceUrl} onChange={update('sourceUrl')} placeholder="https://…" /></label>
                  <label className="admin-field wide"><span>备注 / 规格</span><textarea className="admin-input" rows={2} value={draft.note} onChange={update('note')} /></label>
                </div>
                <div className="admin-model-actions">
                  <button type="button" className="btn btn-outline" onClick={() => void patchModel('draft')} disabled={!!saving}><Save size={15} /> {saving === 'draft' ? '保存中…' : '保存草稿'}</button>
                  {isPublished ? (
                    <button type="button" className="btn btn-outline" onClick={() => void patchModel('draft')} disabled={!!saving}>下架为草稿</button>
                  ) : (
                    <button type="button" className="btn btn-primary" onClick={() => void patchModel('published')} disabled={!!saving}>{saving === 'published' ? <LoaderCircle size={15} className="spin" /> : <CheckCircle2 size={15} />} 发布到模型库</button>
                  )}
                  <button type="button" className="admin-danger-btn" onClick={() => void remove()} disabled={!!saving}><Trash2 size={14} /> 删除</button>
                  <span className="admin-model-action-note"><ShieldCheck size={13} /> 发布前需填写作者与许可；未填写将保留为草稿。</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

// ─────────────────────────────── Root ───────────────────────────────
export default function AdminPage() {
  const [state, setState] = useState<AdminState | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [tab, setTab] = useState<TabId>(initialTab)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [inboundPrefill, setInboundPrefill] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<AdminState>('/api/admin/state')
      setState(data); setLoadError('')
    } catch (error) { setLoadError(getMessage(error)) } finally { setLoading(false) }
  }, [])

  useEffect(() => { void reload() }, [reload])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(timer)
  }, [toast])

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    setToast({ id: Date.now(), message, tone })
  }, [])

  const switchTab = (next: TabId) => {
    setTab(next)
    const url = next === 'products' ? '/admin' : `/admin?tab=${next}`
    window.history.replaceState(null, '', url)
  }

  const goInbound = (productId: string | null) => {
    setInboundPrefill(productId)
    switchTab('inbound')
  }

  if (loading && !state) {
    return <div className="admin-boot"><LoaderCircle size={20} className="spin" /><span>正在连接后台数据…</span></div>
  }

  if (!state) {
    return (
      <div className="admin-boot admin-boot-error">
        <AlertTriangle size={22} />
        <strong>后台数据读取失败</strong>
        <p>{loadError || '请确认服务已运行在 43817 端口。'}</p>
        <button type="button" className="btn btn-primary" onClick={() => { setLoading(true); void reload() }}><RefreshCw size={14} /> 重试</button>
      </div>
    )
  }

  const summary = state.summary

  return (
    <div className="admin-app">
      <header className="admin-top">
        <a href="/admin" className="admin-brand" aria-label="TIDEKIT 后台">
          <span className="admin-brand-glyph">T</span>
          <span className="admin-brand-copy"><strong>TIDEKIT</strong><small>OPERATIONS / 潮汐工坊后台</small></span>
        </a>
        <nav className="admin-tabs" aria-label="后台模块">
          {TABS.map((item) => (
            <button key={item.id} type="button" className={tab === item.id ? 'is-active' : ''} aria-current={tab === item.id ? 'page' : undefined} onClick={() => switchTab(item.id)}>
              {item.icon}<span>{item.label}</span><small>{item.note}</small>
            </button>
          ))}
        </nav>
        <div className="admin-top-right">
          <span className="admin-local"><i /> LOCAL · 127.0.0.1</span>
          <a href="/" className="admin-front-link">前台模型库 <ArrowUpRight size={14} /></a>
        </div>
      </header>

      <main className="admin-main">
        {loadError && <div className="admin-load-error"><AlertTriangle size={14} /><span>刷新数据失败：{loadError}</span><button type="button" onClick={() => void reload()}>重试</button></div>}
        <StatCards summary={summary} />
        {tab === 'products' && <ProductsTab state={state} reload={reload} notify={notify} onGoInbound={goInbound} />}
        {tab === 'inbound' && <InboundTab state={state} reload={reload} notify={notify} prefillProductId={inboundPrefill} clearPrefill={() => setInboundPrefill(null)} onGoProducts={() => switchTab('products')} />}
        {tab === 'models' && <ModelsTab state={state} reload={reload} notify={notify} />}
        <footer className="admin-foot"><span>TIDEKIT OPERATIONS · 商品 / 入库 / 模型素材</span><span>本地后台 · 仅绑定 127.0.0.1 · 数据保存在服务器本地 JSON</span></footer>
      </main>

      {toast && (
        <div className="toast-stack" aria-live="polite">
          <div className={`toast-v2 toast-${toast.tone}`} role="status" key={toast.id}>
            <span>{toast.tone === 'warning' ? <AlertTriangle size={16} /> : toast.tone === 'info' ? <History size={16} /> : <CheckCircle2 size={16} />}</span>
            <p>{toast.message}</p>
            <button type="button" onClick={() => setToast(null)} aria-label="关闭提示"><X size={13} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
