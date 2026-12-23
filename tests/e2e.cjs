/* TIDEKIT v2 end-to-end smoke tests — WebGL 3D builder, camera rig, parts, export, pages, mobile.
 * Usage: npm run test:e2e   (expects preview on 43817; will start one if absent)
 * Override the URL with TIDEKIT_URL and the browser with CHROME_PATH.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { chromium } = require('playwright-core')

const BASE = process.env.TIDEKIT_URL || 'http://127.0.0.1:43817'
const ROOT = path.resolve(__dirname, '..')
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)
const executablePath = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate))
if (!executablePath) throw new Error('No Chrome executable found. Set CHROME_PATH.')
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control'

let checks = 0
let spawnedServer = null
let browser = null
const errors = []
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tidekit-v2-e2e-'))

function ok(condition, message) {
  assert.ok(condition, message)
  checks += 1
}

function eq(actual, expected, message) {
  assert.deepEqual(actual, expected, message)
  checks += 1
}

async function ensureServer() {
  try {
    const response = await fetch(BASE)
    if (response.ok) return
  } catch { /* start below */ }
  spawnedServer = spawn('npm', ['run', 'preview'], { cwd: ROOT, stdio: 'ignore' })
  for (let i = 0; i < 100; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    try {
      const response = await fetch(BASE)
      if (response.ok) return
    } catch { /* keep waiting */ }
  }
  throw new Error(`Preview server did not answer at ${BASE}`)
}

function watch(page, label) {
  page.setDefaultTimeout(60000)
  page.setDefaultNavigationTimeout(60000)
  page.on('pageerror', (error) => errors.push(`[${label}] pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error' && !/favicon|Failed to load resource/.test(message.text())) {
      errors.push(`[${label}] console: ${message.text()}`)
    }
  })
}

async function noOverflow(page, label) {
  const value = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  ok(value.sw <= value.cw, `horizontal overflow on ${label}: ${JSON.stringify(value)}`)
}

async function toastAfter(page, action, pattern) {
  await page.evaluate(() => {
    window.__toastSeen = []
    window.__toastObserver?.disconnect?.()
    const observer = new MutationObserver(() => {
      document.querySelectorAll('.toast-v2 p').forEach((node) => {
        const text = node.textContent || ''
        if (!window.__toastSeen.includes(text)) window.__toastSeen.push(text)
      })
    })
    observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    window.__toastObserver = observer
  })
  await action()
  let text = null
  const deadline = Date.now() + 8000
  // Poll from Node instead of inside the page: right after a 3D re-render the
  // page's own rAF polling can be starved while the DOM mutation is already done.
  while (Date.now() < deadline) {
    const seen = await page.evaluate(() => window.__toastSeen || [])
    const hit = seen.find((entry) => pattern.test(entry))
    if (hit) { text = hit; break }
    await page.waitForTimeout(120)
  }
  if (!text) {
    const debug = await page.evaluate(() => ({
      name: document.querySelector('.build-name-input')?.value,
      layers: document.querySelectorAll('.modal-layer').length,
      drawers: document.querySelectorAll('.part-drawer').length,
      explorer: document.querySelectorAll('.exploded-bar').length,
      active: document.activeElement?.outerHTML?.slice(0, 180),
      toast: [...document.querySelectorAll('.toast-v2 p')].map((node) => node.textContent),
      seen: window.__toastSeen,
    }))
    console.log('DEBUG toast missing', JSON.stringify(debug))
  }
  if (!text) throw new Error(`toast did not match ${pattern}; it was never added to the DOM`)
  ok(pattern.test(text), `toast did not match ${pattern}: ${text}`)
  return text
}

async function expectCanvas(page) {
  await page.locator('.blaster-canvas-wrap canvas').waitFor({ state: 'visible' })
  await page.waitForTimeout(1100)
  const gl = await page.evaluate(() => {
    const canvas = document.querySelector('.blaster-canvas-wrap canvas')
    if (!canvas) return null
    const ctx = canvas.getContext('webgl2') || canvas.getContext('webgl')
    return ctx ? { width: canvas.width, height: canvas.height, version: ctx.getParameter(ctx.VERSION) } : null
  })
  ok(gl && gl.width > 300 && /WebGL/.test(gl.version), `WebGL canvas not available: ${JSON.stringify(gl)}`)
}

async function openLegacyBuilder(page) {
  await page.locator('.header-nav button').filter({ hasText: '3D 搭配台' }).click()
  await page.locator('.builder-v2').waitFor()
  await page.waitForTimeout(700)
}

async function closeDrawer(page) {
  if (await page.locator('.part-drawer').count()) {
    await page.locator('.drawer-close').click()
    await page.locator('.part-drawer').waitFor({ state: 'detached' })
    await page.waitForTimeout(650)
  }
}

async function openCategory(page, label) {
  await page.locator('.rail-item').filter({ hasText: label }).click()
  await page.locator('.part-drawer').waitFor({ state: 'visible' })
  await page.waitForTimeout(650)
}

async function summaryPrice(page) {
  await page.locator('.build-chip').click()
  await page.locator('.summary-sheet').waitFor({ state: 'visible' })
  await page.waitForTimeout(180)
  return (await page.locator('.sheet-price strong').innerText()).trim()
}

async function closeSummary(page) {
  await page.locator('.sheet-head .icon-btn').click()
  await page.locator('.summary-sheet').waitFor({ state: 'detached' })
  await page.waitForTimeout(150)
}

async function desktopFlow() {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, colorScheme: 'light',
    permissions: ['clipboard-read', 'clipboard-write'], acceptDownloads: true,
  })
  const page = await context.newPage()
  watch(page, 'desktop')
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })

  // ── 0. Default landing view: CC0 real model library
  await page.locator('.models-page').waitFor()
  await page.locator('.real-canvas-wrap canvas').waitFor({ state: 'visible' })
  await page.waitForTimeout(2300)
  eq(await page.locator('.models-list-item').count(), 3, 'model library shows three CC0 bases')
  eq(await page.locator('.models-list-item.is-active strong').innerText(), 'M4A1')
  ok((await page.locator('.models-page').innerText()).includes('CC0'))
  ok((await page.locator('.models-page').innerText()).includes('9,236'))
  await noOverflow(page, 'real model library desktop')
  const labCanvas = await page.locator('.real-canvas-wrap').boundingBox()
  ok(labCanvas && labCanvas.width > 500 && labCanvas.height > 500, `unexpected real-model canvas: ${JSON.stringify(labCanvas)}`)
  // 3D picking: click around the stock until the stock group is highlighted.
  let pickedStock = false
  for (const [rx, ry] of [[0.82, 0.43], [0.82, 0.48], [0.78, 0.45], [0.86, 0.42]]) {
    await page.mouse.click(labCanvas.x + labCanvas.width * rx, labCanvas.y + labCanvas.height * ry)
    await page.waitForTimeout(220)
    const badge = await page.locator('.models-stage-badge').innerText()
    if (badge.includes('后托')) { pickedStock = true; break }
  }
  ok(pickedStock, 'clicking the generated-free M4A1 stock should select 后托')
  await page.locator('.models-part-row').filter({ hasText: '弹匣' }).click()
  await page.waitForTimeout(180)
  ok((await page.locator('.models-stage-badge').innerText()).includes('弹匣'))
  await page.locator('.models-part-row').filter({ hasText: '弹匣' }).click()
  await page.locator('.models-controls button').filter({ hasText: '拆解部件' }).click()
  await page.waitForTimeout(900)
  ok((await page.locator('.models-controls').innerText()).includes('合拢部件'))
  await page.locator('.models-controls button').filter({ hasText: '合拢部件' }).click()
  await page.waitForTimeout(450)
  await page.locator('.models-list-item').filter({ hasText: 'AK-47' }).click()
  await page.waitForTimeout(1900)
  ok((await page.locator('.models-stage-title h2').innerText()).includes('AK-47'))
  eq(await page.locator('.models-part-row').count(), 5, 'AK-47 exposes five real component groups')
  await page.locator('.models-side-cta').click()
  await page.locator('.builder-v2').waitFor()
  await page.waitForTimeout(700)
  ok(await page.locator('.models-page').count() === 0, 'CTA enters the original builder')
  await page.locator('.builder-v2').waitFor()
  await expectCanvas(page)
  await page.waitForTimeout(250)

  // ── 1. Initial builder: real 3D canvas, thumbnail rail, toolbar
  ok((await page.title()).includes('TIDEKIT'), 'title contains brand')
  eq(await page.locator('.build-name-input').inputValue(), '潮汐巡航')
  eq(await page.locator('.rail-item').count(), 11)
  eq(await page.locator('.rail-thumb img').count(), 11, 'rail uses 3D rendered thumbnails')
  ok((await page.locator('.build-chip').innerText()).includes('11 项'))
  ok((await page.locator('.build-chip').innerText()).includes('TK-00000000000-00'))
  eq(await page.locator('.tool-btn').count(), 5)
  await noOverflow(page, 'desktop builder')
  ok(await page.locator('.stage-3d').isVisible(), '3D stage visible')

  // ── 2. Orbit drag must rotate the real 3D scene and must NOT open a part drawer
  const canvasBox = await page.locator('.blaster-canvas-wrap').boundingBox()
  ok(canvasBox && canvasBox.width > 900 && canvasBox.height > 700, `unexpected 3D canvas box: ${JSON.stringify(canvasBox)}`)
  const beforeDrag = await page.locator('.stage-3d').screenshot()
  await page.mouse.move(canvasBox.x + canvasBox.width * 0.55, canvasBox.y + canvasBox.height * 0.45)
  await page.mouse.down()
  await page.mouse.move(canvasBox.x + canvasBox.width * 0.55 + 150, canvasBox.y + canvasBox.height * 0.45 - 35, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(700)
  eq(await page.locator('.part-drawer').count(), 0, 'drag should not trigger a part click')
  const afterDrag = await page.locator('.stage-3d').screenshot()
  ok(!beforeDrag.equals(afterDrag), 'orbiting should visibly change the 3D stage')
  await page.locator('.round-control[aria-label="重置视角"]').click()
  await page.waitForTimeout(550)

  // D-pad moves the camera too
  const beforeDpad = await page.locator('.stage-3d').screenshot()
  await page.locator('.dpad-btn.dpad-right').click()
  await page.waitForTimeout(600)
  ok(!beforeDpad.equals(await page.locator('.stage-3d').screenshot()), 'D-pad should move the camera')
  await page.locator('.round-control[aria-label="重置视角"]').click()
  await page.waitForTimeout(550)

  // ── 3. Click a 3D part → opens its category drawer
  let clickedPart = false
  for (const [rx, ry] of [[0.545, 0.455], [0.54, 0.48], [0.52, 0.44], [0.56, 0.5]]) {
    await page.mouse.click(canvasBox.x + canvasBox.width * rx, canvasBox.y + canvasBox.height * ry)
    await page.waitForTimeout(380)
    if (await page.locator('.part-drawer').count()) { clickedPart = true; break }
  }
  ok(clickedPart, 'clicking the 3D blaster should open a part drawer')
  ok((await page.locator('.drawer-head h2').innerText()).length > 0)
  await closeDrawer(page)

  // ── 4. Drawer, compatibility lock, live price, undo / redo
  await openCategory(page, '枪管')
  eq(await page.locator('.part-card').count(), 4)
  eq(await page.locator('.part-card.is-blocked').count(), 2)
  eq(
    await page.locator('.part-card.is-blocked .part-card-body > strong').allInnerTexts(),
    ['短刃 10.5″ 管组', '轻羽 12.5″ 轻量管组'],
  )
  await toastAfter(page, () => page.locator('.part-card.is-blocked').first().click({ force: true }), /不兼容/)
  await page.locator('.part-card').filter({ hasText: '重浪 16″ 精锻管组' }).click()
  await page.waitForTimeout(550)
  ok((await page.locator('.stage-context strong').innerText()).includes('重浪 16″ 精锻管组'))
  ok(await page.locator('.part-card.is-selected').filter({ hasText: '重浪 16″ 精锻管组' }).count() === 1)
  await closeDrawer(page)
  eq(await summaryPrice(page), '¥2,200')
  await closeSummary(page)
  await page.locator('.toolbar-icon[aria-label="撤销"]').click()
  await page.waitForTimeout(350)
  eq(await summaryPrice(page), '¥2,130')
  await closeSummary(page)
  await page.locator('.toolbar-icon[aria-label="重做"]').click()
  await page.waitForTimeout(350)
  eq(await summaryPrice(page), '¥2,200')
  await closeSummary(page)
  await page.locator('.toolbar-icon[aria-label="撤销"]').click()
  await page.waitForTimeout(350)

  // ── 5. Exploded assembly with 3D anchored labels
  await page.locator('.tool-btn').filter({ hasText: '详细信息' }).click()
  await page.waitForTimeout(280)
  await page.locator('.exploded-bar').waitFor({ state: 'visible' })
  await page.waitForFunction(() => document.querySelectorAll('.model-tag').length === 10, null, { timeout: 8000 })
  await page.waitForTimeout(750)
  ok((await page.locator('.exploded-bar').innerText()).includes('11 件'))
  eq(await page.locator('.model-tag').count(), 10, 'exploded view shows ten clickable 3D labels')
  ok((await page.locator('.model-tag').allInnerTexts()).join(' ').includes('星轨 13″ 护木'))
  await page.locator('.model-tag').filter({ hasText: '机匣' }).click()
  await page.locator('.part-drawer').waitFor({ state: 'visible' })
  ok((await page.locator('.drawer-head h2').innerText()).includes('机匣'))
  ok(await page.locator('.exploded-bar').count() === 0, 'choosing a label exits exploded view')
  await closeDrawer(page)
  await page.waitForTimeout(400)

  // ── 6. Search palette (⌘K) → curated build → finish upgrade
  await page.keyboard.press(`${MOD}+k`)
  await page.locator('.search-modal').waitFor({ state: 'visible' })
  ok(await page.locator('.search-input-row input').evaluate((el) => el === document.activeElement), 'search input focused')
  await page.locator('.search-input-row input').fill('薄荷')
  await page.waitForTimeout(220)
  ok((await page.locator('.search-option').filter({ hasText: '薄荷轻影' }).count()) > 0)
  await page.locator('.search-option').filter({ hasText: '薄荷轻影' }).click()
  await page.locator('.search-modal').waitFor({ state: 'detached' })
  await page.waitForTimeout(900)
  eq(await page.locator('.build-name-input').inputValue(), '薄荷轻影')
  ok((await page.locator('.rail-item').filter({ hasText: '配色' }).getAttribute('aria-label')).includes('薄荷'))
  eq(await summaryPrice(page), '¥2,160')
  await closeSummary(page)

  await openCategory(page, '配色')
  await page.locator('.drawer-search input').fill('信号橙')
  await page.waitForTimeout(220)
  eq(await page.locator('.finish-card').count(), 1)
  await page.locator('.finish-card').click()
  await page.waitForTimeout(500)
  await closeDrawer(page)
  eq(await summaryPrice(page), '¥2,259')
  await closeSummary(page)
  ok((await page.locator('.rail-item').filter({ hasText: '配色' }).getAttribute('aria-label')).includes('信号橙'))

  // ── 7. Reset + random + saved build with captured 3D poster
  await page.locator('.rail-foot button').filter({ hasText: '默认' }).click()
  await page.waitForTimeout(500)
  eq(await page.locator('.build-name-input').inputValue(), '潮汐巡航')
  eq(await summaryPrice(page), '¥2,130')
  await closeSummary(page)

  await toastAfter(page, () => page.locator('.tool-btn').filter({ hasText: '随机搭配' }).click(), /随机灵感已生成/)
  const randomName = await page.locator('.build-name-input').inputValue()
  ok(randomName !== '潮汐巡航', 'random should rename the build')
  await page.locator('.toolbar-icon[aria-label="撤销"]').click()
  await page.waitForTimeout(500)
  eq(await page.locator('.build-name-input').inputValue(), '潮汐巡航')

  await page.locator('.save-tool').click()
  await page.waitForTimeout(950)
  ok((await page.locator('.save-tool').getAttribute('class')).includes('is-active'))
  const savedEntry = await page.evaluate(() => JSON.parse(localStorage.getItem('tidekit.saved.v1') || '[]')[0])
  ok(savedEntry && savedEntry.poster && savedEntry.poster.startsWith('data:image/jpeg'), 'saved build should include a 3D JPEG poster')
  ok(savedEntry.poster.length > 4000 && savedEntry.poster.length < 120000, 'poster should be compact')
  await page.locator('.header-saved').click()
  await page.locator('.saved-modal').waitFor({ state: 'visible' })
  await page.waitForTimeout(350)
  eq(await page.locator('.saved-card').count(), 1)
  ok((await page.locator('.saved-poster img').getAttribute('src').catch(() => '')) !== null)
  await page.locator('.saved-head .icon-btn').click()
  await page.locator('.saved-modal').waitFor({ state: 'detached' })
  // Unsave via the toolbar toggle, then save again from the export modal.
  await page.locator('.save-tool').click()
  await page.waitForTimeout(300)
  ok(!(await page.locator('.save-tool').getAttribute('class')).includes('is-active'))

  // ── 8. Export sheet with live 3D snapshot, downloadable PNG, clipboard
  await page.locator('.tool-btn').filter({ hasText: '出图' }).click()
  await page.locator('.export-modal').waitFor({ state: 'visible' })
  await page.waitForFunction(() => {
    const img = document.querySelector('.export-preview-canvas img')
    return Boolean(img && img.getAttribute('src') && img.getAttribute('src').startsWith('data:image/png'))
  })
  await page.waitForTimeout(220)
  ok((await page.locator('.export-side-v2 h2').innerText()).includes('方案图已就绪'))
  await page.locator('.export-code-row button').click()
  await page.waitForTimeout(180)
  eq(await page.evaluate(() => navigator.clipboard.readText()), 'TK-00000000000-00')
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.locator('.export-download').click(),
  ])
  const downloadPath = path.join(tmpDir, download.suggestedFilename())
  await download.saveAs(downloadPath)
  const bytes = fs.readFileSync(downloadPath)
  ok(bytes.length > 180000, `exported PNG too small: ${bytes.length}`)
  eq(bytes.subarray(1, 4).toString('ascii'), 'PNG')
  eq(bytes.readUInt32BE(16), 1600)
  eq(bytes.readUInt32BE(20), 1260)
  await page.waitForTimeout(300)
  eq(await page.locator('.export-save').innerText(), '收藏到我的方案')
  await page.locator('.export-save').click()
  await page.waitForTimeout(220)
  eq(await page.locator('.export-save').innerText(), '已收藏到我的方案')
  await page.locator('.export-side-head .icon-btn').click()
  await page.locator('.export-modal').waitFor({ state: 'detached' })
  await page.waitForTimeout(200)

  // ── 9. Share modal: clipboard link + code + restoring from shared URL
  await page.locator('.tool-btn').filter({ hasText: '分享方案' }).click()
  await page.locator('.share-modal').waitFor({ state: 'visible' })
  const shareLink = await page.locator('#share-link-input').inputValue()
  ok(shareLink.includes('?code=TK-00000000000-00') && shareLink.includes('name='), 'share link should carry code and name')
  await page.locator('.share-copy-btn').first().click()
  await page.waitForTimeout(180)
  eq(await page.evaluate(() => navigator.clipboard.readText()), shareLink)
  await page.locator('.share-head .icon-btn').click()
  await page.locator('.share-modal').waitFor({ state: 'detached' })

  const sharedPage = await context.newPage()
  watch(sharedPage, 'shared')
  await sharedPage.goto(shareLink, { waitUntil: 'networkidle' })
  await sharedPage.locator('.builder-v2').waitFor()
  await sharedPage.waitForTimeout(1100)
  eq(await sharedPage.locator('.build-name-input').inputValue(), '潮汐巡航')
  eq(new URL(sharedPage.url()).search, '', 'share query is cleaned after load')
  await sharedPage.reload({ waitUntil: 'networkidle' })
  await sharedPage.locator('.models-page').waitFor()
  await openLegacyBuilder(sharedPage)
  await sharedPage.waitForTimeout(900)
  ok((await sharedPage.locator('.build-chip').innerText()).includes('TK-00000000000-00'))
  await sharedPage.close()

  // ── 10. Theme switch survives reload
  await page.locator('.theme-toggle').click()
  await page.waitForTimeout(300)
  eq(await page.locator('html').getAttribute('data-theme'), 'dark')
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.models-page').waitFor()
  await page.waitForTimeout(500)
  eq(await page.locator('html').getAttribute('data-theme'), 'dark')
  await page.locator('.theme-toggle').click()
  await page.waitForTimeout(250)
  eq(await page.locator('html').getAttribute('data-theme'), 'light')
  await openLegacyBuilder(page)

  // ── 11. Gallery → load a 3D scheme
  await page.locator('.header-nav button').filter({ hasText: '方案库' }).click()
  await page.locator('.scheme-card').first().waitFor({ state: 'visible' })
  eq(await page.locator('.scheme-card').count(), 6)
  await noOverflow(page, 'gallery desktop')
  await page.locator('.sort-seg button').filter({ hasText: '人气排序' }).click()
  await page.waitForTimeout(250)
  eq(await page.locator('.scheme-card h2').first().innerText(), '深海重装')
  await toastAfter(page, () => page.locator('.scheme-card').first().locator('.scheme-load').click(), /已载入方案「深海重装」/)
  await page.locator('.builder-v2').waitFor()
  await expectCanvas(page)
  eq(await page.locator('.build-name-input').inputValue(), '深海重装')
  ok((await page.locator('.rail-item').filter({ hasText: '配色' }).getAttribute('aria-label')).includes('夜潜'))

  // ── 12. Catalog: 3D thumbnails, filters, search, jump into builder drawer
  await page.locator('.header-nav button').filter({ hasText: '配件库' }).click()
  await page.locator('.catalog-card-v2').first().waitFor({ state: 'visible' })
  eq(await page.locator('.catalog-card-v2').count(), 51)
  await noOverflow(page, 'catalog desktop')
  ok(await page.locator('.catalog-card-media img').count() >= 45, 'catalog uses 3D part renders')
  await page.locator('.catalog-chips button').filter({ hasText: '配色' }).click()
  await page.waitForTimeout(220)
  eq(await page.locator('.catalog-card-v2').count(), 6)
  await page.locator('.catalog-search input').fill('薄荷')
  await page.waitForTimeout(220)
  eq(await page.locator('.catalog-card-v2').count(), 1)
  await page.locator('.catalog-search button').click()
  await page.locator('.catalog-chips button').filter({ hasText: '全部' }).click()
  await page.locator('.catalog-search input').fill('碳纤')
  await page.waitForTimeout(220)
  ok((await page.locator('.catalog-card-v2').count()) >= 3, 'carbon search should return several parts')
  await page.locator('.catalog-card-v2').filter({ hasText: 'TX-04 碳纤机匣' }).click()
  await page.locator('.builder-v2').waitFor()
  await page.locator('.part-drawer').waitFor({ state: 'visible' })
  ok((await page.locator('.drawer-head h2').innerText()).includes('机匣'))
  await noOverflow(page, 'builder with drawer after catalog jump')
  await closeDrawer(page)

  // ── 13. Guide page
  await page.locator('.header-nav button').filter({ hasText: '使用说明' }).click()
  await page.locator('.guide-step-v2').first().waitFor({ state: 'visible' })
  eq(await page.locator('.guide-step-v2').count(), 3)
  eq(await page.locator('.faq-list-v2 details').count(), 5)
  await noOverflow(page, 'guide desktop')
  await page.locator('.guide-head-actions .btn').click()
  await page.locator('.builder-v2').waitFor()
  await page.waitForTimeout(850)

  // ── 14. Saved modal: invalid code, code restore, delete
  await page.locator('.header-saved').click()
  await page.locator('.saved-modal').waitFor({ state: 'visible' })
  await page.locator('.code-loader input').fill('not-a-code')
  await page.locator('.code-loader button').click()
  await page.waitForTimeout(200)
  ok((await page.locator('.code-error').innerText()).includes('无效'))
  await page.locator('.code-loader input').fill('TK-00000000000-00')
  await page.locator('.code-loader button').click()
  await page.locator('.saved-modal').waitFor({ state: 'detached' })
  await page.waitForTimeout(850)
  eq(await summaryPrice(page), '¥2,130')
  await closeSummary(page)
  ok((await page.locator('.build-name-input').inputValue()).startsWith('潮汐银'))

  await page.locator('.header-saved').click()
  await page.locator('.saved-modal').waitFor({ state: 'visible' })
  await page.waitForTimeout(200)
  ok((await page.locator('.saved-card').count()) >= 1)
  const cardsBefore = await page.locator('.saved-card').count()
  await page.locator('.saved-delete').first().click()
  await page.waitForTimeout(300)
  eq(await page.locator('.saved-card').count(), cardsBefore - 1)
  await page.locator('.saved-head .icon-btn').click()

  await context.close()
}

async function mobileFlow() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    colorScheme: 'light', permissions: ['clipboard-read', 'clipboard-write'],
  })
  const page = await context.newPage()
  watch(page, 'mobile')
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.locator('.models-page').waitFor()
  await page.locator('.real-canvas-wrap canvas').waitFor({ state: 'visible' })
  await page.waitForTimeout(2000)
  await noOverflow(page, 'mobile real model library')
  eq(await page.locator('.models-list-item').count(), 3)
  ok(await page.locator('.models-part-row').first().isVisible(), 'real components list visible on mobile')
  await page.locator('.menu-trigger').click()
  await page.locator('.mobile-menu-nav button').filter({ hasText: '3D 搭配台' }).click()
  await page.locator('.builder-v2').waitFor()
  await expectCanvas(page)
  await page.waitForTimeout(300)
  await noOverflow(page, 'mobile builder')
  eq(await page.locator('.rail-item').count(), 11)
  eq(await page.locator('.tool-btn').count(), 5)
  eq(await page.locator('.header-nav').evaluate((el) => getComputedStyle(el).display), 'none')
  ok(await page.locator('.menu-trigger').isVisible(), 'mobile menu trigger visible')

  // horizontal rail, bottom sheet, fixed above header, pick a part
  await page.locator('.rail-item').filter({ hasText: '护木' }).click()
  await page.locator('.part-drawer').waitFor({ state: 'visible' })
  const layers = await page.evaluate(() => ({
    drawer: Number(getComputedStyle(document.querySelector('.part-drawer')).zIndex),
    backdrop: Number(getComputedStyle(document.querySelector('.drawer-backdrop')).zIndex),
    header: Number(getComputedStyle(document.querySelector('.app-header')).zIndex),
  }))
  ok(layers.drawer > layers.header && layers.backdrop > layers.header, `mobile sheet layering wrong: ${JSON.stringify(layers)}`)
  eq(await page.locator('.part-drawer').evaluate((el) => getComputedStyle(el).position), 'fixed')
  eq(await page.locator('.part-card').count(), 5)
  await page.locator('.part-card').filter({ hasText: '潮汐 10″ 镂空护木' }).click()
  await page.waitForTimeout(550)
  await closeDrawer(page)
  eq(await summaryPrice(page), '¥2,070')
  await closeSummary(page)
  await noOverflow(page, 'mobile builder after part swap')

  // mobile menu → gallery → builder
  await page.locator('.menu-trigger').click()
  await page.locator('.mobile-menu').waitFor({ state: 'visible' })
  await page.locator('.mobile-menu-nav button').filter({ hasText: '方案库' }).click()
  await page.locator('.scheme-card').first().waitFor({ state: 'visible' })
  await page.waitForTimeout(250)
  eq(await page.locator('.scheme-card').count(), 6)
  await noOverflow(page, 'mobile gallery')
  await page.locator('.menu-trigger').click()
  await page.locator('.mobile-menu-nav button').filter({ hasText: '3D 搭配台' }).click()
  await page.locator('.builder-v2').waitFor()
  await page.waitForTimeout(900)

  // mobile export sheet can be closed
  await page.locator('.tool-btn[title="生成配置单"]').click()
  await page.locator('.export-modal').waitFor({ state: 'visible' })
  await page.waitForFunction(() => {
    const img = document.querySelector('.export-preview-canvas img')
    return Boolean(img && img.getAttribute('src') && img.getAttribute('src').startsWith('data:image/png'))
  })
  ok(await page.locator('.export-side-head .icon-btn').isVisible(), 'export close button visible on mobile')
  await page.locator('.export-side-head .icon-btn').click()
  await page.locator('.export-modal').waitFor({ state: 'detached' })

  // mobile search + escape
  await page.locator('.header-search').click()
  await page.locator('.search-modal').waitFor({ state: 'visible' })
  await page.locator('.search-input-row input').fill('红点')
  await page.waitForTimeout(200)
  ok((await page.locator('.search-option').first().innerText()).includes('红点'))
  await page.keyboard.press('Escape')
  await page.locator('.search-modal').waitFor({ state: 'detached' })

  // saved sheet
  await page.locator('.header-saved').click()
  await page.locator('.saved-modal').waitFor({ state: 'visible' })
  ok(await page.locator('.saved-head .icon-btn').isVisible())
  await page.locator('.saved-head .icon-btn').click()

  // mobile guide
  await page.locator('.menu-trigger').click()
  await page.locator('.mobile-menu-nav button').filter({ hasText: '使用说明' }).click()
  await page.locator('.guide-step-v2').first().waitFor({ state: 'visible' })
  await page.waitForTimeout(250)
  await noOverflow(page, 'mobile guide')
  await page.locator('.guide-head-actions .btn').click()
  await page.locator('.builder-v2').waitFor()
  await page.waitForTimeout(700)
  await context.close()
}

async function main() {
  await ensureServer()
  browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-gpu'] })
  await desktopFlow()
  await mobileFlow()
  eq(errors.length, 0, `runtime errors captured:\n${errors.join('\n')}`)
  console.log(`\nE2E passed: ${checks} checks`)
  console.log(`Preview tested at ${BASE}`)
}

main()
  .catch((error) => {
    console.error('\nE2E FAILED:', error)
    if (errors.length) console.error('\nCaptured runtime errors:\n' + errors.join('\n'))
    process.exitCode = 1
  })
  .finally(async () => {
    if (browser) await browser.close().catch(() => undefined)
    if (spawnedServer) spawnedServer.kill('SIGTERM')
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })
