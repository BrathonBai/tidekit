import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import {
  CATEGORY_ORDER,
  CURATED_BUILDS,
  DEFAULT_SELECTION,
  FINISHES,
  FINISH_MAP,
  PART_MAP,
  type CategoryId,
} from '../data/catalog'
import type { Selection } from '../lib/build'
import { BlasterModel } from './BlasterModel'
import { StudioLights } from './BlasterCanvas'

const DIRECTIONS: Record<string, [number, number, number]> = {
  receiver: [-1.5, 1.1, 4.8],
  handguard: [-1.7, 1.2, 4.8],
  barrel: [-1.6, 1.0, 5.8],
  stock: [-1.8, 1.25, 5.8],
  grip: [-1.8, 1.0, 5.2],
  magazine: [-1.6, 1.1, 5.4],
  optic: [-2.2, 1.35, 5.0],
  muzzle: [-2.2, 1.15, 5.0],
  foregrip: [-1.6, 0.95, 5.0],
  light: [-2.3, 1.15, 5.0],
  finish: [-2.3, 1.55, 9.2],
}

function fitDistanceForBox(box: THREE.Box3, center: THREE.Vector3, direction: THREE.Vector3, aspect: number, fovDeg: number): number {
  const up = new THREE.Vector3(0, 1, 0)
  const forward = direction.clone().normalize().multiplyScalar(-1)
  const right = new THREE.Vector3().crossVectors(forward, up).normalize()
  const camUp = new THREE.Vector3().crossVectors(right, forward).normalize()
  const tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
  const tanH = tanV * aspect
  const corners = [
    new THREE.Vector3(box.min.x, box.min.y, box.min.z), new THREE.Vector3(box.min.x, box.min.y, box.max.z),
    new THREE.Vector3(box.min.x, box.max.y, box.min.z), new THREE.Vector3(box.min.x, box.max.y, box.max.z),
    new THREE.Vector3(box.max.x, box.min.y, box.min.z), new THREE.Vector3(box.max.x, box.min.y, box.max.z),
    new THREE.Vector3(box.max.x, box.max.y, box.min.z), new THREE.Vector3(box.max.x, box.max.y, box.max.z),
  ]
  let distance = 0.4
  for (const corner of corners) {
    const rel = corner.clone().sub(center)
    const x = Math.abs(rel.dot(right))
    const y = Math.abs(rel.dot(camUp))
    const z0 = -rel.dot(forward)
    distance = Math.max(distance, x / tanH - z0, y / tanV - z0)
  }
  return distance * 1.12 + 0.14
}

function CaptureScene({ selection, onlyCategory, kind, direction, width, height }: {
  selection: Selection
  onlyCategory: CategoryId | null
  kind: 'part' | 'scheme' | 'all'
  direction: THREE.Vector3
  width: number
  height: number
}) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera
  const gl = useThree((state) => state.gl)
  const groupRef = useRef<THREE.Group>(null)
  const [box, setBox] = useState<{ center: [number, number, number]; minY: number } | null>(null)
  const shadows = kind !== 'part'

  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group) return
    ;(window as unknown as { __CAPTURE_READY__?: boolean }).__CAPTURE_READY__ = false
    const measured = new THREE.Box3().setFromObject(group)
    const center = measured.getCenter(new THREE.Vector3())
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const distance = fitDistanceForBox(measured, center, direction, camera.aspect, camera.fov)
    camera.position.copy(center).addScaledVector(direction.clone().normalize(), distance)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    gl.render(group.parent as THREE.Scene, camera)
    setBox({ center: [center.x, center.y, center.z], minY: measured.min.y })
    const timer = window.setTimeout(() => {
      ;(window as unknown as { __CAPTURE_READY__?: boolean }).__CAPTURE_READY__ = true
    }, 260)
    return () => window.clearTimeout(timer)
  }, [camera, direction, gl, height, onlyCategory, selection, width])

  return (
    <>
      <StudioLights shadows={shadows} />
      <group ref={groupRef}>
        <BlasterModel selection={selection} onlyCategory={onlyCategory} />
      </group>
      {box && shadows && (
        <ContactShadows
          position={[box.center[0], box.minY - 0.07, box.center[2]]}
          scale={Math.max(4.5, (box.center[0] < -0.4 ? 11 : 9))}
          resolution={512}
          blur={2.5}
          far={3.6}
          opacity={0.3}
          color="#0b0d12"
          frames={1}
        />
      )}
    </>
  )
}

function getScenario(): {
  selection: Selection
  onlyCategory: CategoryId | null
  kind: 'part' | 'scheme' | 'all'
  direction: THREE.Vector3
} {
  const params = new URLSearchParams(window.location.search)
  const kind = (params.get('kind') ?? 'part') as 'part' | 'scheme' | 'all'

  if (kind === 'scheme') {
    const id = params.get('id')
    const curated = CURATED_BUILDS.find((item) => item.id === id) ?? CURATED_BUILDS[0]
    return { selection: { ...curated.selection }, onlyCategory: null, kind, direction: new THREE.Vector3(...DIRECTIONS.finish).normalize() }
  }

  if (kind === 'all') {
    const ids = (params.get('ids') ?? '').split(',').filter(Boolean)
    const selection = { ...DEFAULT_SELECTION }
    CATEGORY_ORDER.forEach((category, index) => {
      const candidate = ids[index]
      if (!candidate) return
      if (category === 'finish') {
        if (FINISH_MAP[candidate]) selection.finish = candidate
      } else if (PART_MAP[candidate]?.category === category) {
        selection[category] = candidate
      }
    })
    return { selection, onlyCategory: null, kind, direction: new THREE.Vector3(...DIRECTIONS.finish).normalize() }
  }

  const category = (params.get('category') ?? 'receiver') as CategoryId
  const selection = { ...DEFAULT_SELECTION }
  if (category === 'finish') {
    const finishId = params.get('option') ?? 'fn-silver'
    if (FINISH_MAP[finishId]) selection.finish = finishId
    return { selection, onlyCategory: 'finish', kind, direction: new THREE.Vector3(...DIRECTIONS.finish).normalize() }
  }
  const option = params.get('option')
  if (option && PART_MAP[option]?.category === category) selection[category] = option
  const dir = DIRECTIONS[category] ?? DIRECTIONS.receiver

  // Thumbnail framing shouldn't depend on unrelated parts that make the gun longer/taller.
  return { selection, onlyCategory: category, kind, direction: new THREE.Vector3(...dir).normalize() }
}

export function CaptureApp() {
  const scenario = useMemo(getScenario, [])
  const params = new URLSearchParams(window.location.search)
  const width = Number(params.get('w') ?? (scenario.kind === 'part' ? 720 : 1200))
  const height = Number(params.get('h') ?? (scenario.kind === 'part' ? 420 : 560))

  return (
    <div style={{ width, height, background: 'transparent', overflow: 'hidden' }}>
      <Canvas
        shadows
        dpr={1}
        frameloop="always"
        camera={{ fov: 24, near: 0.05, far: 60 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
          gl.toneMappingExposure = 1.12
        }}
      >
        <CaptureScene
          selection={scenario.selection}
          onlyCategory={scenario.onlyCategory}
          kind={scenario.kind}
          direction={scenario.direction}
          width={width}
          height={height}
        />
      </Canvas>
    </div>
  )
}
