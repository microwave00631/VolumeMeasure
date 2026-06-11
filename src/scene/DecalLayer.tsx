import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { Decal } from '@react-three/drei'
import { useStore, type DecalState } from '../store'

/** 単一デカール: テクスチャを非同期ロードして投影する */
function DecalItem({ decal, selected }: { decal: DecalState; selected: boolean }) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)

  useEffect(() => {
    let disposed = false
    new THREE.TextureLoader().load(decal.textureUrl, (t) => {
      t.colorSpace = THREE.SRGBColorSpace
      if (!disposed) setTexture(t)
    })
    return () => {
      disposed = true
    }
  }, [decal.textureUrl])

  if (!texture) return null
  return (
    <Decal
      position={decal.position.toArray()}
      rotation={[decal.orientation.x, decal.orientation.y, decal.orientation.z]}
      scale={decal.size.toArray()}
    >
      <meshPhysicalMaterial
        map={texture}
        transparent
        polygonOffset
        polygonOffsetFactor={-10}
        roughness={0.4}
        clearcoat={1}
        clearcoatRoughness={0.2}
        emissive={selected ? new THREE.Color(0x2244ff) : new THREE.Color(0x000000)}
        emissiveIntensity={selected ? 0.15 : 0}
      />
    </Decal>
  )
}

/** 車体メッシュの子として全デカールを描画する */
export function DecalLayer() {
  const decals = useStore((s) => s.decals)
  const selectedId = useStore((s) => s.selectedDecalId)
  return (
    <>
      {decals.map((d) => (
        <DecalItem key={d.id} decal={d} selected={d.id === selectedId} />
      ))}
    </>
  )
}

/**
 * クリック点の法線からデカールの向き(Euler)を作る。
 * デカールはローカル+Zを投影方向とするため、+Zを法線に合わせる。
 */
export function orientationFromNormal(point: THREE.Vector3, normal: THREE.Vector3): THREE.Euler {
  const m = new THREE.Matrix4()
  const up = Math.abs(normal.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
  const target = point.clone().add(normal)
  m.lookAt(point, target, up)
  const e = new THREE.Euler().setFromRotationMatrix(m)
  return e
}
