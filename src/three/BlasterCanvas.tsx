import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei'
import type { CategoryId } from '../data/catalog'
import type { Selection } from '../lib/build'
import { BlasterModel } from './BlasterModel'

export interface BlasterCameraApi {
  nudge: (dTheta: number, dPhi: number) => void
  reset: () => void
  setPreset: (preset: 'quarter' | 'side' | 'top' | 'front') => void
  zoom: (factor: number) => void
}

type FitMode = 'normal' | 'exploded'

interface CameraRigProps {
  cameraRef: RefObject<BlasterCameraApi | null>
  fitMode: FitMode
  autoRotate: boolean
}

const DEFAULT_DIRECTION = new THREE.Vector3(-3.1, 2.05, 10.2).normalize()
const PRESETS: Record<string, THREE.Vector3> = {
  quarter: DEFAULT_DIRECTION.clone(),
  side: new THREE.Vector3(-0.35, 1.15, 10.5).normalize(),
  top: new THREE.Vector3(-1.2, 10, 4.2).normalize(),
  front: new THREE.Vector3(-10, 1.8, 2.8).normalize(),
}

function frameForMode(mode: FitMode) {
  if (mode === 'exploded') {
    return { target: new THREE.Vector3(0.02, -0.42, 0), halfW: 4.22, halfH: 3.16 }
  }
  return { target: new THREE.Vector3(-0.14, -0.3, 0), halfW: 3.58, halfH: 2.08 }
}

function CameraRig({ cameraRef, fitMode, autoRotate }: CameraRigProps) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera
  const size = useThree((state) => state.size)
  const controlsRef = useRef<any>(null)
  const stateRef = useRef({ width: size.width, height: size.height, fitMode })
  stateRef.current = { width: size.width, height: size.height, fitMode }

  const fit = useCallback((direction?: THREE.Vector3, mode: FitMode = stateRef.current.fitMode) => {
    const controls = controlsRef.current
    if (!controls) return
    const { width, height } = stateRef.current
    if (width < 2 || height < 2) return
    const aspect = width / height
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    const frame = frameForMode(mode)
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const distance = Math.max(frame.halfH / Math.tan(vFov / 2), frame.halfW / Math.tan(hFov / 2)) * 1.08 + 0.72

    let dir = direction
    if (!dir) {
      const offset = camera.position.clone().sub(controls.target)
      if (offset.lengthSq() < 0.001) dir = DEFAULT_DIRECTION.clone()
      else dir = offset.normalize()
    }
    controls.target.copy(frame.target)
    camera.position.copy(frame.target).addScaledVector(dir.normalize(), distance)
    controls.update()
  }, [camera])

  // Refit only when the viewport size or layout mode really changes, preserving the user's orbit angle.
  useEffect(() => {
    fit(undefined, fitMode)
  }, [size.width, size.height, fitMode, fit])

  useEffect(() => {
    const api: BlasterCameraApi = {
      nudge(dTheta, dPhi) {
        const controls = controlsRef.current
        if (!controls) return
        const offset = camera.position.clone().sub(controls.target)
        const spherical = new THREE.Spherical().setFromVector3(offset)
        spherical.theta += dTheta
        spherical.phi = THREE.MathUtils.clamp(spherical.phi + dPhi, 0.28, 1.86)
        camera.position.copy(controls.target).add(offset.setFromSpherical(spherical))
        controls.update()
      },
      reset() {
        fit(PRESETS.quarter.clone(), 'normal')
      },
      setPreset(preset) {
        const dir = PRESETS[preset] ?? PRESETS.quarter
        fit(dir.clone(), 'normal')
      },
      zoom(factor) {
        const controls = controlsRef.current
        if (!controls) return
        const offset = camera.position.clone().sub(controls.target)
        offset.multiplyScalar(factor)
        const length = THREE.MathUtils.clamp(offset.length(), controls.minDistance, controls.maxDistance)
        offset.setLength(length)
        camera.position.copy(controls.target).add(offset)
        controls.update()
      },
    }
    cameraRef.current = api
    return () => {
      if (cameraRef.current === api) cameraRef.current = null
    }
  }, [camera, cameraRef, fit])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.085}
      enablePan
      screenSpacePanning
      rotateSpeed={0.68}
      zoomSpeed={0.82}
      panSpeed={0.72}
      minDistance={4.2}
      maxDistance={24}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.56}
      autoRotate={autoRotate}
      autoRotateSpeed={0.85}
    />
  )
}

export function StudioLights({ shadows = true }: { shadows?: boolean }) {
  return (
    <>
      <ambientLight intensity={0.38} />
      <directionalLight
        position={[-5, 7, 6]}
        intensity={2.5}
        color="#fffaf3"
        castShadow={shadows}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-near={0.5}
        shadow-camera-far={25}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[4.5, 3.2, 5.5]} intensity={1.25} color="#ffead7" />
      <directionalLight position={[0.5, 3, -6]} intensity={2.2} color="#7498f5" />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 5, 5]} scale={[10, 5, 1]} />
        <Lightformer form="rect" intensity={2.4} color="#b8ccff" position={[-6, 2, 3]} scale={[5, 7, 1]} />
        <Lightformer form="rect" intensity={1.8} color="#ffe9d4" position={[6, 2, 2]} scale={[5, 6, 1]} />
        <Lightformer form="rect" intensity={2.7} color="#9fb8f8" position={[0, 3, -7]} rotation={[0, 0, 0]} scale={[10, 6, 1]} />
        <Lightformer form="ring" intensity={2.2} color="#ffffff" position={[2, 6, 2]} scale={2.3} />
      </Environment>
    </>
  )
}

interface BlasterCanvasProps {
  selection: Selection
  exploded: boolean
  cameraRef: RefObject<BlasterCameraApi | null>
  onPickCategory: (category: CategoryId) => void
  autoRotate?: boolean
}

/**
 * Interactive WebGL viewport: orbit / zoom / pan, tap-to-select parts, soft studio lighting,
 * animated exploded assembly and camera rig hooks for the on-screen D-pad.
 */
export function BlasterCanvas({ selection, exploded, cameraRef, onPickCategory, autoRotate = false }: BlasterCanvasProps) {
  const [hoverCategory, setHoverCategory] = useState<CategoryId | null>(null)
  const dragStart = useRef<{ x: number; y: number } | null>(null)
  const selectionKey = Object.values(selection).join('|')

  const canSelect = useCallback((native: MouseEvent | PointerEvent) => {
    const start = dragStart.current
    if (!start) return true
    return Math.hypot(native.clientX - start.x, native.clientY - start.y) < 6
  }, [])

  useEffect(() => {
    // clear stale hover when the visible part set changes
    setHoverCategory(null)
  }, [selection])

  return (
    <div
      className={`blaster-canvas-wrap ${hoverCategory ? 'has-hover' : ''}`}
      onPointerDownCapture={(event) => {
        dragStart.current = { x: event.clientX, y: event.clientY }
      }}
      onPointerMoveCapture={(event) => {
        // R3F reads this via canSelect; keeping the ref updated without state avoids re-renders.
        if (dragStart.current) {
          const distance = Math.hypot(event.clientX - dragStart.current.x, event.clientY - dragStart.current.y)
          if (distance > 6) (dragStart.current as { x: number; y: number; moved?: boolean }).moved = true
        }
      }}
      onPointerUpCapture={(event) => {
        const start = dragStart.current as ({ x: number; y: number; moved?: boolean } | null)
        if (start) start.moved = Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6
      }}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        camera={{ fov: 26, near: 0.1, far: 80, position: [-3.2, 2.1, 10.3] }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 1.12
          gl.setClearColor(0x000000, 0)
        }}
      >
        <StudioLights />
        <BlasterModel
          selection={selection}
          exploded={exploded}
          showTags
          hoverCategory={hoverCategory}
          onHoverCategory={setHoverCategory}
          onPickCategory={onPickCategory}
          canSelect={canSelect}
        />
        <ContactShadows
          key={`${selectionKey}-${exploded}`}
          position={[0.05, -2.56, 0]}
          scale={12}
          resolution={512}
          blur={2.5}
          far={4.5}
          opacity={0.34}
          color="#070b17"
          frames={exploded ? Infinity : 1}
        />
        <CameraRig cameraRef={cameraRef} fitMode={exploded ? 'exploded' : 'normal'} autoRotate={autoRotate} />
      </Canvas>
    </div>
  )
}
