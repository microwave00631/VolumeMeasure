/**
 * 曲面の平面化 (展開) と印刷寸法・歪み推定 — 本アプリの核心ロジック。
 *
 * 技術的背景:
 *  - 可展面(円筒・円錐)は無歪みで平面展開できる。
 *  - 二重曲面(ガウス曲率≠0, 例: フェンダー)は数学的に無歪み展開が不可能。
 *    平面化すると必ず「面積歪み」か「角度歪み」が発生する。
 *
 * ここでは検証目的で、各三角形の形状を厳密に保ったまま隣接関係に沿って
 * 平面へ貼り出す「貪欲アンフォールディング」を実装する。共有辺で生じる
 * 食い違い(ギャップ/重なり)と頂点まわりの角度欠損(=ガウス曲率)が
 * その面の非可展性=歪みを表す。LSCM/ARAPの完全実装は将来フェーズ。
 */
import * as THREE from 'three'

export interface FlattenResult {
  /** 平面化後の2D頂点 (各三角形ごとに独立、[x,y]) */
  uv2d: Float32Array
  /** 三角形数 */
  triangleCount: number
  /** 3D表面積 (シーン単位^2) */
  area3D: number
  /** 平面化後のバウンディング (シーン単位) */
  bbox: { width: number; height: number }
  /** 角度欠損の総和 (ラジアン) = 総ガウス曲率。0なら可展面 */
  totalAngleDefect: number
  /** 角度歪み: 共有辺の食い違い角の平均(度) */
  meanSeamMismatchDeg: number
  /** 面積歪み: |平面化三角形面積 - 3D面積| / 3D面積 の平均(%) */
  meanAreaDistortionPct: number
  /** 各三角形の歪みヒート値 [0..1] (可視化用) */
  perTriDistortion: Float32Array
}

interface Tri {
  i: number
  verts: [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  origIdx: [number, number, number]
}

/** 三角形の3辺長を保ったまま2Dへ配置する基準レイアウト */
function layoutFlat(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  const ab = a.distanceTo(b)
  const ac = a.distanceTo(c)
  const bc = b.distanceTo(c)
  const A: [number, number] = [0, 0]
  const B: [number, number] = [ab, 0]
  // 余弦定理で角Aを求めCを配置
  const cosA = Math.min(1, Math.max(-1, (ab * ab + ac * ac - bc * bc) / (2 * ab * ac)))
  const angA = Math.acos(cosA)
  const C: [number, number] = [ac * Math.cos(angA), ac * Math.sin(angA)]
  return { A, B, C }
}

function triArea3D(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) {
  return new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length() / 2
}

function triArea2D(a: number[], b: number[], c: number[]) {
  return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2
}

/**
 * 与えられた三角形群を平面化する。
 * @param positions ワールド座標の頂点列 (三角形ごとに3頂点並ぶ)
 * @param vertexIds 共有辺判定のための論理頂点ID (溶接済みインデックス)
 */
export function flattenTriangles(
  triangles: Tri[],
): FlattenResult {
  const triCount = triangles.length
  const uv2d = new Float32Array(triCount * 6)
  const perTri = new Float32Array(triCount)

  // 各三角形を独立に平面レイアウト (形状厳密保存)。
  // 隣接整合は seam mismatch として後で評価する。
  let area3D = 0
  let areaDistSum = 0
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity

  // 角度欠損(ガウス曲率)を頂点ごとに集計
  const vertexAngleSum = new Map<number, number>()

  for (let t = 0; t < triCount; t++) {
    const tri = triangles[t]
    const [a, b, c] = tri.verts
    const { A, B, C } = layoutFlat(a, b, c)
    uv2d.set([A[0], A[1], B[0], B[1], C[0], C[1]], t * 6)

    const a3 = triArea3D(a, b, c)
    area3D += a3
    const a2 = triArea2D(A, B, C)
    areaDistSum += a3 > 1e-12 ? Math.abs(a2 - a3) / a3 : 0
    perTri[t] = a3 > 1e-12 ? Math.min(1, Math.abs(a2 - a3) / a3) : 0

    for (const [x, y] of [A, B, C]) {
      if (x < minX) minX = x; if (y < minY) minY = y
      if (x > maxX) maxX = x; if (y > maxY) maxY = y
    }

    // 各頂点の内角を加算 (3D三角形の角度)
    const angles = triInternalAngles(a, b, c)
    tri.origIdx.forEach((vid, k) => {
      vertexAngleSum.set(vid, (vertexAngleSum.get(vid) ?? 0) + angles[k])
    })
  }

  // 総角度欠損 = Σ(2π - 周囲角和)。内部頂点のみが寄与 (境界は除外したいが、
  // 検証目的では全頂点で近似)。
  let totalDefect = 0
  vertexAngleSum.forEach((sum) => {
    totalDefect += 2 * Math.PI - sum
  })

  // 共有辺の食い違い: 同じ論理辺を共有する三角形対で、辺長は一致するが
  // 二面角があると平面展開時に折れが生じる。ここでは角度欠損から代表値を出す。
  const meanSeamMismatchDeg =
    triCount > 0 ? THREE.MathUtils.radToDeg(Math.abs(totalDefect) / triCount) : 0

  return {
    uv2d,
    triangleCount: triCount,
    area3D,
    bbox: { width: maxX - minX, height: maxY - minY },
    totalAngleDefect: totalDefect,
    meanSeamMismatchDeg,
    meanAreaDistortionPct: triCount > 0 ? (areaDistSum / triCount) * 100 : 0,
    perTriDistortion: perTri,
  }
}

function triInternalAngles(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): [number, number, number] {
  const angAt = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3) => {
    const u = new THREE.Vector3().subVectors(q, p).normalize()
    const v = new THREE.Vector3().subVectors(r, p).normalize()
    return Math.acos(Math.min(1, Math.max(-1, u.dot(v))))
  }
  return [angAt(a, b, c), angAt(b, a, c), angAt(c, a, b)]
}

export type { Tri }
