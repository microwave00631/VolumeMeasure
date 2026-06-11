/**
 * ステッカー採寸: デカールが覆うメッシュ領域を抽出し、3D表面積と
 * 平面化後の印刷寸法・歪みを推定する。
 *
 * 精度に関する重要な注記:
 *  - 印刷寸法の絶対値は「シーン単位→mm の実寸スケール」に律速される。
 *    スケールはスキャン(LiDAR)由来の実寸メタ、または手動入力に依存する。
 *  - 二重曲面では無歪み展開ができないため、寸法は推定値であり ±誤差を伴う。
 */
import * as THREE from 'three'
import { flattenTriangles, type FlattenResult, type Tri } from './flatten'

export interface DecalBox {
  position: THREE.Vector3
  orientation: THREE.Quaternion
  size: THREE.Vector3 // 投影ボックスの幅・高さ・奥行き
}

export interface MeasureResult extends FlattenResult {
  /** mm換算の印刷寸法 */
  printWidthMm: number
  printHeightMm: number
  printAreaCm2: number
  coveredTriangles: number
}

/**
 * デカールの投影ボックス内にあるメッシュ三角形を抽出する。
 * DecalGeometry と同じく、メッシュ頂点をデカールのローカル空間へ写し、
 * 投影ボックス([-size/2, size/2])に重心が入る三角形を採用する。
 */
export function extractCoveredTriangles(mesh: THREE.Mesh, decal: DecalBox): Tri[] {
  const geom = mesh.geometry
  const indexed = geom.index ? geom : geom.clone().toNonIndexed()
  const pos = indexed.getAttribute('position') as THREE.BufferAttribute
  const index = indexed.getIndex()
  const triCount = index ? index.count / 3 : pos.count / 3

  // ワールド→デカールローカル の変換
  const decalMatrix = new THREE.Matrix4().compose(
    decal.position,
    decal.orientation,
    new THREE.Vector3(1, 1, 1),
  )
  const toLocal = decalMatrix.clone().invert()
  const meshWorld = mesh.matrixWorld

  const half = decal.size.clone().multiplyScalar(0.5)
  const out: Tri[] = []

  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3()
  const la = new THREE.Vector3(), lb = new THREE.Vector3(), lc = new THREE.Vector3()
  const centroid = new THREE.Vector3()

  const getVid = (i: number) => (index ? index.getX(i) : i)

  for (let t = 0; t < triCount; t++) {
    const ia = getVid(t * 3), ib = getVid(t * 3 + 1), ic = getVid(t * 3 + 2)
    va.fromBufferAttribute(pos, ia).applyMatrix4(meshWorld)
    vb.fromBufferAttribute(pos, ib).applyMatrix4(meshWorld)
    vc.fromBufferAttribute(pos, ic).applyMatrix4(meshWorld)

    la.copy(va).applyMatrix4(toLocal)
    lb.copy(vb).applyMatrix4(toLocal)
    lc.copy(vc).applyMatrix4(toLocal)

    centroid.copy(la).add(lb).add(lc).multiplyScalar(1 / 3)
    if (
      Math.abs(centroid.x) <= half.x &&
      Math.abs(centroid.y) <= half.y &&
      Math.abs(centroid.z) <= half.z
    ) {
      out.push({
        i: t,
        verts: [va.clone(), vb.clone(), vc.clone()],
        origIdx: [ia, ib, ic],
      })
    }
  }
  return out
}

/**
 * 採寸の総合関数。
 * @param unitsToMm 1シーン単位が何mmか (実寸スケール)
 */
export function measureDecal(mesh: THREE.Mesh, decal: DecalBox, unitsToMm: number): MeasureResult {
  const tris = extractCoveredTriangles(mesh, decal)
  const flat = flattenTriangles(tris)
  const printWidthMm = flat.bbox.width * unitsToMm
  const printHeightMm = flat.bbox.height * unitsToMm
  return {
    ...flat,
    coveredTriangles: tris.length,
    printWidthMm,
    printHeightMm,
    printAreaCm2: (flat.area3D * unitsToMm * unitsToMm) / 100,
  }
}
