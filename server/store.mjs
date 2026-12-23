import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const STORAGE_DIR = path.join(ROOT, 'server', 'storage')
export const MODELS_DIR = path.join(STORAGE_DIR, 'models')
export const TMP_DIR = path.join(STORAGE_DIR, '_tmp')
const DATA_FILE = path.join(STORAGE_DIR, 'models.json')

export function ensureStorage() {
  for (const dir of [STORAGE_DIR, MODELS_DIR, TMP_DIR]) fs.mkdirSync(dir, { recursive: true })
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify({ imports: [] }, null, 2))
}

export function readAll() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))
    if (Array.isArray(parsed)) return { imports: parsed }
    if (parsed && Array.isArray(parsed.imports)) return parsed
  } catch (error) {
    console.error('[store] failed to read models.json:', error.message)
  }
  return { imports: [] }
}

export function listImports() { return readAll().imports }
export function getImport(id) { return readAll().imports.find((item) => item.id === id) || null }
export function listPublished() { return readAll().imports.filter((item) => item.status === 'published') }

function writeAll(data) {
  const tmp = `${DATA_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2))
  fs.renameSync(tmp, DATA_FILE)
}

export function addImport(record) {
  const data = readAll()
  data.imports.unshift(record)
  writeAll(data)
  return record
}

export function updateImport(id, patch) {
  const data = readAll()
  const index = data.imports.findIndex((item) => item.id === id)
  if (index < 0) return null
  data.imports[index] = { ...data.imports[index], ...patch, updatedAt: Date.now() }
  writeAll(data)
  return data.imports[index]
}

export function removeImport(id) {
  const data = readAll()
  const record = data.imports.find((item) => item.id === id)
  if (!record) return null
  data.imports = data.imports.filter((item) => item.id !== id)
  writeAll(data)
  if (/^[a-z0-9-]+$/.test(id)) {
    const target = path.resolve(MODELS_DIR, id)
    if (target.startsWith(`${path.resolve(MODELS_DIR)}${path.sep}`)) fs.rmSync(target, { recursive: true, force: true })
  }
  return record
}
