import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Pt = [number, number]

export function shapeFromPoints(points: Pt[], holes: Pt[][] = []): THREE.Shape {
  const shape = new THREE.Shape()
  points.forEach(([x, y], index) => {
    if (index === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  })
  shape.closePath()
  for (const hole of holes) {
    const path = new THREE.Path()
    hole.forEach(([x, y], index) => {
      if (index === 0) path.moveTo(x, y)
      else path.lineTo(x, y)
    })
    path.closePath()
    shape.holes.push(path)
  }
  return shape
}

export function roundedRectPath(cx: number, cy: number, w: number, h: number, r: number, path = new THREE.Path()): THREE.Path {
  const x = cx - w / 2
  const y = cy - h / 2
  const radius = Math.min(r, w / 2, h / 2)
  path.moveTo(x + radius, y)
  path.lineTo(x + w - radius, y)
  path.absarc(x + w - radius, y + radius, radius, -Math.PI / 2, 0, false)
  path.lineTo(x + w, y + h - radius)
  path.absarc(x + w - radius, y + h - radius, radius, 0, Math.PI / 2, false)
  path.lineTo(x + radius, y + h)
  path.absarc(x + radius, y + h - radius, radius, Math.PI / 2, Math.PI, false)
  path.lineTo(x, y + radius)
  path.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5, false)
  path.closePath()
  return path
}

export function roundedRectShape(cx: number, cy: number, w: number, h: number, r: number): THREE.Shape {
  return roundedRectPath(cx, cy, w, h, r, new THREE.Shape()) as THREE.Shape
}

export function addHole(shape: THREE.Shape, points: Pt[]) {
  const hole = new THREE.Path()
  points.forEach(([x, y], index) => {
    if (index === 0) hole.moveTo(x, y)
    else hole.lineTo(x, y)
  })
  hole.closePath()
  shape.holes.push(hole)
}

export function addRoundedHole(shape: THREE.Shape, cx: number, cy: number, w: number, h: number, r: number) {
  shape.holes.push(roundedRectPath(cx, cy, w, h, r))
}

export interface ExtrudeOptions {
  depth: number
  bevel?: number
  bevelSegments?: number
  curveSegments?: number
}

export function extrudeShape(shape: THREE.Shape, options: ExtrudeOptions): THREE.BufferGeometry {
  const depth = options.depth
  const bevel = options.bevel ?? 0.025
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    curveSegments: options.curveSegments ?? 14,
    bevelEnabled: bevel > 0,
    bevelSegments: options.bevelSegments ?? 3,
    bevelSize: bevel,
    bevelThickness: bevel,
  })
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  return geometry
}

export interface BoxSpec {
  size: [number, number, number]
  pos: [number, number, number]
  rot?: [number, number, number]
}

export function mergedBoxes(specs: BoxSpec[]): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = []
  for (const spec of specs) {
    const geometry = new THREE.BoxGeometry(...spec.size)
    const matrix = new THREE.Matrix4()
    const rotation = new THREE.Euler(...(spec.rot ?? [0, 0, 0]))
    matrix.compose(new THREE.Vector3(...spec.pos), new THREE.Quaternion().setFromEuler(rotation), new THREE.Vector3(1, 1, 1))
    geometry.applyMatrix4(matrix)
    pieces.push(geometry)
  }
  const merged = mergeGeometries(pieces, false) ?? pieces[0]
  pieces.forEach((piece) => piece.dispose())
  return merged
}

/** Picatinny-style rail teeth + base bar in one draw call. */
export function railGeometry(xStart: number, xEnd: number, topY: number, z = 0, depth = 0.23): THREE.BufferGeometry {
  const length = Math.max(0.01, xEnd - xStart)
  const specs: BoxSpec[] = [
    { size: [length, 0.055, depth * 0.72], pos: [(xStart + xEnd) / 2, topY + 0.0275, z] },
  ]
  const pitch = 0.13
  const toothW = 0.075
  const count = Math.floor((length - 0.03) / pitch)
  const start = xStart + (length - (count - 1) * pitch - toothW) / 2
  for (let i = 0; i < count; i += 1) {
    specs.push({
      size: [toothW, 0.055, depth],
      pos: [start + toothW / 2 + i * pitch, topY + 0.0825, z],
    })
  }
  return mergedBoxes(specs)
}

/** Underslung accessory rail whose teeth point down. */
export function underRailGeometry(xStart: number, xEnd: number, z = 0, depth = 0.22): THREE.BufferGeometry {
  const length = Math.max(0.01, xEnd - xStart)
  const specs: BoxSpec[] = [
    { size: [length, 0.052, depth * 0.72], pos: [(xStart + xEnd) / 2, 0.061, z] },
  ]
  const pitch = 0.13
  const toothW = 0.075
  const count = Math.floor((length - 0.03) / pitch)
  const start = xStart + (length - (count - 1) * pitch - toothW) / 2
  for (let i = 0; i < count; i += 1) {
    specs.push({
      size: [toothW, 0.05, depth],
      pos: [start + toothW / 2 + i * pitch, 0.012, z],
    })
  }
  return mergedBoxes(specs)
}

export function mergeTransformed(parts: { geometry: THREE.BufferGeometry; pos?: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number] }[]): THREE.BufferGeometry {
  const transformed = parts.map(({ geometry, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] }) => {
    const clone = geometry.clone()
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...scale),
    )
    clone.applyMatrix4(matrix)
    return clone
  })
  const merged = mergeGeometries(transformed, false) ?? transformed[0]
  parts.forEach((part) => part.geometry.dispose())
  transformed.forEach((clone) => clone.dispose())
  return merged
}
