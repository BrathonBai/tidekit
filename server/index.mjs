import express from 'express'
import multer from 'multer'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { ensureStorage, listImports, listPublished, addImport, updateImport, removeImport, getImport, TMP_DIR, MODELS_DIR } from './store.mjs'
import { importUploads, ImportError, SUPPORTED_FORMATS } from './importer.mjs'
import { getAdminState, createProduct, updateProduct, adjustStock, createInbound, PRODUCT_CATEGORIES } from './erpShop.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const PORT = Number(process.env.PORT || 43817)
const HOST = process.env.HOST || '127.0.0.1'

ensureStorage()
// Clean leftovers of abandoned uploads; safe because TMP_DIR is private.
for (const name of fs.readdirSync(TMP_DIR)) {
  try { fs.rmSync(path.join(TMP_DIR, name), { recursive: true, force: true }) } catch { /* ignore */ }
}

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '2mb' }))

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, done) => done(null, TMP_DIR),
    filename: (_req, _file, done) => done(null, crypto.randomUUID()),
  }),
  limits: { fileSize: 80 * 1024 * 1024, files: 40, fields: 20 },
})

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

function requiredText(value, label, max = 200) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) { const error = new Error(`${label}不能为空`); error.status = 400; throw error }
  return text.slice(0, max)
}

function httpError(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

// ── Public read API (published model library) ────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'tidekit', time: Date.now() }))
app.get('/api/formats', (_req, res) => res.json({ formats: SUPPORTED_FORMATS, uploadLimitMB: 80, archiveLimitMB: 300 }))
app.get('/api/models', (_req, res) => res.json({ models: listPublished() }))

// ── Admin: model library ─────────────────────────────────────────────────────
app.get('/api/admin/state', (_req, res) => {
  const state = getAdminState(listImports())
  res.json({ ...state, categories: state.categories || PRODUCT_CATEGORIES })
})

app.get('/api/admin/models', (_req, res) => res.json({ models: listImports(), formats: SUPPORTED_FORMATS }))

app.post('/api/admin/models/import', upload.array('files', 40), asyncRoute(async (req, res) => {
  const files = req.files || []
  try {
    if (!files.length) throw httpError('没有收到上传文件')
    const record = await importUploads(files)
    addImport(record)
    res.status(201).json({ model: record })
  } finally {
    await Promise.all(files.map((file) => fsp.unlink(file.path).catch(() => undefined)))
  }
}))

const MODEL_PATCH_FIELDS = ['name', 'fullName', 'eyebrow', 'credit', 'sourceLabel', 'sourceUrl', 'license', 'licenseUrl', 'via', 'note', 'status']

app.patch('/api/admin/models/:id', asyncRoute(async (req, res) => {
  const existing = getImport(req.params.id)
  if (!existing) throw httpError('找不到这个模型', 404)
  const patch = {}
  for (const field of MODEL_PATCH_FIELDS) {
    if (typeof req.body?.[field] === 'string') patch[field] = req.body[field].trim().slice(0, field === 'note' ? 1200 : 500)
  }
  if (patch.name === '') throw httpError('模型名称不能为空')
  if (patch.status && !['draft', 'published'].includes(patch.status)) throw httpError('不支持的发布状态')
  if (patch.status === 'published') {
    if (!(patch.name ?? existing.name)?.trim()) throw httpError('发布前请先填写模型名称')
    if (!(patch.license ?? existing.license)?.trim() || (patch.license ?? existing.license) === '待确认') throw httpError('发布前请填写模型许可，例如 CC0 1.0 / 自有版权 / 已获授权')
    if (!(patch.credit ?? existing.credit)?.trim() || (patch.credit ?? existing.credit) === '待补充') throw httpError('发布前请填写作者或来源方')
    if (!existing.parts?.length) throw httpError('这个模型没有可引用的命名网格，暂时只能预览，不能发布到可拆解模型库。')
  }
  const record = updateImport(req.params.id, patch)
  res.json({ model: record })
}))

app.delete('/api/admin/models/:id', asyncRoute(async (req, res) => {
  const record = removeImport(req.params.id)
  if (!record) throw httpError('找不到这个模型', 404)
  res.json({ ok: true, id: record.id })
}))

// ── Admin: SKU products, inbound orders, stock ledger ───────────────────────
app.get('/api/admin/products', (_req, res) => res.json(getAdminState(listImports())))
app.post('/api/admin/products', asyncRoute(async (req, res) => res.json({ product: createProduct(req.body || {}) })))
app.patch('/api/admin/products/:id', asyncRoute(async (req, res) => res.json({ product: updateProduct(req.params.id, req.body || {}) })))
app.post('/api/admin/products/:id/adjust', asyncRoute(async (req, res) => res.json({ ledger: adjustStock(req.params.id, req.body || {}) })))
app.post('/api/admin/inbounds', asyncRoute(async (req, res) => res.json({ inbound: createInbound(req.body || {}) })))

app.get('/api/admin/inbounds', (_req, res) => {
  const state = getAdminState(listImports())
  res.json({ inbounds: state.inbounds, ledger: state.ledger, summary: state.summary })
})

// ── Static files / admin entry ───────────────────────────────────────────────
app.use('/uploads/models', express.static(MODELS_DIR, { fallthrough: true, maxAge: 0 }))
app.get(['/admin', '/admin/'], (_req, res) => res.sendFile(path.join(DIST, 'admin.html')))
app.get(['/', '/index.html'], (_req, res) => res.sendFile(path.join(DIST, 'index.html')))
app.use(express.static(DIST, { index: false, fallthrough: true }))
app.get(/^(?!\/api\/|\/uploads\/).*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html')))

// Multer and application errors share one JSON path.
app.use((error, _req, res, _next) => {
  let status = error.status || error.statusCode || 500
  let message = error.message || '服务器内部错误'
  if (error.code === 'LIMIT_FILE_SIZE') { status = 413; message = '单个上传文件不能超过 80 MB' }
  else if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') { status = 400; message = '一次最多上传 40 个文件，字段名应为 files' }
  else if (error instanceof multer.MulterError) { status = 400 }
  else if (error instanceof ImportError) { status = error.status || 400 }
  if (status >= 500) console.error('[server]', error)
  res.status(status).json({ error: message })
})

const server = app.listen(PORT, HOST, () => {
  console.log(`TIDEKIT server running at http://${HOST}:${PORT}`)
  console.log(`  Admin console: http://${HOST}:${PORT}/admin`)
  console.log(`  Import formats: ${SUPPORTED_FORMATS}`)
})

function shutdown() {
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 1500).unref()
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
