/** Minimal, dependency-free glTF-binary inspector for the import console. */
import * as THREE from 'three'

const GLB_MAGIC = 0x46546c67
const JSON_CHUNK = 0x4e4f534a

export function parseGlb(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 20) throw new Error('Not a GLB file (too short)')
  if (buffer.readUInt32LE(0) !== GLB_MAGIC) throw new Error('Not a GLB file (bad magic)')
  const version = buffer.readUInt32LE(4)
  if (version !== 2) throw new Error(`Unsupported glTF binary version ${version}`)
  const totalLength = buffer.readUInt32LE(8)
  if (totalLength > buffer.length) throw new Error('Truncated GLB file')
  let offset = 12
  let json = null
  while (offset + 8 <= totalLength) {
    const length = buffer.readUInt32LE(offset)
    const type = buffer.readUInt32LE(offset + 4)
    const start = offset + 8
    if (type === JSON_CHUNK) {
      const text = buffer.subarray(start, start + length).toString('utf8').replace(/\0+$/g, '').trim()
      json = JSON.parse(text)
      break
    }
    offset = start + length
  }
  if (!json) throw new Error('GLB JSON chunk missing')
  return json
}

function humanizeName(name) {
  return String(name || '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Count triangles for a glTF primitive. */
function primitiveTriangles(primitive, accessors) {
  const mode = primitive.mode ?? 4
  if (![4, 5, 6].includes(mode)) return 0
  const position = accessors[primitive.attributes?.POSITION]
  const index = primitive.indices != null ? accessors[primitive.indices] : null
  const count = index ? index.count : position?.count || 0
  if (mode === 4) return Math.floor(count / 3)
  return mode === 5 ? Math.max(0, count - 2) : Math.max(0, count - 2)
}

/**
 * @param {Buffer} buffer
 * @returns {{totalTris:number,groupCount:number,parts:Array<{id:string,label:string,en:string,nodes:string[],tri:number,offset:[number,number,number]}>,stats:object,lengthMm:number,size:number[]}}
 */
export function inspectGlb(buffer) {
  const json = parseGlb(buffer)
  const accessors = json.accessors || []
  const meshes = json.meshes || []
  const nodes = json.nodes || []
  const meshTris = meshes.map((mesh) => (mesh.primitives || []).reduce((sum, primitive) => sum + primitiveTriangles(primitive, accessors), 0))
  const totalTris = meshTris.reduce((sum, count) => sum + count, 0)

  const parent = new Array(nodes.length).fill(-1)
  nodes.forEach((node, index) => {
    for (const child of node.children || []) if (child >= 0 && child < nodes.length) parent[child] = index
  })
  const hasMeshAncestor = (index) => {
    let current = parent[index]
    while (current >= 0) {
      if (nodes[current]?.mesh != null) return true
      current = parent[current]
    }
    return false
  }
  const subtreeTris = (index) => {
    const node = nodes[index]
    let count = node.mesh != null ? meshTris[node.mesh] || 0 : 0
    for (const child of node.children || []) count += subtreeTris(child)
    return count
  }
  const meshRoots = nodes
    .map((node, index) => ({ node, index }))
    .filter(({ node, index }) => node.mesh != null && !hasMeshAncestor(index))

  // Without named nodes an auto-group cannot be referenced reliably by the
  // interactive viewer. Keep counting them in stats, only name-addressable roots
  // become public "parts".
  const parts = meshRoots
    .filter(({ node }) => typeof node.name === 'string' && node.name.trim())
    .map(({ node, index }, partIndex) => {
      const en = node.name.trim()
      return {
        id: `part-${partIndex + 1}`,
        label: humanizeName(en) || `部件 ${partIndex + 1}`,
        en,
        nodes: [en],
        tri: Math.round(subtreeTris(index)),
        offset: [0, 0, 0],
      }
    })

  // Transform-aware world bounding box. Accessor extents are in each mesh's
  // local coordinate system; FBX→glTF imports commonly carry a 0.01 root scale
  // and a 90° rotation, so accumulating raw accessor bounds would report a
  // 43 metre M4A1 instead of its real 0.86 m.
  let min = [Infinity, Infinity, Infinity]
  let max = [-Infinity, -Infinity, -Infinity]
  const sceneRoots = (json.scenes?.[json.scene ?? 0]?.nodes) || nodes.map((_, i) => i)
  const identity = new THREE.Matrix4()
  const composeNode = (node) => {
    const matrix = new THREE.Matrix4()
    if (Array.isArray(node.matrix) && node.matrix.length === 16) matrix.fromArray(node.matrix)
    else {
      const translation = new THREE.Vector3().fromArray(node.translation || [0, 0, 0])
      const rotation = new THREE.Quaternion().fromArray(node.rotation || [0, 0, 0, 1])
      const scale = new THREE.Vector3().fromArray(node.scale || [1, 1, 1])
      matrix.compose(translation, rotation, scale)
    }
    return matrix
  }
  const corner = new THREE.Vector3()
  const walk = (index, parentMatrix) => {
    const node = nodes[index]
    if (!node) return
    const world = new THREE.Matrix4().multiplyMatrices(parentMatrix, composeNode(node))
    if (node.mesh != null) {
      for (const primitive of meshes[node.mesh]?.primitives || []) {
        const accessor = accessors[primitive.attributes?.POSITION]
        if (!accessor?.min || !accessor?.max) continue
        for (let cornerIndex = 0; cornerIndex < 8; cornerIndex += 1) {
          corner.set(
            cornerIndex & 1 ? accessor.max[0] : accessor.min[0],
            cornerIndex & 2 ? accessor.max[1] : accessor.min[1],
            cornerIndex & 4 ? accessor.max[2] : accessor.min[2],
          ).applyMatrix4(world)
          for (let i = 0; i < 3; i += 1) {
            min[i] = Math.min(min[i], corner.getComponent(i))
            max[i] = Math.max(max[i], corner.getComponent(i))
          }
        }
      }
    }
    for (const child of node.children || []) walk(child, world)
  }
  for (const root of sceneRoots) walk(root, identity)
  const size = min.every(Number.isFinite) ? [max[0] - min[0], max[1] - min[1], max[2] - min[2]] : [0, 0, 0]
  // Some FBX/OBJ exporters keep centimetre-scale units in a glTF container.
  // For gun-scale props, a > 5 m long edge is almost certainly cm. Correct it
  // for the displayed dimension without changing the source geometry.
  const rawLongest = Math.max(...size)
  const normalizedLongest = rawLongest > 5 ? rawLongest / 100 : rawLongest
  const lengthMm = Math.round(normalizedLongest * 1000)

  return {
    totalTris,
    groupCount: parts.length,
    parts,
    lengthMm: Number.isFinite(lengthMm) ? lengthMm : 0,
    stats: {
      nodes: nodes.length,
      meshes: meshes.length,
      meshNodes: meshRoots.length,
      materials: (json.materials || []).length,
      images: (json.images || []).length,
      textures: (json.textures || []).length,
      animations: (json.animations || []).length,
      scenes: (json.scenes || []).length,
      size,
    },
    size,
  }
}

export function glbIsCompressed(buffer) {
  try {
    const json = parseGlb(buffer)
    const required = new Set([...(json.extensionsRequired || []), ...(json.extensionsUsed || [])])
    return ['KHR_draco_mesh_compression', 'EXT_meshopt_compression', 'KHR_mesh_quantization'].filter((name) => required.has(name))
  } catch { return [] }
}
