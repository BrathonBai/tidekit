import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { ContactShadows, OrbitControls, useGLTF } from '@react-three/drei'
import type { RealModelDef, RealPartGroup } from '../data/realModels'
import { StudioLights } from './BlasterCanvas'

export interface RealCameraApi {
  reset: () => void
  zoom: (factor: number) => void
}

const DEFAULT_DIRECTION = new THREE.Vector3(-3.1, 1.82, 10.2).normalize()
const TARGET = new THREE.Vector3(0, -0.02, 0)
const TARGET_EXPLODED = new THREE.Vector3(0, -0.05, 0)

function frameForMode(exploded: boolean) {
  return exploded
    ? { target: TARGET_EXPLODED, halfW: 5.78, halfH: 2.72 }
    : { target: TARGET, halfW: 4.02, halfH: 2.18 }
}

interface CameraRigProps {
  cameraRef: RefObject<RealCameraApi | null>
  exploded: boolean
  autoRotate: boolean
}

function RealCameraRig({ cameraRef, exploded, autoRotate }: CameraRigProps) {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera
  const size = useThree((state) => state.size)
  const controlsRef = useRef<any>(null)
  const stateRef = useRef({ width: size.width, height: size.height, exploded })
  stateRef.current = { width: size.width, height: size.height, exploded }

  const fit = useCallback((direction?: THREE.Vector3, mode = stateRef.current.exploded) => {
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
      dir = offset.lengthSq() < 0.001 ? DEFAULT_DIRECTION.clone() : offset.normalize()
    }
    controls.target.copy(frame.target)
    camera.position.copy(frame.target).addScaledVector(dir.normalize(), distance)
    controls.update()
  }, [camera])

  useEffect(() => { fit(undefined, exploded) }, [size.width, size.height, exploded, fit])

  useEffect(() => {
    const api: RealCameraApi = {
      reset() {
        fit(DEFAULT_DIRECTION.clone(), stateRef.current.exploded)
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
    return () => { if (cameraRef.current === api) cameraRef.current = null }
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
      maxDistance={26}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI * 0.56}
      autoRotate={autoRotate}
      autoRotateSpeed={0.85}
    />
  )
}

type Material = THREE.MeshStandardMaterial

interface AssemblyHandle {
  def: RealPartGroup
  group: THREE.Group
  offset: THREE.Vector3
  meshes: THREE.Mesh[]
  materials: Material[]
}

interface RealAssemblyProps {
  model: RealModelDef
  exploded: boolean
  activePart: string | null
  canSelect: (native: MouseEvent | PointerEvent) => boolean
  onSelectPart?: (id: string) => void
}

/**
 * Flattens the downloaded glTF into a local, group-level assembly. Top-level
 * rig groups keep their authored transforms (including the cm→m root scale and
 * rotation), while every mesh gets its own material clone so a single part can
 * be highlighted without lighting the whole gun.
 */
function RealAssembly({ model, exploded, activePart, canSelect, onSelectPart }: RealAssemblyProps) {
  const gltf = useGLTF(model.file) as unknown as { scene: THREE.Group }
  const [hovered, setHovered] = useState<string | null>(null)

  const assembly = useMemo(() => {
    const source = gltf.scene
    source.updateMatrixWorld(true)
    const holder = new THREE.Group()
    holder.name = 'cc0-real-assembly'
    const handles: AssemblyHandle[] = []

    for (const part of model.parts) {
      const group = new THREE.Group()
      group.name = `part-${part.id}`
      for (const nodeName of part.nodes) {
        const sourceNode = source.getObjectByName(nodeName)
        if (!sourceNode) continue
        const node = sourceNode.clone(true)
        node.matrixAutoUpdate = true
        node.matrix.copy(sourceNode.matrixWorld)
        node.matrix.decompose(node.position, node.quaternion, node.scale)
        group.add(node)
      }
      holder.add(group)
      const meshes: THREE.Mesh[] = []
      const materials: Material[] = []
      group.traverse((object) => {
        if (!(object as THREE.Mesh).isMesh) return
        const mesh = object as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
        mesh.frustumCulled = false
        mesh.userData.realPart = part.id
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((material) => material.clone())
        } else if (mesh.material) {
          mesh.material = mesh.material.clone()
        }
        const cloned = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const material of cloned) {
          if (!(material as Material).isMeshStandardMaterial) continue
          const standard = material as Material
          standard.envMapIntensity = 1.15
          standard.needsUpdate = true
          materials.push(standard)
        }
        meshes.push(mesh)
      })
      handles.push({ def: part, group, offset: new THREE.Vector3(...part.offset), meshes, materials })
    }

    holder.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(holder)
    const center = box.getCenter(new THREE.Vector3())
    const size = box.getSize(new THREE.Vector3())
    holder.position.set(-center.x, -center.y, -center.z)
    const scale = 7.45 / Math.max(size.z, 0.01)
    return { holder, handles, size, scale }
  }, [gltf.scene, model])

  useEffect(() => {
    return () => {
      for (const handle of assembly.handles) {
        for (const material of handle.materials) material.dispose()
      }
    }
  }, [assembly])

  useFrame((_, delta) => {
    const step = 1 - Math.exp(-Math.min(delta, 0.05) * 8.5)
    for (const handle of assembly.handles) {
      const target = exploded ? handle.offset : ZERO
      handle.group.position.x += (target.x - handle.group.position.x) * step
      handle.group.position.y += (target.y - handle.group.position.y) * step
      handle.group.position.z += (target.z - handle.group.position.z) * step
    }
  })

  const highlighted = hovered ?? activePart
  useEffect(() => {
    for (const handle of assembly.handles) {
      const on = highlighted === handle.def.id
      for (const material of handle.materials) {
        material.emissive.set(on ? '#2050cb' : '#000000')
        material.emissiveIntensity = on ? 0.32 : 0
      }
    }
  }, [assembly, highlighted])

  const partFromEvent = (event: ThreeEvent<PointerEvent | MouseEvent>): string | null => {
    return (event.object.userData?.realPart as string | undefined) ?? null
  }

  const select = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (!canSelect(event.nativeEvent)) return
    const id = partFromEvent(event)
    if (id && onSelectPart) onSelectPart(id)
  }

  return (
    <group rotation={[0, Math.PI / 2, 0]} scale={assembly.scale}>
      <primitive
        object={assembly.holder}
        onClick={select}
        onPointerOver={(event: ThreeEvent<PointerEvent>) => {
          event.stopPropagation()
          const id = partFromEvent(event)
          if (id) setHovered(id)
        }}
        onPointerOut={(event: ThreeEvent<PointerEvent>) => {
          const id = partFromEvent(event)
          if (id) setHovered((current) => (current === id ? null : current))
        }}
      />
    </group>
  )
}

const ZERO = new THREE.Vector3(0, 0, 0)

interface RealModelCanvasProps {
  model: RealModelDef
  exploded: boolean
  activePart: string | null
  cameraRef: RefObject<RealCameraApi | null>
  autoRotate?: boolean
  onSelectPart?: (id: string) => void
}

/** WebGL viewport for real, source-credited CC0 GLB assemblies. */
export function RealModelCanvas({ model, exploded, activePart, cameraRef, autoRotate = false, onSelectPart }: RealModelCanvasProps) {
  const dragStart = useRef<{ x: number; y: number } | null>(null)

  const canSelect = useCallback((native: MouseEvent | PointerEvent) => {
    const start = dragStart.current
    if (!start) return true
    return Math.hypot(native.clientX - start.x, native.clientY - start.y) < 6
  }, [])

  return (
    <div
      className="real-canvas-wrap"
      onPointerDownCapture={(event) => { dragStart.current = { x: event.clientX, y: event.clientY } }}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        camera={{ fov: 26, near: 0.1, far: 80, position: [-3.2, 1.9, 10.3] }}
        onCreated={({ gl }) => {
          gl.toneMappingExposure = 1.18
          gl.setClearColor(0x000000, 0)
        }}
      >
        <StudioLights />
        <Suspense fallback={null}>
          <RealAssembly
            model={model}
            exploded={exploded}
            activePart={activePart}
            canSelect={canSelect}
            onSelectPart={onSelectPart}
          />
        </Suspense>
        <ContactShadows position={[0, -1.36, 0]} scale={13} resolution={512} blur={2.5} far={4.8} opacity={0.32} color="#070b17" frames={exploded ? Infinity : 1} />
        <RealCameraRig cameraRef={cameraRef} exploded={exploded} autoRotate={autoRotate} />
      </Canvas>
    </div>
  )
}
