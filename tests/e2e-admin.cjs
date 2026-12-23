/* TIDEKIT v2.2 — ERP + multi-format import smoke test.
 * Backs up server/storage, runs against an emptied store, restores it in finally.
 * Usage: npm run test:admin   (expects the Express server on 43817, starts one if absent)
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright-core')

const BASE = process.env.TIDEKIT_URL || 'http://127.0.0.1:43817'
const ROOT = path.resolve(__dirname, '..')
const STORAGE = path.join(ROOT, 'server', 'storage')
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
let checks = 0
let server = null
let browser = null
const backup = fs.mkdtempSync(path.join(os.tmpdir(), 'tidekit-admin-backup-'))

function ok(value, message) { assert.ok(value, message); checks += 1 }
function eq(actual, expected, message) { assert.deepEqual(actual, expected, message); checks += 1 }

async function alive() { try { return (await fetch(`${BASE}/api/health`)).ok } catch { return false } }
async function ensureServer() {
  if (await alive()) return
  server = spawn('npm', ['run', 'preview'], { cwd: ROOT, stdio: 'ignore' })
  for (let i = 0; i < 120; i += 1) { await new Promise((r) => setTimeout(r, 250)); if (await alive()) return }
  throw new Error('server did not start')
}

async function api(url, options = {}) {
  const response = await fetch(BASE + url, {
    ...options,
    headers: options.body instanceof FormData ? options.headers : { 'Content-Type': 'application/json', ...(options.headers || {}) },
  })
  const text = await response.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { /* non-json */ }
  return { response, body }
}

function backupStorage() {
  if (fs.existsSync(STORAGE)) fs.cpSync(STORAGE, path.join(backup, 'storage'), { recursive: true })
  else fs.mkdirSync(path.join(backup, 'storage'), { recursive: true })
  fs.rmSync(path.join(STORAGE, 'models'), { recursive: true, force: true })
  fs.rmSync(path.join(STORAGE, '_tmp'), { recursive: true, force: true })
  fs.rmSync(path.join(STORAGE, 'models.json'), { force: true })
  fs.rmSync(path.join(STORAGE, 'erp.json'), { force: true })
  fs.mkdirSync(path.join(STORAGE, 'models'), { recursive: true })
  fs.mkdirSync(path.join(STORAGE, '_tmp'), { recursive: true })
}

function restoreStorage() {
  fs.rmSync(STORAGE, { recursive: true, force: true })
  fs.cpSync(path.join(backup, 'storage'), STORAGE, { recursive: true })
}

async function main() {
  await ensureServer()
  backupStorage()
  browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--disable-gpu'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  page.setDefaultTimeout(60000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })

  // empty store
  let state = (await api('/api/admin/state')).body
  eq(state.products.length, 0, 'clean store starts without products')
  eq(state.models.length, 0, 'clean store starts without imported models')

  // product CRUD validations
  const created = await api('/api/admin/products', { method: 'POST', body: JSON.stringify({ sku: 'TEST-STK-01', name: '测试后托', category: '枪托', platform: 'AR / M4', spec: '6 档', unit: '件', cost: 45, price: 89, minStock: 2, supplier: '测试供应商' }) })
  eq(created.response.status, 200, 'create product status')
  const product = created.body.product
  ok(product.id && product.stock === 0, 'new product starts with zero stock')
  const duplicate = await api('/api/admin/products', { method: 'POST', body: JSON.stringify({ sku: 'test-stk-01', name: '重复 SKU', cost: 1 }) })
  eq(duplicate.response.status, 400, 'duplicate SKU is rejected (case-insensitive)')
  ok(/已存在/.test(duplicate.body.error), 'duplicate error is human-readable')

  // inbound: stock + ledger
  let inbound = await api('/api/admin/inbounds', { method: 'POST', body: JSON.stringify({ date: '2026-12-22', supplier: '测试供应商', note: '第一批', lines: [{ productId: product.id, quantity: 10, unitCost: 45 }] }) })
  eq(inbound.response.status, 200, 'create inbound status')
  eq(inbound.body.inbound.number, 'IN-20261222-001', 'inbound number is generated')
  state = (await api('/api/admin/state')).body
  eq(state.products[0].stock, 10, 'inbound increases stock')
  eq(state.ledger.length, 1, 'inbound writes a stock ledger entry')
  eq(state.ledger[0].after, 10, 'ledger records resulting stock')
  inbound = await api('/api/admin/inbounds', { method: 'POST', body: JSON.stringify({ date: '2026-12-22', supplier: '测试供应商', lines: [{ productId: product.id, quantity: 2, unitCost: 47 }] }) })
  eq(inbound.body.inbound.number, 'IN-20261222-002', 'inbound numbers increment per day')
  state = (await api('/api/admin/state')).body
  eq(state.products[0].stock, 12, 'second inbound adds stock')
  eq(state.products[0].cost, 47, 'latest purchase cost is stored')
  eq(state.summary.inventoryValue, 564, 'inventory value uses stock × cost')
  const lowAfter = state.summary.lowStockCount
  eq(lowAfter, 0, 'stock above warning line is not low')
  const edited = await api(`/api/admin/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ name: '测试后托 · 升级版', price: 95, minStock: 20 }) })
  eq(edited.body.product.name, '测试后托 · 升级版', 'edit product updates name')
  state = (await api('/api/admin/state')).body
  eq(state.summary.lowStockCount, 1, 'warning line is applied after edit')

  // multi-format model import: STL -> GLB, preview endpoint, publish gate
  const stl = fs.readFileSync(path.join(__dirname, 'fixtures', 'tetra.stl'))
  const form = new FormData()
  form.append('files', new Blob([stl], { type: 'model/stl' }), 'tetra.stl')
  const imported = await api('/api/admin/models/import', { method: 'POST', body: form })
  eq(imported.response.status, 201, 'STL upload is accepted')
  const model = imported.body.model
  eq(model.originalFormat, 'STL', 'source format is recorded')
  eq(model.totalTris, 4, 'triangles are parsed after conversion')
  eq(model.lengthMm, 1000, 'world-scale length is parsed')
  ok(model.parts.length >= 1, 'named mesh groups are extracted')
  const glbFetch = await fetch(BASE + model.file)
  eq(glbFetch.status, 200, 'converted GLB is served')
  ok((await glbFetch.arrayBuffer()).byteLength > 1000, 'served GLB is non-empty')
  ok(model.warnings.some((warning) => warning.includes('贴图')), 'untextured conversion surfaces a warning')
  const blocked = await api(`/api/admin/models/${model.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'published' }) })
  eq(blocked.response.status, 400, 'publishing without provenance is blocked')
  const published = await api(`/api/admin/models/${model.id}`, { method: 'PATCH', body: JSON.stringify({ name: 'Tetra 测试模型', credit: 'TIDEKIT test fixture', license: 'CC0 1.0', sourceUrl: 'https://example.invalid/test', status: 'published' }) })
  eq(published.response.status, 200, 'publishing with name/credit/license succeeds')
  const publicModels = (await api('/api/models')).body.models
  eq(publicModels.length, 1, 'published import appears in public /api/models')
  eq(publicModels[0].id, model.id, 'public record is the imported model')
  const formats = (await api('/api/formats')).body
  ok(formats.formats.includes('fbx') && formats.formats.includes('obj') && formats.formats.includes('glb'), 'format list advertises multi-format import')

  // admin UI renders state + admin preview canvas loads
  await page.goto(`${BASE}/admin`, { waitUntil: 'networkidle' })
  await page.locator('.admin-app').waitFor()
  eq(await page.locator('.admin-tabs button').count(), 3, 'admin has three modules')
  eq(await page.locator('.admin-products-table tbody tr').count(), 1, 'admin product table reflects API data')
  await page.locator('.admin-tabs button').filter({ hasText: '入库登记' }).click()
  await page.locator('.admin-inbound-form').waitFor()
  eq(await page.locator('.admin-inbound-item').count(), 2, 'inbound history reflects two receipts')
  ok((await page.locator('.admin-ledger-table').innerText()).includes('采购入库'), 'ledger UI is populated')
  await page.locator('.admin-tabs button').filter({ hasText: '模型导入' }).click()
  await page.locator('.admin-model-item').first().waitFor()
  await page.locator('.admin-preview-stage canvas').waitFor({ state: 'visible' })
  await page.waitForTimeout(2200)
  eq(await page.locator('.admin-preview-loading').count(), 0, 'imported GLB finishes loading in preview')
  eq(errors.length, 0, `admin UI runtime errors: ${errors.join(' | ')}`)
  console.log(`Admin E2E passed: ${checks} checks`)
}

main()
  .catch((error) => { console.error('\nADMIN E2E FAILED', error); process.exitCode = 1 })
  .finally(async () => {
    try { restoreStorage() } catch (error) { console.error('failed to restore storage', error) }
    if (browser) await browser.close().catch(() => undefined)
    if (server) server.kill('SIGTERM')
    fs.rmSync(backup, { recursive: true, force: true })
  })
