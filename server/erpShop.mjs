import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const STORAGE = path.join(HERE, 'storage')
const DATA_FILE = path.join(STORAGE, 'erp.json')

export const PRODUCT_CATEGORIES = ['整枪', '机匣', '护木', '枪管', '枪托', '握把', '弹匣', '瞄具', '枪口', '前握', '战术灯', '配色', '其他']

function ensure() {
  fs.mkdirSync(STORAGE, { recursive: true })
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ products: [], inbounds: [], ledger: [] }, null, 2))
  }
}

function read() {
  ensure()
  try {
    const value = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    return {
      products: Array.isArray(value.products) ? value.products : [],
      inbounds: Array.isArray(value.inbounds) ? value.inbounds : [],
      ledger: Array.isArray(value.ledger) ? value.ledger : [],
    }
  } catch (error) {
    console.error('[erp] failed to read erp.json:', error.message)
    return { products: [], inbounds: [], ledger: [] }
  }
}

function write(data) {
  const tmp = `${DATA_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2))
  fs.renameSync(tmp, DATA_FILE)
}

function fail(message) {
  const error = new Error(message)
  error.status = 400
  throw error
}

function text(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : value == null ? fallback : String(value).trim()
}

function number(value, label, { min = 0, max = 99999999, integer = false } = {}) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed)) fail(`${label}必须是数字`)
  if (parsed < min && min !== -Infinity) fail(`${label}不能小于 ${min}`)
  if (parsed > max) fail(`${label}不能大于 ${max}`)
  return integer ? Math.round(parsed) : Math.round(parsed * 100) / 100
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`
}

function skuKey(sku) { return sku.toLowerCase() }

function normalizeProductInput(input, existing = null, data = null) {
  const sku = text(input.sku, existing?.sku || '').toUpperCase()
  if (!sku) fail('SKU 不能为空')
  if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/i.test(sku)) fail('SKU 只能包含字母、数字、点、下划线和连字符，长度 2–40')
  const duplicate = data?.products.find((product) => product.id !== existing?.id && skuKey(product.sku) === skuKey(sku))
  if (duplicate) fail(`SKU ${sku} 已存在（${duplicate.name}）`)
  const name = text(input.name, existing?.name || '')
  if (!name) fail('商品名称不能为空')
  const category = text(input.category, existing?.category || '其他') || '其他'
  const status = ['active', 'draft', 'archived'].includes(input.status) ? input.status : existing?.status || 'active'
  return {
    sku,
    name: name.slice(0, 80),
    category,
    platform: text(input.platform, existing?.platform || '').slice(0, 40),
    spec: text(input.spec, existing?.spec || '').slice(0, 120),
    unit: text(input.unit, existing?.unit || '件').slice(0, 10) || '件',
    cost: number(input.cost ?? existing?.cost ?? 0, '采购成本', { min: 0 }),
    price: number(input.price ?? existing?.price ?? 0, '对外参考价', { min: 0 }),
    minStock: number(input.minStock ?? existing?.minStock ?? 0, '库存预警', { min: 0, integer: true }),
    location: text(input.location, existing?.location || '').slice(0, 40),
    supplier: text(input.supplier, existing?.supplier || '').slice(0, 80),
    modelId: text(input.modelId, existing?.modelId || '').slice(0, 80),
    modelUrl: text(input.modelUrl, existing?.modelUrl || '').slice(0, 300),
    note: text(input.note, existing?.note || '').slice(0, 500),
    status,
  }
}

function summaryOf(data) {
  const active = data.products.filter((product) => product.status !== 'archived')
  const totalStock = active.reduce((sum, product) => sum + (product.stock || 0), 0)
  const totalReserved = active.reduce((sum, product) => sum + (product.reserved || 0), 0)
  const inventoryValue = active.reduce((sum, product) => sum + (product.stock || 0) * (product.cost || 0), 0)
  const lowStock = active.filter((product) => product.stock <= (product.minStock || 0)).map((product) => ({ id: product.id, sku: product.sku, name: product.name, stock: product.stock, minStock: product.minStock, unit: product.unit }))
  return {
    skuCount: active.length,
    totalStock,
    totalReserved,
    availableStock: totalStock - totalReserved,
    inventoryValue: Math.round(inventoryValue * 100) / 100,
    lowStockCount: lowStock.length,
    lowStock,
    inboundCount: data.inbounds.length,
    ledgerCount: data.ledger.length,
  }
}

export function getErpState() {
  const data = read()
  return {
    products: [...data.products].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    inbounds: [...data.inbounds].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    ledger: [...data.ledger].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 200),
    summary: summaryOf(data),
    categories: PRODUCT_CATEGORIES,
  }
}

export function createProduct(input) {
  const data = read()
  const fields = normalizeProductInput(input || {}, null, data)
  const initialStock = number(input?.initialStock ?? 0, '期初库存', { min: 0, integer: true })
  const now = Date.now()
  const product = { id: makeId('prd'), ...fields, stock: initialStock, reserved: 0, createdAt: now, updatedAt: now }
  data.products.unshift(product)
  if (initialStock > 0) {
    data.ledger.unshift({
      id: makeId('led'), at: now, productId: product.id, sku: product.sku, type: 'opening', quantity: initialStock,
      before: 0, after: initialStock, reason: '期初库存 / 商品登记', refType: 'opening', refId: product.id, refNumber: '',
    })
  }
  write(data)
  return product
}

export function updateProduct(id, input) {
  const data = read()
  const index = data.products.findIndex((product) => product.id === id)
  if (index < 0) fail('找不到这个商品')
  const existing = data.products[index]
  const fields = normalizeProductInput(input || {}, existing, data)
  data.products[index] = { ...existing, ...fields, updatedAt: Date.now() }
  write(data)
  return data.products[index]
}

export function adjustStock(id, input) {
  const data = read()
  const product = data.products.find((item) => item.id === id)
  if (!product) fail('找不到这个商品')
  const quantity = number(input?.quantity, '调整数量', { min: -999999, max: 999999, integer: true })
  if (!quantity) fail('调整数量不能为 0；盘盈填正数，盘亏填负数')
  const after = (product.stock || 0) + quantity
  if (after < 0) fail('调整后库存不能为负')
  const before = product.stock || 0
  const now = Date.now()
  product.stock = after
  product.updatedAt = now
  const entry = {
    id: makeId('led'), at: now, productId: id, sku: product.sku, type: quantity > 0 ? 'adjust-in' : 'adjust-out',
    quantity, before, after, reason: text(input?.note) || '手动库存调整', refType: 'manual', refId: '', refNumber: '',
  }
  data.ledger.unshift(entry)
  write(data)
  return entry
}

export function createInbound(input) {
  const data = read()
  const lines = Array.isArray(input?.lines) ? input.lines : []
  if (!lines.length) fail('入库单至少要有一行明细')
  const dateText = text(input?.date) || new Date().toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) fail('入库日期格式应为 YYYY-MM-DD')
  const date = new Date(`${dateText}T00:00:00`)
  if (Number.isNaN(date.getTime())) fail('入库日期无效')
  const compact = dateText.replace(/-/g, '')
  const prefix = `IN-${compact}-`
  const existingNumbers = data.inbounds.filter((inbound) => String(inbound.number || '').startsWith(prefix))
  const nextSeq = existingNumbers.reduce((max, inbound) => Math.max(max, Number(String(inbound.number).slice(prefix.length)) || 0), 0) + 1
  const docNumber = `${prefix}${String(nextSeq).padStart(3, '0')}`
  const supplier = text(input?.supplier).slice(0, 80)
  if (!supplier) fail('供应商不能为空')
  const now = Date.now()
  const recordLines = []
  let totalQty = 0
  let totalCost = 0
  for (const raw of lines) {
    const product = data.products.find((item) => item.id === raw?.productId)
    if (!product) fail('入库明细里有不存在的商品，请刷新后重试')
    const qty = number(raw?.quantity, `${product.name} 的入库数量`, { min: 1, max: 999999, integer: true })
    const unitCost = number(raw?.unitCost ?? product.cost ?? 0, `${product.name} 的采购单价`, { min: 0 })
    recordLines.push({ productId: product.id, sku: product.sku, name: product.name, spec: product.spec || '', unit: product.unit || '件', quantity: qty, unitCost, subtotal: Math.round(qty * unitCost * 100) / 100 })
    totalQty += qty
    totalCost += qty * unitCost
  }
  const inbound = {
    id: makeId('inb'), number: docNumber, date: dateText, supplier, note: text(input?.note).slice(0, 500),
    lines: recordLines, totalQty, totalCost: Math.round(totalCost * 100) / 100, createdAt: now,
  }
  for (const line of recordLines) {
    const product = data.products.find((item) => item.id === line.productId)
    const before = product.stock || 0
    product.stock = before + line.quantity
    product.cost = line.unitCost
    product.updatedAt = now
    data.ledger.unshift({
      id: makeId('led'), at: now, productId: product.id, sku: product.sku, type: 'in', quantity: line.quantity,
      before, after: product.stock, reason: '采购入库', refType: 'inbound', refId: inbound.id, refNumber: inbound.number,
    })
  }
  data.inbounds.unshift(inbound)
  write(data)
  return inbound
}

export function getErpSummary() {
  return summaryOf(read())
}

export function getAdminState(models) {
  const erp = getErpState()
  return { ...erp, models, summary: { ...erp.summary, modelCount: models.length, publishedModels: models.filter((model) => model.status === 'published').length } }
}
