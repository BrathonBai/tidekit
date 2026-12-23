import { createContext, useContext, useEffect, useMemo, useRef, type DependencyList, type ReactNode } from 'react'
import * as THREE from 'three'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import {
  CATEGORY_MAP,
  CATEGORY_ORDER,
  FINISH_MAP,
  PART_MAP,
  type CategoryId,
  type PartOption,
} from '../data/catalog'
import type { Selection } from '../lib/build'
import { useDecalTexture, useModelMaterials, roleMaterial, type ModelMaterials } from './materials'
import {
  addHole,
  addRoundedHole,
  extrudeShape,
  mergedBoxes,
  railGeometry,
  roundedRectShape,
  shapeFromPoints,
  underRailGeometry,
  type BoxSpec,
  type Pt,
} from './geometry'

/* ───────────────────────────── coordinates & shared context ───────────────────────────── */
const RX0 = -0.92
const RX1 = 1.0
const RAIL_Y = 0.63
const RAIL_TOP = 0.745
const BARREL_Y = 0.38
const TUBE_Y = 0.42
const PI = Math.PI

export interface Geo3 {
  guardLen: number
  barrelLen: number
  guardEnd: number
  barrelEnd: number
  foreX: number
  lightX: number
}

export function getGeo(selection: Selection): Geo3 {
  const guardLen = PART_MAP[selection.handguard]?.metrics?.length ?? 13
  const barrelLen = PART_MAP[selection.barrel]?.metrics?.length ?? 14.5
  const guardEnd = RX0 - guardLen * 0.125
  const barrelEnd = RX0 - barrelLen * 0.125
  return {
    guardLen,
    barrelLen,
    guardEnd,
    barrelEnd,
    foreX: guardEnd + 0.1 + guardLen * 0.125 * 0.58,
    lightX: guardEnd + 0.27,
  }
}

const ModelContext = createContext<{ materials: ModelMaterials } | null>(null)
function useMats(): ModelMaterials {
  const context = useContext(ModelContext)
  if (!context) throw new Error('Model materials are missing')
  return context.materials
}

function useBuffer(factory: () => THREE.BufferGeometry | null, deps: DependencyList) {
  const geometry = useMemo(() => factory() ?? undefined, deps)
  useEffect(() => () => {
    geometry?.dispose()
  }, [geometry])
  return geometry
}

function isLightHex(hex: string): boolean {
  const color = new THREE.Color(hex)
  return color.r * 0.299 + color.g * 0.587 + color.b * 0.114 > 0.42
}

type V3 = [number, number, number]

/* ───────────────────────────── tiny geometry primitives ───────────────────────────── */
function RBox({
  size, pos = [0, 0, 0], rot = [0, 0, 0], mat, radius = 0.025, smoothness = 3, cast = true,
}: {
  size: V3; pos?: V3; rot?: V3; mat: THREE.Material; radius?: number; smoothness?: number; cast?: boolean
}) {
  return (
    <RoundedBox
      args={size}
      radius={Math.min(radius, Math.min(...size) * 0.48)}
      smoothness={smoothness}
      position={pos}
      rotation={rot}
      material={mat}
      castShadow={cast}
      receiveShadow
    />
  )
}

function Cyl({
  rt, rb, height, pos = [0, 0, 0], rot = [0, 0, 0], mat, sides = 24, cast = true,
}: {
  rt: number; rb?: number; height: number; pos?: V3; rot?: V3; mat: THREE.Material; sides?: number; cast?: boolean
}) {
  return (
    <mesh position={pos} rotation={rot} material={mat} castShadow={cast} receiveShadow>
      <cylinderGeometry args={[rt, rb ?? rt, height, sides]} />
    </mesh>
  )
}

function Ring({
  radius, tube = 0.02, pos, rot = [0, PI / 2, 0], mat, segments = 36,
}: {
  radius: number; tube?: number; pos: V3; rot?: V3; mat: THREE.Material; segments?: number
}) {
  return (
    <mesh position={pos} rotation={rot} material={mat} castShadow receiveShadow>
      <torusGeometry args={[radius, tube, 10, segments]} />
    </mesh>
  )
}

function Sphere({ radius, pos, mat }: { radius: number; pos: V3; mat: THREE.Material }) {
  return (
    <mesh position={pos} material={mat} castShadow>
      <sphereGeometry args={[radius, 16, 12]} />
    </mesh>
  )
}

function rotatedRect(cx: number, cy: number, w: number, h: number, angle: number): Pt[] {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [
    cx + x * cos - y * sin,
    cy + x * sin + y * cos,
  ] as Pt)
}

/* ───────────────────────────── receiver & trigger group ───────────────────────────── */
function Receiver3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.receiver]
  const id = opt.id
  const variant = id === 'rec-comp' ? 'TX-03' : id === 'rec-skeleton' ? 'TX-02' : id === 'rec-carbon' ? 'TX-04' : 'TX-01'
  const bodyMat = roleMaterial(opt.colorRole, mats)
  const decal = useDecalTexture('TIDEKIT', `${variant} / GEL LAB`, isLightHex(FINISH_MAP[selection.finish].base) ? '#1b2233' : '#edf0f8')

  const upperGeom = useBuffer(() => {
    const shape = shapeFromPoints([
      [-0.92, 0.58], [-0.86, 0.635], [-0.3, 0.635], [-0.23, 0.615],
      [0.9, 0.615], [0.99, 0.54], [0.99, 0.16], [0.93, 0.1],
      [-0.86, 0.1], [-0.92, 0.17],
    ])
    if (id === 'rec-skeleton') {
      addRoundedHole(shape, -0.67, 0.345, 0.135, 0.13, 0.04)
      addRoundedHole(shape, -0.48, 0.345, 0.135, 0.13, 0.04)
      addRoundedHole(shape, -0.29, 0.345, 0.09, 0.13, 0.04)
    }
    return extrudeShape(shape, { depth: 0.53, bevel: 0.032 })
  }, [id])

  const lowerGeom = useBuffer(() => {
    const shape = shapeFromPoints([
      [-0.9, 0.15], [0.98, 0.15], [0.98, -0.06], [0.93, -0.21], [0.93, -0.27],
      [0.52, -0.235], [0.46, -0.19], [0.13, -0.21], [0.06, -0.165], [-0.04, -0.19],
      [-0.065, -0.34], [-0.105, -0.68], [-0.155, -0.775], [-0.6, -0.775],
      [-0.675, -0.69], [-0.675, -0.34], [-0.74, -0.16], [-0.9, -0.08],
    ])
    if (id === 'rec-skeleton') addRoundedHole(shape, -0.385, -0.46, 0.34, 0.2, 0.06)
    return extrudeShape(shape, { depth: 0.5, bevel: 0.032 })
  }, [id])

  const flareGeom = useBuffer(() => {
    if (id !== 'rec-comp') return null
    return extrudeShape(shapeFromPoints([
      [-0.75, -0.29], [-0.03, -0.29], [-0.005, -0.7], [-0.065, -0.835],
      [-0.74, -0.835], [-0.805, -0.7], [-0.8, -0.5],
    ]), { depth: 0.67, bevel: 0.038 })
  }, [id])

  const guardGeom = useBuffer(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, -0.56, 0),
      new THREE.Vector3(-0.055, -0.71, 0),
      new THREE.Vector3(0.13, -0.8, 0),
      new THREE.Vector3(0.34, -0.76, 0),
      new THREE.Vector3(0.455, -0.6, 0),
      new THREE.Vector3(0.49, -0.37, 0),
      new THREE.Vector3(0.5, -0.23, 0),
    ])
    return new THREE.TubeGeometry(curve, 56, 0.028, 10, false)
  }, [])

  const triggerGeom = useBuffer(() => extrudeShape(shapeFromPoints([
    [-0.06, -0.235], [-0.095, -0.27], [-0.09, -0.4], [-0.04, -0.465],
    [0.02, -0.455], [0.004, -0.36], [0.02, -0.25],
  ]), { depth: 0.075, bevel: 0.012 }), [])

  const railGeo = useBuffer(() => railGeometry(-0.88, 0.945, RAIL_Y, 0, 0.25), [])
  const grooveGeo = useBuffer(() => mergedBoxes([
    { size: [0.36, 0.034, 0.012], pos: [0.61, 0.095, 0.252] },
    { size: [0.2, 0.028, 0.012], pos: [0.8, -0.06, 0.252] },
    { size: [0.07, 0.11, 0.012], pos: [0.33, -0.02, 0.252] },
  ]), [])

  return (
    <group>
      <mesh geometry={lowerGeom} material={bodyMat} castShadow receiveShadow />
      {flareGeom && <mesh geometry={flareGeom} material={bodyMat} castShadow receiveShadow />}
      <mesh geometry={upperGeom} material={bodyMat} castShadow receiveShadow />
      <RBox size={[1.9, 0.016, 0.548]} pos={[0.005, 0.12, 0]} mat={mats.gunmetal} radius={0.007} cast={false} />
      <mesh geometry={railGeo} material={mats.darkMetal} castShadow receiveShadow />
      <mesh geometry={guardGeom} material={mats.darkMetal} castShadow />
      {guardGeom && <mesh geometry={guardGeom} material={mats.steel} scale={[0.988, 0.988, 0.988]} position={[0.004, 0.006, 0]} castShadow={false} />}
      <mesh geometry={triggerGeom} position={[-0.005, 0, 0.03]} material={mats.accent} castShadow />
      <Cyl rt={0.028} height={0.085} pos={[0.005, -0.245, 0.035]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} />

      {/* ejection port, bolt carrier & forward assist */}
      <RBox size={[0.35, 0.17, 0.028]} pos={[0.18, 0.42, 0.29]} mat={mats.gunmetal} radius={0.04} />
      <RBox size={[0.22, 0.1, 0.028]} pos={[0.225, 0.42, 0.307]} mat={mats.steel} radius={0.025} />
      <RBox size={[0.14, 0.038, 0.03]} pos={[0.24, 0.42, 0.324]} mat={mats.darkMetal} radius={0.018} cast={false} />
      <Cyl rt={0.065} height={0.075} pos={[0.64, 0.47, 0.3]} rot={[PI / 2, 0, 0]} mat={mats.darkMetal} />
      <Cyl rt={0.035} height={0.02} pos={[0.64, 0.47, 0.345]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={18} />

      {/* charging handle */}
      <RBox size={[0.22, 0.055, 0.32]} pos={[0.96, 0.582, 0]} mat={mats.gunmetal} radius={0.025} />
      <RBox size={[0.075, 0.065, 0.47]} pos={[0.985, 0.6, 0]} mat={mats.darkMetal} radius={0.03} />
      {[-0.2, 0.2].map((z) => (
        <RBox key={z} size={[0.06, 0.06, 0.055]} pos={[0.975, 0.602, z]} mat={mats.accent} radius={0.02} cast={false} />
      ))}

      {/* selector, bolt catch, pins */}
      <Cyl rt={0.062} height={0.075} pos={[0.63, -0.045, 0.292]} rot={[PI / 2, 0, 0]} mat={mats.darkMetal} />
      <RBox size={[0.2, 0.044, 0.036]} pos={[0.555, -0.018, 0.33]} rot={[0, 0, 0.34]} mat={mats.accent} radius={0.02} />
      <Cyl rt={0.028} height={0.02} pos={[0.63, -0.045, 0.342]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={18} />
      <RBox size={[0.045, 0.18, 0.04]} pos={[0.36, -0.045, 0.275]} mat={mats.darkMetal} radius={0.02} />
      <RBox size={[0.11, 0.1, 0.03]} pos={[-0.065, -0.05, 0.272]} mat={mats.darkMetal} radius={0.025} />
      <Cyl rt={0.036} height={0.052} pos={[0.84, -0.03, 0.27]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} sides={20} />
      <Cyl rt={0.036} height={0.052} pos={[-0.8, -0.02, 0.27]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} sides={20} />
      <Cyl rt={0.018} height={0.02} pos={[0.84, -0.03, 0.302]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={16} />

      <mesh geometry={grooveGeo} material={mats.darkMetal} castShadow={false} />

      {/* engraved logo decal */}
      <mesh position={[0.2, -0.035, 0.285]} material={mats.textInk}>
        <planeGeometry args={[0.5, 0.19]} />
        <meshBasicMaterial map={decal} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} />
      </mesh>

      {/* finish-specific trim */}
      <RBox size={[0.36, 0.026, 0.014]} pos={[-0.34, 0.565, 0.274]} mat={mats.accent} radius={0.013} cast={false} />
      {id === 'rec-comp' && (
        <>
          <RBox size={[0.66, 0.026, 0.014]} pos={[-0.38, -0.79, 0.36]} mat={mats.accent} radius={0.013} cast={false} />
          <RBox size={[0.038, 0.25, 0.03]} pos={[0.935, 0.34, 0.27]} rot={[0, 0, -0.19]} mat={mats.accent} radius={0.018} cast={false} />
          {[-0.58, -0.48, -0.38, -0.28, -0.18].map((x) => (
            <RBox key={x} size={[0.045, 0.13, 0.016]} pos={[x, -0.59, 0.355]} mat={mats.darkMetal} radius={0.014} cast={false} />
          ))}
        </>
      )}
      {id === 'rec-skeleton' && (
        <>
          <RBox size={[0.22, 0.016, 0.02]} pos={[-0.39, -0.335, 0.27]} mat={mats.accent} radius={0.008} cast={false} />
          <RBox size={[0.2, 0.028, 0.02]} pos={[-0.52, 0.51, 0.28]} mat={mats.accent} radius={0.012} cast={false} />
        </>
      )}
      {id === 'rec-carbon' && (
        <RBox size={[0.44, 0.045, 0.03]} pos={[0.61, 0.535, 0.273]} rot={[0, 0, 0.03]} mat={mats.accent} radius={0.02} cast={false} />
      )}
    </group>
  )
}

/* ───────────────────────────── handguard ───────────────────────────── */
function handguardHoles(id: string, x0: number, x1: number): (shape: THREE.Shape) => void {
  const start = x0 + 0.145
  const end = x1 - 0.115
  const width = end - start
  if (id === 'hg-tide10') {
    const gap = 0.075
    const holeW = (width - gap * 2) / 3
    return (shape) => {
      for (let i = 0; i < 3; i += 1) {
        addRoundedHole(shape, start + holeW / 2 + i * (holeW + gap), 0.33, holeW, 0.215, 0.1)
      }
    }
  }
  if (id === 'hg-reef7') {
    const cols = 3
    const gap = 0.07
    const holeW = (width - gap * 2) / cols
    return (shape) => {
      for (let row = 0; row < 2; row += 1) {
        for (let col = 0; col < cols; col += 1) {
          addRoundedHole(shape, start + holeW / 2 + col * (holeW + gap), 0.205 + row * 0.22, holeW, 0.12, 0.025)
        }
      }
    }
  }
  if (id === 'hg-fiber12') {
    const count = Math.max(4, Math.floor(width / 0.2))
    return (shape) => {
      for (let i = 0; i < count; i += 1) {
        const cx = start + (i + 0.5) * (width / count)
        addHole(shape, rotatedRect(cx, 0.345, 0.08, 0.315, -0.37))
      }
    }
  }
  if (id === 'hg-ridge14') {
    const pitch = 0.235
    const holeW = 0.155
    const count = Math.max(2, Math.floor(width / pitch))
    const used = (count - 1) * pitch + holeW
    const offset = (width - used) / 2
    return (shape) => {
      for (let row = 0; row < 3; row += 1) {
        for (let i = 0; i < count; i += 1) {
          const shift = row % 2 === 0 ? 0 : 0.085
          if (offset + shift + i * pitch + holeW <= width) {
            addRoundedHole(shape, start + offset + shift + holeW / 2 + i * pitch, 0.19 + row * 0.15, holeW, 0.078, 0.025)
          }
        }
      }
    }
  }
  const pitch = 0.255
  const holeW = 0.175
  const count = Math.max(2, Math.floor(width / pitch))
  const used = (count - 1) * pitch + holeW
  const offset = (width - used) / 2
  return (shape) => {
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < count; i += 1) {
        addRoundedHole(shape, start + offset + holeW / 2 + i * pitch, 0.21 + row * 0.19, holeW, 0.105, 0.042)
      }
    }
  }
}

function Handguard3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.handguard]
  const geo = getGeo(selection)
  const id = opt.id
  const x0 = geo.guardEnd
  const x1 = RX0 + 0.012
  const bodyMat = roleMaterial(opt.colorRole, mats)
  const length = x1 - x0

  const bodyGeom = useBuffer(() => {
    const shape = shapeFromPoints([
      [x0 + 0.075, 0.635], [x0 + 0.01, 0.54], [x0 + 0.01, 0.165],
      [x0 + 0.07, 0.09], [x1, 0.09], [x1, 0.635],
    ])
    handguardHoles(id, x0, x1)(shape)
    return extrudeShape(shape, { depth: 0.46, bevel: 0.028 })
  }, [id, x0])

  const railGeo = useBuffer(() => railGeometry(x0 + 0.005, x1, RAIL_Y, 0, 0.24), [x0])
  const underGeo = useBuffer(() => underRailGeometry(x0 + 0.15, x1 - 0.075, 0, 0.22), [x0])
  const ribGeo = useBuffer(() => {
    if (id === 'hg-reef7') {
      const specs: BoxSpec[] = []
      for (let i = 0; i < 4; i += 1) {
        specs.push({ size: [0.055, 0.39, 0.5], pos: [x0 + 0.06 + i * ((length - 0.12) / 3), 0.37, 0] })
      }
      return mergedBoxes(specs)
    }
    return null
  }, [id, x0])

  const glowStrips = useMemo(() => {
    if (id === 'hg-tide10') {
      const start = x0 + 0.145
      const end = x1 - 0.115
      const gap = 0.075
      const holeW = (end - start - gap * 2) / 3
      return [0, 1, 2].map((i) => start + holeW / 2 + i * (holeW + gap))
    }
    return []
  }, [id, x0])

  return (
    <group>
      <mesh geometry={bodyGeom} material={bodyMat} castShadow receiveShadow />
      {ribGeo && <mesh geometry={ribGeo} material={mats.darkMetal} castShadow receiveShadow />}
      <mesh geometry={railGeo} material={mats.darkMetal} castShadow receiveShadow />
      <mesh geometry={underGeo} material={mats.darkMetal} castShadow receiveShadow />
      <RBox size={[0.075, 0.555, 0.515]} pos={[x0 + 0.03, 0.36, 0]} mat={mats.darkMetal} radius={0.025} />
      <RBox size={[0.028, 0.39, 0.012]} pos={[x0 + 0.1, 0.36, 0.238]} mat={mats.accent} radius={0.013} cast={false} />
      <RBox size={[0.028, 0.39, 0.012]} pos={[x0 + 0.1, 0.36, -0.238]} mat={mats.accent} radius={0.013} cast={false} />
      <RBox size={[0.16, 0.024, 0.014]} pos={[x1 - 0.19, 0.56, 0.236]} mat={mats.accent} radius={0.012} cast={false} />
      <RBox size={[0.16, 0.024, 0.014]} pos={[x1 - 0.19, 0.56, -0.236]} mat={mats.accent} radius={0.012} cast={false} />
      {/* small fasteners at the barrel-nut end */}
      {[0.19, 0.52].map((y) => (
        <group key={y}>
          <Cyl rt={0.026} height={0.022} pos={[x1 - 0.08, y, 0.235]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={16} />
          <Cyl rt={0.026} height={0.022} pos={[x1 - 0.08, y, -0.235]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={16} />
        </group>
      ))}
      {glowStrips.map((cx) => (
        <RBox key={cx} size={[0.12, 0.02, 0.02]} pos={[cx, 0.226, 0.21]} mat={mats.accent} radius={0.01} cast={false} />
      ))}
      {id === 'hg-ridge14' && (
        <>
          <RBox size={[length * 0.68, 0.06, 0.035]} pos={[x0 + length * 0.5, 0.535, 0.25]} mat={mats.darkMetal} radius={0.018} />
          <RBox size={[length * 0.68, 0.06, 0.035]} pos={[x0 + length * 0.5, 0.535, -0.25]} mat={mats.darkMetal} radius={0.018} />
          {Array.from({ length: 8 }).map((_, i) => (
            <group key={i}>
              <RBox size={[0.06, 0.072, 0.04]} pos={[x0 + length * 0.17 + i * (length * 0.68 / 7), 0.535, 0.262]} mat={mats.darkMetal} radius={0.015} cast={false} />
              <RBox size={[0.06, 0.072, 0.04]} pos={[x0 + length * 0.17 + i * (length * 0.68 / 7), 0.535, -0.262]} mat={mats.darkMetal} radius={0.015} cast={false} />
            </group>
          ))}
        </>
      )}
      {id === 'hg-fiber12' && (
        <RBox size={[0.18, 0.024, 0.014]} pos={[x1 - 0.2, 0.252, 0.238]} mat={mats.accent} radius={0.012} cast={false} />
      )}
    </group>
  )
}

/* ───────────────────────────── barrel ───────────────────────────── */
function Barrel3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.barrel]
  const geo = getGeo(selection)
  const id = opt.id
  const be = geo.barrelEnd
  const radius = id === 'br-heavy16' ? 0.132 : id === 'br-light125' ? 0.077 : id === 'br-short105' ? 0.086 : 0.098
  const xEnd = RX0 + 0.12
  const length = xEnd - be
  const mid = (xEnd + be) / 2
  const bodyMat = roleMaterial(opt.colorRole, mats)
  const blockX = be + 0.39

  const fluteGeo = useBuffer(() => {
    if (id !== 'br-heavy16') return null
    const specs: BoxSpec[] = []
    for (const z of [-0.075, -0.025, 0.025, 0.075]) {
      specs.push({ size: [length - 0.25, 0.028, 0.018], pos: [mid + 0.02, BARREL_Y + 0.055, z] })
      specs.push({ size: [length - 0.25, 0.028, 0.018], pos: [mid + 0.02, BARREL_Y - 0.055, z] })
    }
    return mergedBoxes(specs)
  }, [id, length, mid])

  return (
    <group>
      <Cyl rt={radius} height={length} pos={[mid, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={bodyMat} sides={32} />
      <Cyl rt={radius + 0.032} height={0.12} pos={[RX0 + 0.035, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={28} />
      <Cyl rt={radius + 0.022} height={0.065} pos={[be + 0.05, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={28} />
      <RBox size={[0.14, 0.345, 0.225]} pos={[blockX, BARREL_Y + 0.075, 0]} mat={mats.darkMetal} radius={0.035} />
      <RBox size={[0.115, 0.27, 0.16]} pos={[blockX + 0.02, BARREL_Y + 0.045, 0]} mat={mats.gunmetal} radius={0.025} />
      <Cyl rt={0.032} height={0.255} pos={[blockX, BARREL_Y + 0.143, 0]} rot={[0, 0, PI / 2]} mat={mats.steel} sides={18} />
      <Cyl rt={radius + 0.052} height={0.06} pos={[blockX + 0.035, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={26} />
      <RBox size={[0.2, 0.034, 0.018]} pos={[be + 0.28, BARREL_Y + radius + 0.03, 0.07]} mat={mats.accent} radius={0.012} cast={false} />
      {id === 'br-light125' && <Cyl rt={radius + 0.012} height={0.035} pos={[be + 0.25, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.accent} sides={28} />}
      {id === 'br-std145' && (
        <>
          <Cyl rt={radius + 0.006} height={0.024} pos={[be + 0.34, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={28} />
          <Cyl rt={radius + 0.006} height={0.024} pos={[be + 0.48, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={28} />
        </>
      )}
      {fluteGeo && <mesh geometry={fluteGeo} material={mats.gunmetal} castShadow={false} />}
    </group>
  )
}

/* ───────────────────────────── stock ───────────────────────────── */
function Stock3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.stock]
  const id = opt.id
  const bodyMat = roleMaterial(opt.colorRole, mats)
  const tubeEnd = id === 'st-blade' ? 1.46 : id === 'st-bastion' ? 1.58 : 1.63
  const tubeLen = tubeEnd - 0.96

  const bodyGeom = useBuffer(() => {
    if (id === 'st-feather') {
      const shape = shapeFromPoints([
        [1.32, 0.66], [2.5, 0.66], [2.76, 0.48], [2.78, -0.2],
        [2.61, -0.255], [2.17, -0.105], [1.36, 0.18],
      ])
      addHole(shape, [[1.63, 0.51], [2.25, 0.51], [2.52, 0.34], [2.46, 0.07], [2.14, 0.12]])
      addRoundedHole(shape, 2.65, 0.25, 0.085, 0.32, 0.04)
      return extrudeShape(shape, { depth: 0.36, bevel: 0.032 })
    }
    if (id === 'st-bastion') {
      const shape = shapeFromPoints([
        [1.22, 0.67], [3.11, 0.67], [3.22, 0.56], [3.22, -0.45],
        [3.08, -0.53], [2.89, -0.53], [2.87, -0.28], [2.55, -0.18],
        [1.67, -0.14], [1.22, 0.03],
      ])
      addRoundedHole(shape, 2.38, 0.27, 0.64, 0.14, 0.055)
      addRoundedHole(shape, 2.9, 0.1, 0.075, 0.34, 0.035)
      return extrudeShape(shape, { depth: 0.42, bevel: 0.038 })
    }
    if (id === 'st-blade') {
      const shape = shapeFromPoints([
        [1.22, 0.64], [1.9, 0.64], [1.98, 0.54], [1.98, -0.24],
        [1.85, -0.31], [1.6, -0.21], [1.24, 0.16],
      ])
      addHole(shape, [[1.48, 0.5], [1.79, 0.5], [1.83, 0.22], [1.57, 0.1]])
      addRoundedHole(shape, 1.9, 0.2, 0.05, 0.25, 0.025)
      return extrudeShape(shape, { depth: 0.35, bevel: 0.03 })
    }
    if (id === 'st-bay') {
      const shape = shapeFromPoints([
        [1.23, 0.665], [2.64, 0.665], [2.77, 0.53], [2.78, -0.22],
        [2.63, -0.29], [1.67, -0.19], [1.23, 0.02],
      ])
      addHole(shape, [[1.64, 0.51], [2.18, 0.51], [2.46, 0.36], [2.46, 0.16], [2.16, 0.16], [1.64, 0.16]])
      addRoundedHole(shape, 2.66, 0.42, 0.17, 0.13, 0.04)
      return extrudeShape(shape, { depth: 0.4, bevel: 0.036 })
    }
    // st-rapid — the signature triangular skeleton stock
    const shape = shapeFromPoints([
      [1.26, 0.67], [2.76, 0.67], [2.9, 0.54], [2.9, -0.17],
      [2.77, -0.26], [2.44, -0.215], [1.55, 0.2], [1.26, 0.235],
    ])
    addHole(shape, [[1.56, 0.54], [2.33, 0.54], [1.78, 0.25]])
    addRoundedHole(shape, 2.68, 0.24, 0.11, 0.4, 0.05)
    return extrudeShape(shape, { depth: 0.37, bevel: 0.035 })
  }, [id])

  const padX = id === 'st-rapid' ? 2.94 : id === 'st-feather' ? 2.8 : id === 'st-bastion' ? 3.25 : id === 'st-blade' ? 2.0 : 2.8
  const padH = id === 'st-bastion' ? 1.24 : id === 'st-blade' ? 0.82 : 0.95
  const padY = id === 'st-bastion' ? 0.055 : id === 'st-blade' ? 0.17 : 0.22

  const tubeRings = [1.17, 1.29, 1.41, 1.53]
  return (
    <group>
      <Cyl rt={0.128} height={tubeLen} pos={[0.96 + tubeLen / 2, TUBE_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={28} />
      <Cyl rt={0.158} height={0.075} pos={[1.03, TUBE_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={26} />
      {tubeRings.filter((x) => x < tubeEnd - 0.04).map((x) => (
        <Ring key={x} radius={0.131} tube={0.007} pos={[x, TUBE_Y, 0]} mat={mats.darkMetal} />
      ))}
      <mesh geometry={bodyGeom} material={bodyMat} castShadow receiveShadow />

      {id === 'st-bastion' ? (
        <>
          <RBox size={[1.08, 0.11, 0.45]} pos={[1.96, 0.745, 0]} mat={mats.black} radius={0.035} />
          {[1.45, 2.48].map((x) => (
            <RBox key={x} size={[0.075, 0.11, 0.32]} pos={[x, 0.65, 0]} mat={mats.darkMetal} radius={0.02} cast={false} />
          ))}
          <RBox size={[0.26, 0.32, 0.39]} pos={[2.96, -0.66, 0]} rot={[0, 0, -0.18]} mat={bodyMat} radius={0.04} />
          {[-0.235, 0.235].map((z) => (
            <Cyl key={z} rt={0.09} height={0.045} pos={[2.72, 0.25, z]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={26} />
          ))}
          <RBox size={[0.44, 0.024, 0.014]} pos={[2.02, 0.62, 0.222]} mat={mats.accent} radius={0.012} cast={false} />
          <RBox size={[0.3, 0.028, 0.014]} pos={[2.06, -0.11, 0.222]} mat={mats.accent} radius={0.012} cast={false} />
        </>
      ) : (
        <>
          <RBox size={[0.9, 0.068, 0.37]} pos={[id === 'st-blade' ? 1.57 : 1.92, 0.69, 0]} mat={mats.rubber} radius={0.03} />
          <RBox size={[0.2, 0.028, 0.014]} pos={[id === 'st-blade' ? 1.6 : 2.0, 0.56, 0.192]} mat={mats.accent} radius={0.012} cast={false} />
          <RBox size={[0.26, 0.11, 0.325]} pos={[1.36, 0.285, 0]} mat={mats.gunmetal} radius={0.03} />
          <RBox size={[0.18, 0.028, 0.02]} pos={[1.35, 0.285, 0.18]} mat={mats.accent} radius={0.012} cast={false} />
          {id === 'st-rapid' && (
            <>
              <RBox size={[0.22, 0.035, 0.37]} pos={[2.31, -0.21, 0]} mat={mats.rubber} radius={0.015} />
              <Ring radius={0.052} tube={0.018} pos={[2.55, 0.52, 0.195]} rot={[0, 0, 0]} mat={mats.accent} />
            </>
          )}
          {id === 'st-feather' && (
            <>
              <Ring radius={0.052} tube={0.018} pos={[2.37, 0.45, 0.195]} rot={[0, 0, 0]} mat={mats.accent} />
              <RBox size={[0.26, 0.04, 0.37]} pos={[2.5, -0.22, 0]} mat={mats.rubber} radius={0.015} />
            </>
          )}
          {id === 'st-bay' && (
            <>
              <RBox size={[0.22, 0.03, 0.41]} pos={[2.23, -0.18, 0]} mat={mats.gunmetal} radius={0.015} />
              <Ring radius={0.047} tube={0.016} pos={[2.06, 0.57, 0.203]} rot={[0, 0, 0]} mat={mats.accent} />
            </>
          )}
          {id === 'st-blade' && (
            <RBox size={[0.15, 0.25, 0.28]} pos={[1.28, 0.26, 0]} mat={mats.gunmetal} radius={0.03} />
          )}
        </>
      )}

      <RBox size={[0.085, padH, 0.44]} pos={[padX, padY, 0]} mat={mats.rubber} radius={0.035} />
      {id === 'st-bastion' && (
        <Cyl rt={0.075} height={0.07} pos={[3.33, -0.38, 0]} rot={[0, 0, PI / 2]} mat={mats.steel} sides={24} />
      )}
      {id === 'st-blade' && (
        <RBox size={[0.14, 0.05, 0.5]} pos={[1.35, 0.64, 0]} mat={mats.rubber} radius={0.025} />
      )}
    </group>
  )
}

/* ───────────────────────────── grip ───────────────────────────── */
function Grip3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.grip]
  const id = opt.id
  const bodyMat = roleMaterial(opt.colorRole, mats)

  const bodyGeom = useBuffer(() => {
    if (id === 'gr-line') {
      return extrudeShape(shapeFromPoints([
        [0.48, -0.2], [0.9, -0.24], [0.885, -0.42], [0.97, -0.93],
        [1.035, -1.28], [0.985, -1.45], [0.84, -1.53], [0.7, -1.48],
        [0.61, -1.02], [0.49, -0.47],
      ]), { depth: 0.36, bevel: 0.052 })
    }
    const shape = shapeFromPoints([
      [0.48, -0.2], [0.9, -0.24], [0.89, -0.43], [1.0, -0.94],
      [1.075, -1.29], [1.02, -1.45], [0.86, -1.53], [0.73, -1.48],
      [0.64, -1.07], [0.5, -0.48],
    ])
    if (id === 'gr-frame') {
      addHole(shape, [[0.64, -0.74], [0.84, -0.72], [0.94, -1.07], [0.81, -1.14]])
    }
    return extrudeShape(shape, { depth: 0.37, bevel: 0.052 })
  }, [id])

  const grooveGeo = useBuffer(() => mergedBoxes(
    Array.from({ length: 4 }).flatMap((_, row) =>
      [-1, 1].map((side) => ({
        size: [0.23 - row * 0.012, 0.027, 0.018],
        pos: [0.79 + row * 0.035, -0.66 - row * 0.17, side * 0.19] as V3,
        rot: [0, 0, id === 'gr-line' ? -0.11 : -0.27] as V3,
      })),
    ),
  ), [id])

  return (
    <group>
      <mesh geometry={bodyGeom} material={bodyMat} castShadow receiveShadow />
      {id === 'gr-frame' ? (
        <>
          <RBox size={[0.2, 0.035, 0.37]} pos={[0.78, -0.54, 0]} rot={[0, 0, -0.25]} mat={mats.accent} radius={0.016} cast={false} />
          <RBox size={[0.16, 0.026, 0.39]} pos={[0.88, -1.37, 0]} rot={[0, 0, -0.26]} mat={mats.accent} radius={0.012} cast={false} />
          <Cyl rt={0.04} height={0.4} pos={[0.9, -1.42, 0]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={20} />
        </>
      ) : (
        <>
          <RBox size={[0.165, 0.55, 0.035]} pos={[0.85, -0.96, 0.19]} rot={[0, 0, id === 'gr-line' ? -0.11 : -0.27]} mat={id === 'gr-grain' ? mats.accent : mats.gunmetal} radius={0.045} />
          <RBox size={[0.165, 0.55, 0.035]} pos={[0.85, -0.96, -0.19]} rot={[0, 0, id === 'gr-line' ? -0.11 : -0.27]} mat={id === 'gr-grain' ? mats.accent : mats.gunmetal} radius={0.045} />
          {id !== 'gr-grain' && <mesh geometry={grooveGeo} material={mats.darkMetal} castShadow={false} />}
        </>
      )}
      <RBox size={[0.3, 0.033, 0.39]} pos={[0.7, -0.255, 0]} rot={[0, 0, -0.1]} mat={mats.accent} radius={0.015} cast={false} />
      {id === 'gr-grain' && (
        <Ring radius={0.055} tube={0.016} pos={[0.85, -1.21, 0.2]} rot={[0, 0, 0]} mat={mats.accent} />
      )}
      <Cyl rt={0.036} height={0.4} pos={[0.7, -0.25, 0]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} sides={20} />
    </group>
  )
}

/* ───────────────────────────── magazines ───────────────────────────── */
function Magazine3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.magazine]
  const id = opt.id
  const bodyMat = roleMaterial(opt.colorRole, mats)
  const isDrum = id === 'mg-drum200'
  const isClear = id === 'mg-clear90'
  const isDuo = id === 'mg-duo60'
  const bottomY = id === 'mg-short60' ? -1.46 : id === 'mg-clear90' ? -1.71 : id === 'mg-duo60' ? -1.66 : -1.97
  const bodyDepth = isDuo ? 0.3 : isClear ? 0.35 : 0.37
  const zOffsets = isDuo ? [-0.18, 0.19] : [0]

  const bodyGeom = useBuffer(() => {
    if (isDrum) return null
    const top = -0.7
    const frontTop = -0.63
    const rearTop = -0.085
    const frontBot = -0.67
    const rearBot = -0.135
    const mid = (top + bottomY) / 2
    const shape = shapeFromPoints([
      [frontTop, top], [rearTop, top],
      [rearTop - 0.014, mid + 0.03], [rearBot + 0.035, bottomY + 0.065],
      [rearBot, bottomY + 0.015], [rearBot - 0.045, bottomY],
      [frontBot, bottomY], [frontBot - 0.03, bottomY + 0.07],
      [frontTop - 0.055, mid - 0.02], [frontTop - 0.035, -0.97],
    ])
    return extrudeShape(shape, { depth: bodyDepth, bevel: 0.026 })
  }, [id, bottomY, bodyDepth, isDrum, isDuo, isClear])

  const ribGeom = useBuffer(() => {
    if (isDrum || isClear) return null
    const specs: BoxSpec[] = []
    const height = -0.7 - bottomY
    for (let i = 0; i < (isDuo ? 3 : 4); i += 1) {
      const y = -0.86 - i * ((height - 0.28) / (isDuo ? 3 : 4))
      for (const side of [-1, 1]) {
        specs.push({ size: [0.39, 0.032, 0.022] as V3, pos: [-0.365, y, side * (bodyDepth / 2 + 0.003)] as V3 })
      }
    }
    for (const side of [-1, 1]) {
      specs.push({ size: [0.06, height * 0.7, 0.022] as V3, pos: [-0.39, -0.7 - height * 0.42, side * (bodyDepth / 2 + 0.003)] as V3 })
    }
    return mergedBoxes(specs)
  }, [id, bottomY, bodyDepth, isClear, isDuo, isDrum])

  const towerGeom = useBuffer(() => {
    if (!isDrum) return null
    return extrudeShape(shapeFromPoints([
      [-0.63, -0.7], [-0.085, -0.7], [-0.085, -1.075], [-0.13, -1.1], [-0.6, -1.1], [-0.645, -1.055],
    ]), { depth: 0.35, bevel: 0.028 })
  }, [isDrum])

  const beadGeo = useBuffer(() => {
    if (!isClear) return null
    return mergedBoxes(
      Array.from({ length: 3 }).map((_, i) => ({
        size: [0.08, 0.035, 0.2] as V3,
        pos: [-0.39, -1.12 - i * 0.18, 0.058] as V3,
        rot: [0.15, 0.3, 0.1] as V3,
      })),
    )
  }, [isClear])

  if (isDrum) {
    const cx = -0.345
    const cy = -1.61
    return (
      <group>
        {towerGeom && <mesh geometry={towerGeom} material={mats.black} castShadow receiveShadow />}
        <Cyl rt={0.64} height={0.46} pos={[cx, cy, 0]} rot={[PI / 2, 0, 0]} mat={mats.black} sides={48} />
        {[-1, 1].map((side) => (
          <group key={side}>
            <Ring radius={0.59} tube={0.026} pos={[cx, cy, side * 0.235]} rot={[0, 0, 0]} mat={mats.gunmetal} segments={48} />
            <Ring radius={0.47} tube={0.024} pos={[cx, cy, side * 0.238]} rot={[0, 0, 0]} mat={mats.darkMetal} segments={48} />
            <Ring radius={0.36} tube={0.012} pos={[cx, cy, side * 0.241]} rot={[0, 0, 0]} mat={mats.accent} segments={48} />
            {Array.from({ length: 8 }).map((_, i) => {
              const angle = (i / 8) * PI * 2
              return (
                <RBox
                  key={i}
                  size={[0.075, 0.31, 0.026]}
                  pos={[cx + Math.cos(angle) * 0.255, cy + Math.sin(angle) * 0.255, side * 0.242]}
                  rot={[0, 0, angle - PI / 2]}
                  mat={mats.darkMetal}
                  radius={0.025}
                  cast={false}
                />
              )
            })}
            <Cyl rt={0.19} height={0.055} pos={[cx, cy, side * 0.245]} rot={[PI / 2, 0, 0]} mat={mats.darkMetal} sides={32} />
            <Cyl rt={0.105} height={0.035} pos={[cx, cy, side * 0.278]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={28} />
            <Cyl rt={0.045} height={0.025} pos={[cx, cy, side * 0.3]} rot={[PI / 2, 0, 0]} mat={mats.accent} sides={24} />
          </group>
        ))}
      </group>
    )
  }

  return (
    <group>
      {zOffsets.map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh geometry={bodyGeom} material={bodyMat} castShadow receiveShadow />
          {ribGeom && <mesh geometry={ribGeom} material={isDuo ? mats.darkMetal : mats.gunmetal} castShadow={false} />}
          {isClear && beadGeo && <mesh geometry={beadGeo} material={mats.waterA} castShadow={false} />}
          <RBox size={[0.61, 0.13, bodyDepth + 0.045]} pos={[-0.41, bottomY - 0.045, 0]} mat={mats.gunmetal} radius={0.035} />
          <RBox size={[0.3, 0.055, bodyDepth + 0.01]} pos={[-0.355, bottomY + 0.02, 0]} mat={mats.darkMetal} radius={0.02} cast={false} />
          <RBox size={[0.53, 0.065, bodyDepth + 0.02]} pos={[-0.355, -0.708, 0]} mat={mats.darkMetal} radius={0.022} cast={false} />
          {!isClear && (
            <>
              <RBox size={[0.18, 0.026, 0.014]} pos={[-0.46, bottomY + 0.18, bodyDepth / 2 + 0.018]} mat={mats.accent} radius={0.012} cast={false} />
              <RBox size={[0.18, 0.026, 0.014]} pos={[-0.46, bottomY + 0.18, -bodyDepth / 2 - 0.018]} mat={mats.accent} radius={0.012} cast={false} />
            </>
          )}
        </group>
      ))}

      {isClear && (
        <>
          {[
            [-0.52, -0.86, 0.065, 0.05, 'a'], [-0.34, -0.9, 0.085, 0.06, 'b'], [-0.24, -0.82, 0.055, 0.04, 'b'],
            [-0.52, -1.02, 0.08, 0.04, 'b'], [-0.42, -1.04, 0.09, -0.04, 'a'], [-0.27, -1.08, 0.07, 0.02, 'b'],
            [-0.5, -1.22, 0.06, 0.04, 'a'], [-0.37, -1.25, 0.085, -0.03, 'b'], [-0.24, -1.21, 0.06, 0.05, 'a'],
            [-0.53, -1.4, 0.075, -0.03, 'b'], [-0.39, -1.43, 0.08, 0.02, 'a'], [-0.27, -1.38, 0.07, -0.04, 'b'],
            [-0.5, -1.56, 0.065, 0.03, 'a'], [-0.35, -1.59, 0.075, -0.02, 'b'], [-0.24, -1.54, 0.055, 0.03, 'a'],
          ].map(([x, y, r, z, kind], i) => (
            <Sphere key={i} radius={r as number} pos={[x as number, y as number, z as number]} mat={kind === 'a' ? mats.waterA : mats.waterB} />
          ))}
          <RBox size={[0.08, 0.12, 0.02]} pos={[-0.58, -1.03, 0.18]} rot={[0, 0, -0.06]} mat={mats.accent} radius={0.02} cast={false} />
        </>
      )}

      {isDuo && (
        <>
          <RBox size={[0.6, 0.17, 0.66]} pos={[-0.42, -1.17, 0.005]} mat={mats.gunmetal} radius={0.04} />
          {[-0.215, 0.225].map((z) => (
            <Cyl key={z} rt={0.037} height={0.025} pos={[-0.42, -1.17, z]} rot={[PI / 2, 0, 0]} mat={mats.accent} sides={20} />
          ))}
        </>
      )}
    </group>
  )
}

/* ───────────────────────────── optics ───────────────────────────── */
function opticMountBase(mats: ModelMaterials, ox: number, width = 0.46) {
  return (
    <group>
      <RBox size={[width, 0.105, 0.36]} pos={[ox, 0.805, 0]} mat={mats.darkMetal} radius={0.03} />
      <RBox size={[width - 0.06, 0.08, 0.3]} pos={[ox, 0.77, 0]} mat={mats.gunmetal} radius={0.024} />
      {[-0.155, 0.155].map((offset) => (
        <group key={offset}>
          <Cyl rt={0.034} height={0.04} pos={[ox + offset, 0.8, 0.19]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={18} />
          <Cyl rt={0.034} height={0.04} pos={[ox + offset, 0.8, -0.19]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={18} />
        </group>
      ))}
    </group>
  )
}

function Optic3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.optic]
  const id = opt.id
  const geo = getGeo(selection)
  const ox = 0.02

  if (id === 'op-holo') {
    return (
      <group>
        {opticMountBase(mats, ox, 0.58)}
        <RBox size={[0.5, 0.11, 0.4]} pos={[ox + 0.03, 0.9, 0]} mat={mats.black} radius={0.035} />
        <RBox size={[0.6, 0.06, 0.53]} pos={[ox + 0.035, 1.28, 0]} mat={mats.black} radius={0.04} />
        <RBox size={[0.42, 0.035, 0.5]} pos={[ox + 0.035, 0.972, 0]} mat={mats.black} radius={0.026} />
        {[-0.24, 0.24].map((z) => (
          <group key={z}>
            <RBox size={[0.07, 0.28, 0.055]} pos={[ox - 0.245, 1.11, z]} mat={mats.black} radius={0.025} />
            <RBox size={[0.055, 0.28, 0.055]} pos={[ox + 0.285, 1.11, z]} mat={mats.black} radius={0.025} />
          </group>
        ))}
        <RBox size={[0.014, 0.275, 0.41]} pos={[ox - 0.247, 1.11, 0]} mat={mats.glass} radius={0.02} cast={false} />
        <RBox size={[0.012, 0.21, 0.34]} pos={[ox + 0.29, 1.11, 0]} mat={mats.glass} radius={0.02} cast={false} />
        <RBox size={[0.24, 0.13, 0.1]} pos={[ox + 0.16, 0.885, 0.2]} mat={mats.gunmetal} radius={0.035} />
        <Sphere radius={0.032} pos={[ox + 0.14, 1.29, 0.15]} mat={mats.accent} />
        <Cyl rt={0.048} height={0.055} pos={[ox + 0.05, 1.315, 0]} mat={mats.darkMetal} sides={24} />
        <RBox size={[0.24, 0.026, 0.012]} pos={[ox - 0.04, 0.885, 0.205]} mat={mats.accent} radius={0.012} cast={false} />
      </group>
    )
  }

  if (id === 'op-scope') {
    const tubeY = 1.09
    return (
      <group>
        {[-0.04, 0.35].map((x) => (
          <group key={x}>
            <RBox size={[0.115, 0.16, 0.3]} pos={[ox + x, 0.83, 0]} mat={mats.darkMetal} radius={0.035} />
            <Ring radius={0.142} tube={0.034} pos={[ox + x, tubeY, 0]} rot={[0, PI / 2, 0]} mat={mats.darkMetal} />
            <Cyl rt={0.03} height={0.21} pos={[ox + x - 0.055, 0.84, 0.18]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={18} />
          </group>
        ))}
        <Cyl rt={0.125} height={0.66} pos={[ox + 0.14, tubeY, 0]} rot={[0, 0, PI / 2]} mat={mats.finish} sides={36} />
        <Cyl rt={0.205} rb={0.14} height={0.2} pos={[ox - 0.3, tubeY, 0]} rot={[0, 0, PI / 2]} mat={mats.finish} sides={36} />
        <Cyl rt={0.135} rb={0.178} height={0.18} pos={[ox + 0.54, tubeY, 0]} rot={[0, 0, PI / 2]} mat={mats.finish} sides={36} />
        <Ring radius={0.145} tube={0.02} pos={[ox - 0.205, tubeY, 0]} rot={[0, PI / 2, 0]} mat={mats.darkMetal} />
        <Ring radius={0.185} tube={0.022} pos={[ox + 0.63, tubeY, 0]} rot={[0, PI / 2, 0]} mat={mats.darkMetal} />
        <Cyl rt={0.182} height={0.012} pos={[ox - 0.407, tubeY, 0]} rot={[0, 0, PI / 2]} mat={mats.glass} sides={36} cast={false} />
        <Cyl rt={0.155} height={0.012} pos={[ox + 0.637, tubeY, 0]} rot={[0, 0, PI / 2]} mat={mats.glass} sides={36} cast={false} />
        <Cyl rt={0.147} height={0.07} pos={[ox + 0.42, tubeY, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={32} />
        {Array.from({ length: 12 }).map((_, i) => (
          <RBox
            key={i}
            size={[0.055, 0.024, 0.03]}
            pos={[ox + 0.42, tubeY + Math.sin((i / 12) * PI * 2) * 0.15, Math.cos((i / 12) * PI * 2) * 0.15]}
            rot={[(i / 12) * PI * 2, 0, 0]}
            mat={mats.gunmetal}
            radius={0.01}
            cast={false}
          />
        ))}
        <Ring radius={0.128} tube={0.014} pos={[ox - 0.12, tubeY, 0]} rot={[0, PI / 2, 0]} mat={mats.accent} />
        <Ring radius={0.128} tube={0.014} pos={[ox + 0.275, tubeY, 0]} rot={[0, PI / 2, 0]} mat={mats.accent} />
        <Cyl rt={0.066} height={0.09} pos={[ox + 0.16, tubeY + 0.18, 0]} mat={mats.darkMetal} sides={24} />
        <Cyl rt={0.052} height={0.035} pos={[ox + 0.16, tubeY + 0.24, 0]} mat={mats.steel} sides={20} />
        <Cyl rt={0.062} height={0.08} pos={[ox + 0.16, tubeY, 0.17]} rot={[PI / 2, 0, 0]} mat={mats.darkMetal} sides={24} />
        <Cyl rt={0.05} height={0.03} pos={[ox + 0.16, tubeY, 0.22]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={20} />
        <RBox size={[0.38, 0.028, 0.012]} pos={[ox + 0.14, tubeY + 0.11, 0.158]} mat={mats.accent} radius={0.012} cast={false} />
      </group>
    )
  }

  if (id === 'op-micro') {
    return (
      <group>
        <RBox size={[0.34, 0.1, 0.28]} pos={[ox, 0.805, 0]} mat={mats.darkMetal} radius={0.03} />
        <RBox size={[0.34, 0.065, 0.24]} pos={[ox, 0.89, 0]} mat={mats.black} radius={0.03} />
        <RBox size={[0.34, 0.045, 0.34]} pos={[ox, 1.205, 0]} mat={mats.black} radius={0.03} />
        {[-0.15, 0.15].map((z) => (
          <RBox key={z} size={[0.055, 0.29, 0.042]} pos={[ox - 0.13, 1.065, z]} mat={mats.black} radius={0.023} />
        ))}
        <RBox size={[0.014, 0.245, 0.26]} pos={[ox - 0.132, 1.065, 0]} mat={mats.glass} radius={0.02} cast={false} />
        <RBox size={[0.11, 0.08, 0.17]} pos={[ox + 0.12, 0.945, 0]} mat={mats.gunmetal} radius={0.03} />
        <Sphere radius={0.024} pos={[ox + 0.16, 0.95, 0.1]} mat={mats.accent} />
        <RBox size={[0.14, 0.018, 0.014]} pos={[ox - 0.02, 0.925, 0.15]} mat={mats.accent} radius={0.008} cast={false} />
      </group>
    )
  }

  if (id === 'op-none') {
    const fx = geo.guardEnd + 0.26
    return (
      <group>
        <RBox size={[0.16, 0.065, 0.25]} pos={[0.79, 0.78, 0]} mat={mats.darkMetal} radius={0.022} />
        <RBox size={[0.08, 0.15, 0.1]} pos={[0.79, 0.875, 0]} mat={mats.black} radius={0.022} />
        {[-0.07, 0.07].map((z) => (
          <RBox key={z} size={[0.045, 0.18, 0.035]} pos={[0.79, 0.965, z]} mat={mats.black} radius={0.02} />
        ))}
        <Ring radius={0.076} tube={0.021} pos={[0.79, 1.055, 0]} rot={[0, PI / 2, 0]} mat={mats.darkMetal} />
        <Sphere radius={0.018} pos={[0.79, 0.965, 0]} mat={mats.accent} />
        <Cyl rt={0.032} height={0.045} pos={[0.79, 1.06, 0.11]} rot={[0, 0, PI / 2]} mat={mats.steel} sides={18} />
        <RBox size={[0.16, 0.065, 0.25]} pos={[fx, 0.78, 0]} mat={mats.darkMetal} radius={0.022} />
        <RBox size={[0.07, 0.21, 0.085]} pos={[fx, 0.905, 0]} mat={mats.black} radius={0.022} />
        {[-0.075, 0.075].map((z) => (
          <RBox key={z} size={[0.045, 0.15, 0.035]} pos={[fx, 0.94, z]} mat={mats.black} radius={0.02} />
        ))}
        <Cyl rt={0.022} height={0.18} pos={[fx, 0.965, 0]} mat={mats.steel} sides={16} />
        <Sphere radius={0.025} pos={[fx, 1.065, 0]} mat={mats.accent} />
      </group>
    )
  }

  // op-dot — the signature compact reflex sight
  return (
    <group>
      {opticMountBase(mats, ox, 0.48)}
      <RBox size={[0.34, 0.105, 0.34]} pos={[ox, 0.92, 0]} mat={mats.black} radius={0.035} />
      <RBox size={[0.38, 0.055, 0.4]} pos={[ox + 0.035, 1.225, 0]} mat={mats.black} radius={0.032} />
      <RBox size={[0.36, 0.042, 0.4]} pos={[ox + 0.035, 0.985, 0]} mat={mats.black} radius={0.03} />
      {[-0.18, 0.18].map((z) => (
        <group key={z}>
          <RBox size={[0.055, 0.23, 0.045]} pos={[ox - 0.17, 1.1, z]} mat={mats.black} radius={0.023} />
          <RBox size={[0.045, 0.2, 0.045]} pos={[ox + 0.225, 1.1, z]} mat={mats.black} radius={0.023} />
        </group>
      ))}
      <RBox size={[0.012, 0.19, 0.315]} pos={[ox - 0.174, 1.1, 0]} mat={mats.glass} radius={0.02} cast={false} />
      <RBox size={[0.012, 0.16, 0.29]} pos={[ox + 0.245, 1.1, 0]} mat={mats.glass} radius={0.02} cast={false} />
      <Cyl rt={0.062} height={0.075} pos={[ox + 0.05, 1.29, 0]} mat={mats.darkMetal} sides={24} />
      <Cyl rt={0.038} height={0.032} pos={[ox + 0.05, 1.342, 0]} mat={mats.steel} sides={20} />
      <RBox size={[0.19, 0.11, 0.075]} pos={[ox + 0.12, 1.06, 0.205]} mat={mats.gunmetal} radius={0.03} />
      <Sphere radius={0.028} pos={[ox + 0.12, 1.06, 0.252]} mat={mats.accent} />
      <RBox size={[0.23, 0.026, 0.012]} pos={[ox + 0.0, 0.935, 0.178]} mat={mats.accent} radius={0.012} cast={false} />
    </group>
  )
}

/* ───────────────────────────── muzzle devices ───────────────────────────── */
function Muzzle3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.muzzle]
  const id = opt.id
  const geo = getGeo(selection)
  const bx = geo.barrelEnd
  const bodyMat = roleMaterial(opt.colorRole, mats)

  if (id === 'mz-suppressor') {
    const cx = bx - 0.49
    return (
      <group>
        <Cyl rt={0.122} height={0.1} pos={[bx - 0.03, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={26} />
        <Cyl rt={0.21} height={0.78} pos={[cx, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.black} sides={36} />
        <Cyl rt={0.222} height={0.09} pos={[bx - 0.9, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={32} />
        <Cyl rt={0.218} height={0.055} pos={[bx - 0.14, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.accent} sides={32} />
        {Array.from({ length: 7 }).map((_, i) => (
          <Ring key={i} radius={0.212} tube={0.011} pos={[bx - 0.22 - i * 0.095, BARREL_Y, 0]} mat={mats.gunmetal} segments={36} />
        ))}
        <Cyl rt={0.08} height={0.012} pos={[bx - 0.95, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={24} cast={false} />
        <Cyl rt={0.05} height={0.013} pos={[bx - 0.957, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.accent} sides={24} cast={false} />
        <RBox size={[0.18, 0.035, 0.01]} pos={[cx, BARREL_Y + 0.12, 0.19]} mat={mats.accent} radius={0.014} cast={false} />
      </group>
    )
  }

  if (id === 'mz-flash') {
    const cx = bx - 0.22
    return (
      <group>
        <Cyl rt={0.12} height={0.1} pos={[bx - 0.025, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={26} />
        <Cyl rt={0.122} height={0.3} pos={[cx, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={bodyMat} sides={30} />
        <Ring radius={0.125} tube={0.022} pos={[bx - 0.365, BARREL_Y, 0]} mat={mats.darkMetal} />
        <Cyl rt={0.082} height={0.035} pos={[bx - 0.374, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={24} />
        {Array.from({ length: 5 }).map((_, i) => (
          <group key={i} position={[bx - 0.45, BARREL_Y, 0]} rotation={[(i / 5) * PI * 2, 0, 0]}>
            <RBox size={[0.22, 0.036, 0.085]} pos={[0, 0.085, 0]} mat={mats.darkMetal} radius={0.023} />
            <RBox size={[0.11, 0.018, 0.052]} pos={[-0.02, 0.102, 0]} mat={mats.accent} radius={0.011} cast={false} />
          </group>
        ))}
        <RBox size={[0.08, 0.04, 0.03]} pos={[cx, BARREL_Y + 0.12, 0.12]} mat={mats.accent} radius={0.016} cast={false} />
      </group>
    )
  }

  if (id === 'mz-compact') {
    const cx = bx - 0.14
    return (
      <group>
        <Cyl rt={0.118} height={0.08} pos={[bx - 0.02, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={24} />
        <Cyl rt={0.118} height={0.2} pos={[cx, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.black} sides={28} />
        {Array.from({ length: 5 }).map((_, i) => (
          <Ring key={i} radius={0.121} tube={0.014} pos={[cx - 0.07 + i * 0.034, BARREL_Y, 0]} mat={mats.gunmetal} segments={28} />
        ))}
        <Cyl rt={0.132} height={0.05} pos={[bx - 0.265, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={28} />
        <Cyl rt={0.088} height={0.012} pos={[bx - 0.295, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.accent} sides={24} cast={false} />
        <Cyl rt={0.05} height={0.015} pos={[bx - 0.302, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={20} cast={false} />
      </group>
    )
  }

  // mz-brake — directional three-port brake
  const cx = bx - 0.235
  return (
    <group>
      <Cyl rt={0.12} height={0.1} pos={[bx - 0.025, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={26} />
      <Cyl rt={0.148} height={0.36} pos={[cx, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={bodyMat} sides={30} />
      <Cyl rt={0.162} height={0.055} pos={[bx - 0.43, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={bodyMat} sides={30} />
      <Cyl rt={0.164} height={0.026} pos={[bx - 0.462, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.darkMetal} sides={30} />
      <Cyl rt={0.07} height={0.014} pos={[bx - 0.477, BARREL_Y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={24} cast={false} />
      {Array.from({ length: 3 }).map((_, i) => (
        <group key={i}>
          {[-1, 1].map((side) => (
            <RBox
              key={side}
              size={[0.042, 0.075, 0.018]}
              pos={[bx - 0.15 - i * 0.095, BARREL_Y, side * 0.148]}
              rot={[0, 0, -0.3]}
              mat={mats.gunmetal}
              radius={0.016}
              cast={false}
            />
          ))}
          <RBox size={[0.05, 0.02, 0.095]} pos={[bx - 0.15 - i * 0.095, BARREL_Y + 0.146, 0]} rot={[0, 0, -0.3]} mat={mats.gunmetal} radius={0.014} cast={false} />
        </group>
      ))}
      <Ring radius={0.148} tube={0.015} pos={[bx - 0.09, BARREL_Y, 0]} mat={mats.accent} />
      <RBox size={[0.15, 0.026, 0.012]} pos={[cx, BARREL_Y - 0.13, 0.1]} mat={mats.accent} radius={0.012} cast={false} />
    </group>
  )
}

/* ───────────────────────────── foregrips ───────────────────────────── */
function Foregrip3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.foregrip]
  const id = opt.id
  const geo = getGeo(selection)
  const fx = geo.foreX
  const bodyMat = roleMaterial(opt.colorRole, mats)

  const finGeom = useBuffer(() => id === 'fg-fin' ? extrudeShape(shapeFromPoints([
    [fx - 0.145, 0.02], [fx + 0.14, 0.02], [fx + 0.095, -0.075],
    [fx + 0.02, -0.21], [fx - 0.03, -0.33], [fx - 0.125, -0.34],
    [fx - 0.17, -0.29], [fx - 0.135, -0.19], [fx - 0.165, -0.06],
  ]), { depth: 0.29, bevel: 0.035 }) : null, [id, fx])

  const aeroGeom = useBuffer(() => id === 'fg-aero' ? extrudeShape(shapeFromPoints([
    [fx - 0.14, 0.02], [fx + 0.095, 0.02], [fx + 0.17, -0.07],
    [fx + 0.27, -0.24], [fx + 0.32, -0.37], [fx + 0.26, -0.46],
    [fx + 0.12, -0.52], [fx - 0.02, -0.515], [fx - 0.08, -0.44],
    [fx - 0.09, -0.28], [fx - 0.16, -0.1],
  ]), { depth: 0.34, bevel: 0.045 }) : null, [id, fx])

  if (id === 'fg-none') return null

  if (id === 'fg-stub') {
    return (
      <group>
        <RBox size={[0.29, 0.075, 0.3]} pos={[fx, 0.025, 0]} mat={mats.black} radius={0.028} />
        <Cyl rt={0.108} height={0.075} pos={[fx, -0.035, 0]} mat={mats.gunmetal} sides={26} />
        <Cyl rt={0.118} rb={0.14} height={0.43} pos={[fx, -0.275, 0]} mat={bodyMat} sides={30} />
        <Cyl rt={0.146} height={0.065} pos={[fx, -0.525, 0]} mat={mats.gunmetal} sides={30} />
        <Ring radius={0.137} tube={0.014} pos={[fx, -0.14, 0]} rot={[PI / 2, 0, 0]} mat={mats.accent} />
        {[-0.215, -0.29, -0.365, -0.44].map((y) => (
          <Ring key={y} radius={0.133} tube={0.013} pos={[fx, y, 0]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} />
        ))}
        <Cyl rt={0.06} height={0.012} pos={[fx, -0.561, 0]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={24} />
      </group>
    )
  }

  if (id === 'fg-aero' && aeroGeom) {
    return (
      <group>
        <RBox size={[0.29, 0.075, 0.3]} pos={[fx, 0.025, 0]} mat={mats.black} radius={0.028} />
        <mesh geometry={aeroGeom} material={bodyMat} castShadow receiveShadow />
        <RBox size={[0.26, 0.03, 0.356]} pos={[fx + 0.065, -0.26, 0]} rot={[0, 0, -0.62]} mat={mats.accent} radius={0.014} cast={false} />
        <RBox size={[0.2, 0.028, 0.36]} pos={[fx + 0.22, -0.37, 0]} rot={[0, 0, 0.35]} mat={mats.gunmetal} radius={0.014} cast={false} />
        <Cyl rt={0.042} height={0.37} pos={[fx + 0.28, -0.38, 0]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={22} />
        <RBox size={[0.09, 0.02, 0.36]} pos={[fx - 0.08, 0.006, 0]} mat={mats.accent} radius={0.01} cast={false} />
      </group>
    )
  }

  if (id === 'fg-fold') {
    return (
      <group>
        <RBox size={[0.3, 0.075, 0.3]} pos={[fx, 0.025, 0]} mat={mats.black} radius={0.028} />
        <Cyl rt={0.068} height={0.32} pos={[fx + 0.12, -0.02, 0]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} sides={26} />
        <Cyl rt={0.036} height={0.025} pos={[fx + 0.12, -0.02, 0.17]} rot={[PI / 2, 0, 0]} mat={mats.accent} sides={22} />
        <Cyl rt={0.036} height={0.025} pos={[fx + 0.12, -0.02, -0.17]} rot={[PI / 2, 0, 0]} mat={mats.accent} sides={22} />
        <RBox size={[0.44, 0.09, 0.26]} pos={[fx - 0.06, -0.03, 0]} mat={mats.black} radius={0.035} />
        <RBox size={[0.31, 0.07, 0.2]} pos={[fx - 0.095, -0.105, 0]} rot={[0, 0, 0.05]} mat={mats.gunmetal} radius={0.03} />
        {[-0.12, -0.04, 0.04].map((x) => (
          <RBox key={x} size={[0.022, 0.07, 0.28]} pos={[fx + x, -0.03, 0]} mat={mats.gunmetal} radius={0.01} cast={false} />
        ))}
        <RBox size={[0.23, 0.022, 0.265]} pos={[fx - 0.1, -0.09, 0]} mat={mats.accent} radius={0.01} cast={false} />
        <Cyl rt={0.04} height={0.25} pos={[fx + 0.27, -0.01, 0]} rot={[PI / 2, 0, 0]} mat={mats.gunmetal} sides={22} />
      </group>
    )
  }

  // fg-fin — a low angled handstop
  return (
    <group>
      <RBox size={[0.28, 0.075, 0.3]} pos={[fx, 0.025, 0]} mat={mats.black} radius={0.028} />
      {finGeom && <mesh geometry={finGeom} material={mats.black} castShadow receiveShadow />}
      {[-0.115, -0.065, -0.015].map((x) => (
        <RBox key={x} size={[0.026, 0.025, 0.3]} pos={[fx + x, -0.12, 0]} rot={[0, 0, 0.42]} mat={mats.gunmetal} radius={0.012} cast={false} />
      ))}
      <RBox size={[0.16, 0.024, 0.3]} pos={[fx - 0.03, -0.245, 0]} mat={mats.accent} radius={0.012} cast={false} />
    </group>
  )
}

/* ───────────────────────────── weapon lights ───────────────────────────── */
function Light3D({ selection }: { selection: Selection }) {
  const mats = useMats()
  const opt = PART_MAP[selection.light]
  const id = opt.id
  const geo = getGeo(selection)
  const lx = geo.lightX
  const bodyMat = roleMaterial(opt.colorRole, mats)

  if (id === 'lt-none') return null

  if (id === 'lt-duo') {
    const lamp = (y: number, key: number) => (
      <group key={key}>
        <Cyl rt={0.082} height={0.41} pos={[lx, y, 0]} rot={[0, 0, PI / 2]} mat={mats.black} sides={26} />
        <Cyl rt={0.098} height={0.07} pos={[lx - 0.232, y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={26} />
        <Cyl rt={0.082} height={0.012} pos={[lx - 0.273, y, 0]} rot={[0, 0, PI / 2]} mat={mats.lightLens} sides={26} cast={false} />
        <Cyl rt={0.088} height={0.036} pos={[lx + 0.19, y, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={24} />
        <Ring radius={0.084} tube={0.01} pos={[lx + 0.08, y, 0]} mat={mats.accent} segments={26} />
        <RBox size={[0.065, 0.03, 0.055]} pos={[lx + 0.05, y + 0.084, 0]} mat={mats.gunmetal} radius={0.015} cast={false} />
      </group>
    )
    return (
      <group>
        <RBox size={[0.17, 0.1, 0.2]} pos={[lx + 0.05, 0.02, 0]} mat={mats.darkMetal} radius={0.028} />
        <RBox size={[0.09, 0.25, 0.16]} pos={[lx + 0.05, -0.12, 0]} mat={mats.gunmetal} radius={0.03} />
        {lamp(-0.055, 1)}
        {lamp(-0.205, 2)}
        <Cyl rt={0.031} height={0.25} pos={[lx + 0.22, -0.13, 0]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={20} />
      </group>
    )
  }

  if (id === 'lt-mini') {
    return (
      <group>
        <RBox size={[0.13, 0.09, 0.17]} pos={[lx + 0.06, 0.02, 0]} mat={mats.darkMetal} radius={0.025} />
        <Cyl rt={0.074} height={0.27} pos={[lx + 0.06, -0.12, 0]} rot={[0, 0, PI / 2]} mat={bodyMat} sides={26} />
        <Cyl rt={0.088} height={0.065} pos={[lx + 0.06 - 0.16, -0.12, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={26} />
        <Cyl rt={0.073} height={0.012} pos={[lx + 0.06 - 0.196, -0.12, 0]} rot={[0, 0, PI / 2]} mat={mats.lightLens} sides={24} cast={false} />
        <Cyl rt={0.075} height={0.035} pos={[lx + 0.06 + 0.15, -0.12, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={24} />
        <Ring radius={0.077} tube={0.009} pos={[lx + 0.06 + 0.09, -0.12, 0]} mat={mats.accent} segments={24} />
        <RBox size={[0.06, 0.026, 0.055]} pos={[lx + 0.09, -0.04, 0]} mat={mats.accent} radius={0.012} cast={false} />
      </group>
    )
  }

  return (
    <group>
      <RBox size={[0.16, 0.105, 0.2]} pos={[lx + 0.04, 0.02, 0]} mat={mats.darkMetal} radius={0.028} />
      <RBox size={[0.11, 0.17, 0.18]} pos={[lx + 0.04, -0.08, 0]} mat={mats.gunmetal} radius={0.03} />
      <Cyl rt={0.1} height={0.42} pos={[lx, -0.19, 0]} rot={[0, 0, PI / 2]} mat={bodyMat} sides={28} />
      <Cyl rt={0.12} height={0.085} pos={[lx - 0.235, -0.19, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={28} />
      <Cyl rt={0.102} height={0.012} pos={[lx - 0.282, -0.19, 0]} rot={[0, 0, PI / 2]} mat={mats.lightLens} sides={26} cast={false} />
      <Cyl rt={0.105} height={0.055} pos={[lx + 0.225, -0.19, 0]} rot={[0, 0, PI / 2]} mat={mats.gunmetal} sides={26} />
      {[-0.08, 0.02, 0.12].map((x) => (
        <Ring key={x} radius={0.102} tube={0.012} pos={[lx + x, -0.19, 0]} mat={mats.gunmetal} segments={28} />
      ))}
      <Ring radius={0.104} tube={0.011} pos={[lx + 0.17, -0.19, 0]} mat={mats.accent} segments={28} />
      <RBox size={[0.08, 0.028, 0.06]} pos={[lx + 0.07, -0.082, 0]} mat={mats.accent} radius={0.014} cast={false} />
      <Cyl rt={0.03} height={0.045} pos={[lx + 0.04, -0.01, 0.18]} rot={[PI / 2, 0, 0]} mat={mats.steel} sides={20} />
    </group>
  )
}

/* ───────────────────────────── exploded assembly ───────────────────────────── */
const EXPLODE_OFFSETS: Record<Exclude<CategoryId, 'finish'>, V3> = {
  receiver: [0, 0, 0],
  handguard: [-0.58, 0.55, 0.12],
  barrel: [-0.18, -0.42, 0.22],
  stock: [0.68, 0.06, 0.1],
  grip: [0.22, -0.36, 0.25],
  magazine: [0.02, -0.36, 0.24],
  optic: [0.02, 0.72, 0.12],
  muzzle: [-0.78, 0.12, 0.2],
  foregrip: [-0.46, -0.48, 0.4],
  light: [-0.9, 0.02, 0.36],
}

function categoryText(category: Exclude<CategoryId, 'finish'>): string {
  return CATEGORY_MAP[category].label
}

function labelAnchor(category: Exclude<CategoryId, 'finish'>, selection: Selection, geo: Geo3): V3 {
  switch (category) {
    case 'receiver': return [0.18, 0.9, 0.34]
    case 'handguard': return [geo.guardEnd + Math.min(0.48, (RX0 - geo.guardEnd) * 0.55), 0.88, 0.28]
    case 'barrel': return [geo.barrelEnd + 0.25, 0.66, 0.16]
    case 'stock': return [selection.stock === 'st-bastion' ? 2.45 : 2.25, 0.9, 0.26]
    case 'grip': return [0.9, -1.52, 0.26]
    case 'magazine': return selection.magazine === 'mg-drum200' ? [-0.34, -2.25, 0.25] : [-0.39, -2.04, 0.24]
    case 'optic': return selection.optic === 'op-none' ? [0.79, 1.3, 0.1] : selection.optic === 'op-scope' ? [0.12, 1.42, 0.1] : [0.03, 1.48, 0.12]
    case 'muzzle': return [geo.barrelEnd - 0.25, 0.64, 0.1]
    case 'foregrip': return [geo.foreX, -0.44, 0.22]
    case 'light': return [geo.lightX + 0.02, -0.42, 0.2]
  }
}

function ExplodeGroup({ offset, enabled, children }: { offset: V3; enabled: boolean; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const target = useMemo(() => new THREE.Vector3(...(enabled ? offset : [0, 0, 0])), [enabled, offset])
  useFrame((_, delta) => {
    if (!ref.current) return
    const step = 1 - Math.exp(-Math.min(delta, 0.05) * 8.5)
    ref.current.position.x += (target.x - ref.current.position.x) * step
    ref.current.position.y += (target.y - ref.current.position.y) * step
    ref.current.position.z += (target.z - ref.current.position.z) * step
  })
  return <group ref={ref}>{children}</group>
}

export interface BlasterModelProps {
  selection: Selection
  onlyCategory?: CategoryId | null
  exploded?: boolean
  showTags?: boolean
  hoverCategory?: CategoryId | null
  onPickCategory?: (category: CategoryId) => void
  onHoverCategory?: (category: CategoryId | null) => void
  canSelect?: (native: MouseEvent | PointerEvent) => boolean
}

/**
 * The complete, modular three-dimensional blaster. Every category is its own
 * clickable group; exploded mode animates the groups apart and reveals 3D labels.
 */
export function BlasterModel({
  selection,
  onlyCategory = null,
  exploded = false,
  showTags = false,
  hoverCategory = null,
  onPickCategory,
  onHoverCategory,
  canSelect,
}: BlasterModelProps) {
  const finish = FINISH_MAP[selection.finish] ?? FINISH_MAP['fn-silver']
  const materials = useModelMaterials(finish)
  const geo = useMemo(() => getGeo(selection), [selection])

  const nodes: Record<Exclude<CategoryId, 'finish'>, ReactNode> = {
    receiver: <Receiver3D selection={selection} />,
    handguard: <Handguard3D selection={selection} />,
    barrel: <Barrel3D selection={selection} />,
    stock: <Stock3D selection={selection} />,
    grip: <Grip3D selection={selection} />,
    magazine: <Magazine3D selection={selection} />,
    optic: <Optic3D selection={selection} />,
    muzzle: <Muzzle3D selection={selection} />,
    foregrip: <Foregrip3D selection={selection} />,
    light: <Light3D selection={selection} />,
  }

  const partCategories = CATEGORY_ORDER.filter((category): category is Exclude<CategoryId, 'finish'> => category !== 'finish')
  const visibleCategories = onlyCategory === null || onlyCategory === 'finish'
    ? partCategories
    : partCategories.filter((category) => category === onlyCategory)
  const interactive = Boolean(onPickCategory) && onlyCategory === null

  const handleClick = (category: Exclude<CategoryId, 'finish'>) => (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (!interactive) return
    const native = event.nativeEvent
    if (canSelect && !canSelect(native)) return
    onPickCategory?.(category)
  }

  return (
    <ModelContext.Provider value={{ materials }}>
      {visibleCategories.map((category) => {
        const highlighted = hoverCategory === category
        const showTag = showTags && onlyCategory === null && (exploded || highlighted)
        const label = labelAnchor(category, selection, geo)
        return (
          <ExplodeGroup key={category} offset={EXPLODE_OFFSETS[category]} enabled={exploded}>
            <group
              onClick={interactive ? handleClick(category) : undefined}
              onPointerOver={interactive ? (event) => {
                event.stopPropagation()
                onHoverCategory?.(category)
              } : undefined}
              onPointerOut={interactive ? (event) => {
                event.stopPropagation()
                onHoverCategory?.(null)
              } : undefined}
            >
              {nodes[category]}
              {showTag && (
                <Html center position={label} zIndexRange={[40, 0]} style={{ pointerEvents: 'none' }}>
                  <button
                    type="button"
                    className={`model-tag ${exploded ? 'model-tag-exploded' : 'model-tag-hover'} ${highlighted ? 'is-active' : ''}`}
                    style={{ pointerEvents: exploded && interactive ? 'auto' : 'none' }}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation()
                      if (interactive) onPickCategory?.(category)
                    }}
                  >
                    <small>{categoryText(category)}</small>
                    <span>{PART_MAP[selection[category]]?.name ?? ''}</span>
                  </button>
                </Html>
              )}
            </group>
          </ExplodeGroup>
        )
      })}
    </ModelContext.Provider>
  )
}
