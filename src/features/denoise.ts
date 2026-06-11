/**
 * LiDAR点群/メッシュ デノイズ — アーキ検証用。
 *
 * 要件: 「車体パーツ内部はなだらかに平滑化したいが、エッジ・パーツ間の溝は保つ」。
 *
 * 重要な指摘: 単純な近傍平均(=ラプラシアン平滑化)は外れ値を消すと同時に、
 * 保ちたいエッジ/溝も鈍らせてしまう。そこで法線・位置の差で重み付けする
 * 「特徴保存型バイラテラル平滑化」を実装し、両者を比較できるようにする。
 *
 * ここでは検証目的のため、頂点位置を法線方向へ動かすスカラー・バイラテラル
 * (Fleishman et al. 2003 に近い定式化) を採用する。実機では Metal/サーバ側で
 * 点群に対し実行する想定。
 */
import * as THREE from 'three'

export type SmoothMethod = 'none' | 'laplacian' | 'bilateral'

export interface DenoiseParams {
  iterations: number
  /** 近傍探索の空間半径 (シーン単位) */
  spatialSigma: number
  /** 法線/オフセット差に対する感度。小さいほどエッジを強く保つ */
  rangeSigma: number
}

interface Adjacency {
  /** 頂点iに隣接する頂点インデックス */
  neighbors: number[][]
}

/** 三角形インデックスから頂点隣接リストを構築 */
function buildAdjacency(index: ArrayLike<number>, vertexCount: number): Adjacency {
  const sets: Set<number>[] = Array.from({ length: vertexCount }, () => new Set<number>())
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2]
    sets[a].add(b); sets[a].add(c)
    sets[b].add(a); sets[b].add(c)
    sets[c].add(a); sets[c].add(b)
  }
  return { neighbors: sets.map((s) => [...s]) }
}

/**
 * 単純ラプラシアン平滑化: 各頂点を近傍の重心へ寄せる。
 * エッジ/溝も一緒に鈍る (= わざと「甘い」挙動を見せるための比較対象)。
 */
export function laplacianSmooth(
  geometry: THREE.BufferGeometry,
  params: Pick<DenoiseParams, 'iterations'>,
): THREE.BufferGeometry {
  const out = geometry.clone()
  const pos = out.getAttribute('position') as THREE.BufferAttribute
  const index = out.getIndex()!.array
  const adj = buildAdjacency(index, pos.count)
  const lambda = 0.5

  for (let it = 0; it < params.iterations; it++) {
    const next = new Float32Array(pos.array.length)
    for (let i = 0; i < pos.count; i++) {
      const ns = adj.neighbors[i]
      if (ns.length === 0) {
        next[i * 3] = pos.getX(i); next[i * 3 + 1] = pos.getY(i); next[i * 3 + 2] = pos.getZ(i)
        continue
      }
      let cx = 0, cy = 0, cz = 0
      for (const n of ns) { cx += pos.getX(n); cy += pos.getY(n); cz += pos.getZ(n) }
      cx /= ns.length; cy /= ns.length; cz /= ns.length
      next[i * 3] = pos.getX(i) + lambda * (cx - pos.getX(i))
      next[i * 3 + 1] = pos.getY(i) + lambda * (cy - pos.getY(i))
      next[i * 3 + 2] = pos.getZ(i) + lambda * (cz - pos.getZ(i))
    }
    ;(pos.array as Float32Array).set(next)
  }
  pos.needsUpdate = true
  out.computeVertexNormals()
  return out
}

/**
 * 特徴保存型バイラテラル平滑化。
 * 各頂点を法線方向にのみ動かし、移動量を「空間距離」と「近傍の法線方向への
 * 投影オフセット差(=曲率/段差の指標)」の二重ガウス重みで決める。
 * 段差(溝)やエッジでは range 重みが急減するため、ほとんど動かず保存される。
 */
export function bilateralSmooth(
  geometry: THREE.BufferGeometry,
  params: DenoiseParams,
): THREE.BufferGeometry {
  const out = geometry.clone()
  out.computeVertexNormals()
  const pos = out.getAttribute('position') as THREE.BufferAttribute
  const nor = out.getAttribute('normal') as THREE.BufferAttribute
  const index = out.getIndex()!.array
  const adj = buildAdjacency(index, pos.count)

  const sigS = params.spatialSigma
  const sigR = params.rangeSigma
  const pi = new THREE.Vector3()
  const pj = new THREE.Vector3()
  const ni = new THREE.Vector3()
  const d = new THREE.Vector3()

  for (let it = 0; it < params.iterations; it++) {
    out.computeVertexNormals()
    const next = new Float32Array(pos.array.length)
    for (let i = 0; i < pos.count; i++) {
      pi.set(pos.getX(i), pos.getY(i), pos.getZ(i))
      ni.set(nor.getX(i), nor.getY(i), nor.getZ(i))
      let sum = 0
      let weight = 0
      for (const j of adj.neighbors[i]) {
        pj.set(pos.getX(j), pos.getY(j), pos.getZ(j))
        d.subVectors(pj, pi)
        const dist = d.length()
        // 法線方向への投影オフセット = 段差/曲率の量
        const h = d.dot(ni)
        const ws = Math.exp(-(dist * dist) / (2 * sigS * sigS))
        const wr = Math.exp(-(h * h) / (2 * sigR * sigR))
        const w = ws * wr
        sum += w * h
        weight += w
      }
      const delta = weight > 1e-9 ? sum / weight : 0
      next[i * 3] = pi.x + ni.x * delta
      next[i * 3 + 1] = pi.y + ni.y * delta
      next[i * 3 + 2] = pi.z + ni.z * delta
    }
    ;(pos.array as Float32Array).set(next)
    pos.needsUpdate = true
  }
  out.computeVertexNormals()
  return out
}

/**
 * 元メッシュからのRMS変位 (平滑化でどれだけ動いたか)。
 * エッジ/溝が保たれているかを定量化する補助指標として使う。
 */
export function rmsDisplacement(a: THREE.BufferGeometry, b: THREE.BufferGeometry): number {
  const pa = a.getAttribute('position')
  const pb = b.getAttribute('position')
  const n = Math.min(pa.count, pb.count)
  let s = 0
  for (let i = 0; i < n; i++) {
    const dx = pa.getX(i) - pb.getX(i)
    const dy = pa.getY(i) - pb.getY(i)
    const dz = pa.getZ(i) - pb.getZ(i)
    s += dx * dx + dy * dy + dz * dz
  }
  return Math.sqrt(s / n)
}
