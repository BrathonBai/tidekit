import type { RealModelDef } from '../data/realModels'

export type ModelStatus = 'draft' | 'published'
export type ProductStatus = 'active' | 'draft' | 'archived'

export interface AdminModel extends RealModelDef {
  status: ModelStatus
  originalFormat?: string
  originalFile?: string
  originalSize?: number
  convertedSize?: number
  stats?: {
    nodes?: number
    meshes?: number
    meshNodes?: number
    materials?: number
    images?: number
    textures?: number
    animations?: number
    scenes?: number
    size?: number[]
  }
  warnings?: string[]
  createdAt?: number
  updatedAt?: number
  conversionMs?: number
  mainFileHash?: string
  fileCount?: number
}

export interface Product {
  id: string
  sku: string
  name: string
  category: string
  platform: string
  spec: string
  unit: string
  cost: number
  price: number
  stock: number
  reserved: number
  minStock: number
  location: string
  supplier: string
  modelId: string
  modelUrl: string
  note: string
  status: ProductStatus
  createdAt: number
  updatedAt: number
}

export interface InboundLine {
  productId: string
  sku: string
  name: string
  spec: string
  unit: string
  quantity: number
  unitCost: number
  subtotal: number
}

export interface Inbound {
  id: string
  number: string
  date: string
  supplier: string
  note: string
  lines: InboundLine[]
  totalQty: number
  totalCost: number
  createdAt: number
}

export interface LedgerEntry {
  id: string
  at: number
  productId: string
  sku: string
  type: string
  quantity: number
  before: number
  after: number
  reason: string
  refType: string
  refId: string
  refNumber?: string
}

export interface LowStockItem {
  id: string
  sku: string
  name: string
  stock: number
  minStock: number
  unit: string
}

export interface AdminSummary {
  skuCount: number
  totalStock: number
  totalReserved: number
  availableStock: number
  inventoryValue: number
  lowStockCount: number
  lowStock: LowStockItem[]
  inboundCount: number
  ledgerCount: number
  modelCount?: number
  publishedModels?: number
}

export interface AdminState {
  products: Product[]
  inbounds: Inbound[]
  ledger: LedgerEntry[]
  summary: AdminSummary
  categories: string[]
  models: AdminModel[]
}

export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: init?.body instanceof FormData ? init?.headers : { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    })
  } catch {
    throw new Error('无法连接到后台服务。请确认本地服务运行在 43817 端口。')
  }
  const text = await response.text()
  let payload: any = null
  try { payload = text ? JSON.parse(text) : null } catch { /* plain text response */ }
  if (!response.ok) throw new Error(payload?.error || `请求失败（${response.status}）`)
  return payload as T
}

export function formatMoney(value: number): string {
  return `¥${(Number(value) || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function formatTime(value: number): string {
  const date = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function todayString(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function formatBytes(bytes?: number): string {
  if (!bytes) return '—'
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
