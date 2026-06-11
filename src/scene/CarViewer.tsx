import { useMemo, useRef } from 'react'
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { useStore } from '../store'
import { makeCarBody } from './sampleGeometry'
import { carBodyRef } from './carRef'
import { DecalLayer, orientationFromNormal } from './DecalLayer'

/** カーペイント風マテリアル (クリアコート付きPBR) */
function useCarPaint() {
  return useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.6,
        roughness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      }),
    [],
  )
}

/** 車体メッシュ本体 (デカールの親)。クリックでデカールを配置する。 */
function CarMeshBody({ geometry }: { geometry: THREE.BufferGeometry }) {
  const meshRef = useRef<THREE.Mesh>(null!)
  const material = useCarPaint()
  const step = useStore((s) => s.step)
  const pending = useStore((s) => s.pendingTextureUrl)
  const addDecal = useStore((s) => s.addDecal)
  const setPending = useStore((s) => s.setPendingTextureUrl)

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (step !== 'design' || !pending || !e.face) return
    e.stopPropagation()
    const point = e.point.clone()
    // 面法線をワールドへ (車体は単位変換なしなのでローカル=ワールド)
    const normal = e.face.normal.clone().transformDirection(meshRef.current.matrixWorld).normalize()
    addDecal({
      textureUrl: pending,
      position: point,
      orientation: orientationFromNormal(point, normal),
      size: new THREE.Vector3(0.7, 0.7, 1.4),
    })
    setPending(null)
  }

  return (
    <mesh
      ref={(m) => {
        meshRef.current = m!
        carBodyRef.current = m
      }}
      geometry={geometry}
      material={material}
      onClick={handleClick}
    >
      <DecalLayer />
    </mesh>
  )
}

function ProceduralCar() {
  const geometry = useMemo(() => makeCarBody(), [])
  return <CarMeshBody geometry={geometry} />
}

function GltfCar({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  // 最初のメッシュのジオメトリを採用 (デカールの親にするため単一メッシュ化)
  const geometry = useMemo(() => {
    let g: THREE.BufferGeometry | null = null
    scene.traverse((o) => {
      if (!g && (o as THREE.Mesh).isMesh) g = (o as THREE.Mesh).geometry
    })
    return g ?? makeCarBody()
  }, [scene])
  return <CarMeshBody geometry={geometry} />
}

/** デザインモードでは画面下に状態ヒントを出すため、ポインタを変える */
function CursorHint() {
  const step = useStore((s) => s.step)
  const pending = useStore((s) => s.pendingTextureUrl)
  const gl = useThree((s) => s.gl)
  gl.domElement.style.cursor = step === 'design' && pending ? 'crosshair' : 'default'
  return null
}

export function CarViewer() {
  const modelUrl = useStore((s) => s.modelUrl)
  return (
    <Canvas
      shadows
      camera={{ position: [5, 3, 6], fov: 45 }}
      gl={{ preserveDrawingBuffer: true }} // スクショ書出しのため
    >
      <color attach="background" args={[0x101218]} />
      <hemisphereLight intensity={0.6} groundColor={0x222222} />
      <directionalLight position={[5, 8, 5]} intensity={1.3} castShadow />
      <directionalLight position={[-6, 4, -3]} intensity={0.5} />
      <pointLight position={[0, 5, 0]} intensity={0.4} />
      {modelUrl ? <GltfCar url={modelUrl} /> : <ProceduralCar />}
      <gridHelper args={[20, 20, 0x444444, 0x222222]} position={[0, -0.8, 0]} />
      <OrbitControls makeDefault enableDamping />
      <CursorHint />
    </Canvas>
  )
}
