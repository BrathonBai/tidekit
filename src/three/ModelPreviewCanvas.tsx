import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { Bounds, Center, OrbitControls, useGLTF } from '@react-three/drei'
import { StudioLights } from './BlasterCanvas'

interface PreparedModelProps {
  url: string
  onReady?: () => void
}

/** Clone the cached glTF, orient its long axis sideways, and centre it for Bounds. */
function PreparedModel({ url, onReady }: PreparedModelProps) {
  const gltf = useGLTF(url) as unknown as { scene: THREE.Group }
  const wrapped = useMemo(() => {
    const clone = gltf.scene.clone(true)
    clone.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = box.getSize(new THREE.Vector3())
    const group = new THREE.Group()
    if (size.z > size.x * 1.15) group.rotation.y = Math.PI / 2
    group.add(clone)
    group.traverse((object) => {
      if ((object as THREE.Mesh).isMesh) {
        object.castShadow = true
        object.receiveShadow = true
      }
    })
    return group
  }, [gltf.scene])

  useEffect(() => { onReady?.() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <Center><primitive object={wrapped} /></Center>
}

interface ModelPreviewCanvasProps {
  url: string
  onReady?: () => void
  autoRotate?: boolean
}

/** Generic glTF viewer for arbitrary imported GLB files (no curated part groups needed). */
export function ModelPreviewCanvas({ url, onReady, autoRotate = false }: ModelPreviewCanvasProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
      camera={{ fov: 28, near: 0.01, far: 5000, position: [2.6, 1.7, 5.2] }}
      onCreated={({ gl }) => {
        gl.toneMappingExposure = 1.18
        gl.setClearColor(0x000000, 0)
      }}
    >
      <StudioLights />
      <Bounds fit clip observe margin={1.05}>
        <Suspense fallback={null}>
          <PreparedModel url={url} onReady={onReady} />
        </Suspense>
      </Bounds>
      <OrbitControls makeDefault enableDamping dampingFactor={0.085} autoRotate={autoRotate} autoRotateSpeed={0.85} minDistance={2} maxDistance={80} />
    </Canvas>
  )
}
