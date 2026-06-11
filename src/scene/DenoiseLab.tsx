import { useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { makeGroovedSurface } from './sampleGeometry'
import {
  bilateralSmooth,
  laplacianSmooth,
  rmsDisplacement,
  type SmoothMethod,
} from '../features/denoise'

function SurfaceMesh({ geometry }: { geometry: THREE.BufferGeometry }) {
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      <mesh geometry={geometry}>
        <meshStandardMaterial color={0x88aaff} metalness={0.1} roughness={0.7} flatShading />
      </mesh>
      <lineSegments>
        <wireframeGeometry args={[geometry]} />
        <lineBasicMaterial color={0x223355} transparent opacity={0.25} />
      </lineSegments>
    </group>
  )
}

/**
 * LiDARデノイズ検証。溝付きノイズ曲面に対し、単純平均(ラプラシアン)と
 * 特徴保存バイラテラルを切り替えて、エッジ/溝の保存度を比較する。
 */
export function DenoiseLab() {
  const [method, setMethod] = useState<SmoothMethod>('bilateral')
  const [iterations, setIterations] = useState(5)
  const [rangeSigma, setRangeSigma] = useState(0.05)

  const { noisy, clean } = useMemo(() => makeGroovedSurface(), [])

  const smoothed = useMemo(() => {
    if (method === 'none') return noisy
    if (method === 'laplacian') return laplacianSmooth(noisy, { iterations })
    return bilateralSmooth(noisy, { iterations, spatialSigma: 0.12, rangeSigma })
  }, [method, iterations, rangeSigma, noisy])

  // 「正解(clean)」からの誤差で平滑化品質を測る (小さいほど良い)
  const errVsClean = useMemo(() => rmsDisplacement(smoothed, clean), [smoothed, clean])
  const movedFromNoisy = useMemo(() => rmsDisplacement(smoothed, noisy), [smoothed, noisy])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ padding: '8px 12px', background: '#1a1d26', color: '#ddd', fontSize: 13 }}>
        <div style={{ marginBottom: 6 }}>
          <strong>LiDARデノイズ検証</strong> — 溝/エッジを保ちつつ内部を平滑化できるか
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <label>
            手法:&nbsp;
            <select value={method} onChange={(e) => setMethod(e.target.value as SmoothMethod)}>
              <option value="none">なし (生ノイズ)</option>
              <option value="laplacian">単純平均(ラプラシアン) — 溝も鈍る</option>
              <option value="bilateral">特徴保存バイラテラル — 溝を保つ</option>
            </select>
          </label>
          <label>
            反復: {iterations}
            <input
              type="range" min={1} max={15} value={iterations}
              onChange={(e) => setIterations(+e.target.value)}
            />
          </label>
          {method === 'bilateral' && (
            <label>
              rangeσ(小=エッジ保存強): {rangeSigma.toFixed(3)}
              <input
                type="range" min={0.01} max={0.3} step={0.005} value={rangeSigma}
                onChange={(e) => setRangeSigma(+e.target.value)}
              />
            </label>
          )}
        </div>
        <div style={{ marginTop: 6, fontSize: 12, color: '#9fb' }}>
          正解形状からのRMS誤差: <b>{errVsClean.toFixed(4)}</b>（小さいほど良い） / 元から動いた量:{' '}
          {movedFromNoisy.toFixed(4)}
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <Canvas camera={{ position: [0, 3.5, 4], fov: 45 }}>
          <color attach="background" args={[0x0d0f14]} />
          <hemisphereLight intensity={0.7} />
          <directionalLight position={[3, 6, 4]} intensity={1} />
          <SurfaceMesh geometry={smoothed} />
          <OrbitControls makeDefault enableDamping />
        </Canvas>
      </div>
    </div>
  )
}
