import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import JSZip from 'jszip'
import assimpjs from 'assimpjs'
import { inspectGlb } from './glb.mjs'
import { MODELS_DIR, ensureStorage } from './store.mjs'

const MAX_UNCOMPRESSED = 300 * 1024 * 1024
const MAX_FILES = 200
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'tga', 'tif', 'tiff', 'exr']
// Ordered by how reliably the geometry/material data survives a conversion.
const MODEL_EXTS = ['glb', 'gltf', 'fbx', 'obj', 'dae', 'stl', '3ds', 'ply', 'x3d', 'x', 'off', 'ac', 'blend']
const MODEL_PRIORITY = new Map(MODEL_EXTS.map((ext, index) => [ext, index]))
const SUPPORTED_LABEL = 'GLB / glTF / FBX / OBJ(+MTL) / STL / DAE / 3DS / PLY / X3D / ZIP 贴图包'
export const SUPPORTED_FORMATS = ['glb', 'gltf', 'fbx', 'obj', 'dae', 'stl', '3ds', 'ply', 'x3d', 'x', 'zip']

export class ImportError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'ImportError'
    this.status = status
  }
}

function extOf(name) {
  return path.extname(String(name || '')).slice(1).toLowerCase()
}

function cleanRelPath(name) {
  const parts = String(name || '').replace(/\\/g, '/').split('/').filter((part) => part && part !== '.' && part !== '..')
  if (!parts.length) return 'file.bin'
  return parts.join('/')
}

function uniquePath(name, used) {
  if (!used.has(name)) { used.add(name); return name }
  const ext = path.extname(name)
  const base = name.slice(0, name.length - ext.length)
  let i = 2
  while (used.has(`${base}-${i}${ext}`)) i += 1
  const next = `${base}-${i}${ext}`
  used.add(next)
  return next
}

function humanize(name) {
  return String(name || '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function titleFromFile(name) {
  const raw = path.basename(name, path.extname(name))
  const human = humanize(raw)
  return human || '未命名模型'
}

function slugFromName(name) {
  const ascii = String(name || '').normalize('NFKD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase()
  return (ascii || 'model').slice(0, 32)
}

async function readUploads(uploads) {
  if (!uploads?.length) throw new ImportError('没有收到模型文件。请选择 GLB / FBX / OBJ / STL 等模型文件，或把模型与贴图一起压成 ZIP。')
  const files = []
  const used = new Set()
  let total = 0

  const addFile = (name, data) => {
    total += data.length
    if (total > MAX_UNCOMPRESSED) throw new ImportError('解压后的素材总大小超过 300 MB 限制。')
    if (files.length >= MAX_FILES) throw new ImportError('素材文件数量超过 200 个限制。')
    files.push({ name: uniquePath(name, used), data })
  }

  for (const upload of uploads) {
    const data = await fs.readFile(upload.path)
    const original = upload.originalname || 'upload.bin'
    if (extOf(original) === 'zip') {
      let zip
      try { zip = await JSZip.loadAsync(data) } catch { throw new ImportError(`ZIP 读取失败：${original}`) }
      for (const entry of Object.values(zip.files)) {
        if (entry.dir) continue
        const normalized = entry.name.replace(/\\/g, '/')
        if (normalized.includes('__MACOSX') || /(^|\/)\.DS_Store$/.test(normalized)) continue
        const name = cleanRelPath(normalized)
        const content = await entry.async('nodebuffer')
        addFile(name, content)
      }
    } else {
      addFile(cleanRelPath(original), data)
    }
  }
  if (!files.length) throw new ImportError('上传包中没有可用文件。')
  return files
}

async function getAssimp() {
  const ajs = await assimpjs()
  return ajs
}

function pickMainFile(files) {
  const candidates = files
    .map((file) => ({ file, ext: extOf(file.name), priority: MODEL_PRIORITY.get(extOf(file.name)) }))
    .filter((item) => item.priority != null)
  if (!candidates.length) {
    throw new ImportError(`未找到 3D 模型主文件。支持：${SUPPORTED_LABEL}。`)
  }
  candidates.sort((a, b) => a.priority - b.priority || a.file.name.length - b.file.name.length || a.file.name.localeCompare(b.file.name))
  return { file: candidates[0].file, ext: candidates[0].ext }
}

/**
 * Convert uploaded source files (or one ZIP) to one normalized GLB, keep the
 * originals next to it and return a draft model-library record.
 */
export async function importUploads(uploads) {
  await ensureStorage()
  const startedAt = Date.now()
  const files = await readUploads(uploads)
  const main = pickMainFile(files)
  const imageSourceCount = files.filter((file) => IMAGE_EXTS.includes(extOf(file.name))).length

  let glb
  let via
  let warnings = []
  if (main.ext === 'glb') {
    glb = main.file.data
    via = '原始 GLB · 直接校验'
  } else {
    const ajs = await getAssimp()
    const fileList = new ajs.FileList()
    for (const file of files) fileList.AddFile(file.name, new Uint8Array(file.data.buffer, file.data.byteOffset, file.data.byteLength))
    let result
    try {
      result = ajs.ConvertFileList(fileList, 'glb2')
    } catch (error) {
      throw new ImportError(`格式转换引擎异常：${error.message || error}`)
    }
    if (!result.IsSuccess() || result.FileCount() === 0) {
      throw new ImportError(`无法把 ${main.ext.toUpperCase()} 转换为 GLB：${result.GetErrorCode?.() || '未知错误'}`)
    }
    glb = Buffer.from(result.GetFile(0).GetContent())
    via = `Assimp → GLB · 源格式 ${main.ext.toUpperCase()}`
  }

  let info
  try {
    info = inspectGlb(glb)
  } catch (error) {
    throw new ImportError(`转换结果不是有效的 GLB：${error.message}`)
  }
  if (!info.totalTris) throw new ImportError('模型转换后没有任何可渲染的三角面。')

  if (info.stats.images === 0) {
    const hint = imageSourceCount
      ? '源文件中带入了贴图，但模型材质没有引用它们。请确认 FBX / OBJ+MTL 内的贴图关系完整后重试（比如把带有 Base Color / Normal 命名的贴图和模型一起上传，或先在建模软件里绑定材质）。'
      : '未检测到嵌入贴图；请把模型与贴图一起放进 ZIP 上传，并确认模型材质里引用了贴图。'
    warnings.push(`没有检测到贴图，预览将使用材质默认色。${hint}`)
  }
  if (!info.parts.length) {
    warnings.push('模型没有可引用的命名网格，后台可以预览，但暂不能发布到可拆解模型库。')
  }

  const idBase = slugFromName(path.basename(main.file.name, path.extname(main.file.name)))
  const id = `${idBase}-${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`
  const folder = path.join(MODELS_DIR, id)
  await fs.mkdir(folder, { recursive: true })
  await fs.writeFile(path.join(folder, 'model.glb'), glb)

  const sourceDir = path.join(folder, 'source')
  for (const file of files) {
    const target = path.resolve(sourceDir, file.name)
    if (!target.startsWith(`${path.resolve(sourceDir)}${path.sep}`)) continue
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, file.data)
  }

  const title = titleFromFile(main.file.name)
  const now = Date.now()
  const originalBytes = files.reduce((sum, file) => sum + file.data.length, 0)
  const record = {
    id,
    status: 'draft',
    name: title,
    fullName: title,
    eyebrow: `IMPORTED / ${main.ext.toUpperCase()}`,
    file: `/uploads/models/${id}/model.glb`,
    lengthMm: info.lengthMm,
    totalTris: info.totalTris,
    groupCount: info.groupCount,
    parts: info.parts,
    credit: '待补充',
    sourceLabel: `本地导入 · ${path.basename(main.file.name)}`,
    sourceUrl: '',
    license: '待确认',
    licenseUrl: '',
    via,
    note: `由 ${path.basename(main.file.name)} 通过模型导入后台生成。`,
    createdAt: now,
    updatedAt: now,
    originalFormat: main.ext.toUpperCase(),
    originalFile: main.file.name,
    originalSize: originalBytes,
    convertedSize: glb.length,
    stats: info.stats,
    warnings,
    fileCount: files.length,
    mainFileHash: crypto.createHash('sha256').update(main.file.data).digest('hex'),
    conversionMs: Date.now() - startedAt,
  }
  return record
}

