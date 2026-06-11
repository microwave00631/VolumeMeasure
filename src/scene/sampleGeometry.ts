/**
 * 手続き生成のサンプルジオメトリ。外部アセット/ネットワーク不要で
 * デカール投影・採寸・デノイズを検証できるようにする。
 */
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three-stdlib'

/** 車体ボディ相当: 角の丸い箱 (丸み部分が二重曲面となり採寸の歪み検証に向く) */
export function makeCarBody(): THREE.BufferGeometry {
  // 幅4 x 高さ1.4 x 奥行き2 (シーン単位)。segments を多めにして曲率を出す。
  return new RoundedBoxGeometry(4, 1.4, 2, 6, 0.5)
}

/**
 * デノイズ検証用: 中央に鋭いV溝を持つ曲面グリッドに、外れ値ノイズを加えたもの。
 * 「内部はなだらか・溝は鋭く保つ」を確認するためのテストケース。
 */
export function makeGroovedSurface(
  segments = 80,
  noiseAmp = 0.04,
): { noisy: THREE.BufferGeometry; clean: THREE.BufferGeometry } {
  const size = 4
  const buildHeight = (x: number, y: number) => {
    // 緩やかなドーム形状 (二重曲面)
    const dome = 0.3 * Math.cos((x / size) * Math.PI) * Math.cos((y / size) * Math.PI)
    // 中央の鋭いV溝 (パーツ間ギャップ相当)
    const grooveDist = Math.abs(x)
    const groove = grooveDist < 0.15 ? -0.35 * (1 - grooveDist / 0.15) : 0
    return dome + groove
  }

  const clean = new THREE.PlaneGeometry(size, size, segments, segments)
  const noisy = clean.clone()
  const cp = clean.getAttribute('position') as THREE.BufferAttribute
  const np = noisy.getAttribute('position') as THREE.BufferAttribute

  // 決定的な擬似乱数 (検証の再現性のため)
  let seed = 12345
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }

  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i)
    const y = cp.getY(i)
    const h = buildHeight(x, y)
    cp.setZ(i, h)
    // 一部の頂点を外れ値スパイクにする (LiDARの突飛点を模擬)
    const spike = rand() < 0.04 ? (rand() - 0.5) * noiseAmp * 8 : 0
    np.setZ(i, h + (rand() - 0.5) * noiseAmp + spike)
  }
  cp.needsUpdate = true
  np.needsUpdate = true
  clean.computeVertexNormals()
  noisy.computeVertexNormals()
  return { noisy, clean }
}
