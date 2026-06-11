import { useRef } from 'react'
import * as THREE from 'three'
import { useStore } from '../store'
import { carBodyRef } from '../scene/carRef'
import { measureDecal, type DecalBox } from '../features/measure'
import type { MeasureResult } from '../features/measure'

/** 展開図(平面化結果)を2Dキャンバスへ描画。歪みをヒートカラーで表示 */
function drawUnwrap(canvas: HTMLCanvasElement, m: MeasureResult) {
  const ctx = canvas.getContext('2d')!
  const W = canvas.width, H = canvas.height
  ctx.clearRect(0, 0, W, H)
  ctx.fillStyle = '#0d0f14'
  ctx.fillRect(0, 0, W, H)

  if (m.triangleCount === 0) {
    ctx.fillStyle = '#f88'
    ctx.fillText('被覆三角形なし — デカールを車体上に配置してください', 16, 24)
    return
  }

  // uv2dのバウンディングを求めてフィット
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (let i = 0; i < m.uv2d.length; i += 2) {
    minX = Math.min(minX, m.uv2d[i]); maxX = Math.max(maxX, m.uv2d[i])
    minY = Math.min(minY, m.uv2d[i + 1]); maxY = Math.max(maxY, m.uv2d[i + 1])
  }
  const pad = 20
  const scale = Math.min((W - pad * 2) / (maxX - minX || 1), (H - pad * 2) / (maxY - minY || 1))
  const tx = (x: number) => pad + (x - minX) * scale
  const ty = (y: number) => H - pad - (y - minY) * scale

  for (let t = 0; t < m.triangleCount; t++) {
    const o = t * 6
    const heat = m.perTriDistortion[t] // 0..1
    const r = Math.round(60 + heat * 195)
    const g = Math.round(200 - heat * 180)
    ctx.fillStyle = `rgb(${r},${g},90)`
    ctx.strokeStyle = '#0008'
    ctx.beginPath()
    ctx.moveTo(tx(m.uv2d[o]), ty(m.uv2d[o + 1]))
    ctx.lineTo(tx(m.uv2d[o + 2]), ty(m.uv2d[o + 3]))
    ctx.lineTo(tx(m.uv2d[o + 4]), ty(m.uv2d[o + 5]))
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
}

export function MeasurePanel() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const decals = useStore((s) => s.decals)
  const selectedId = useStore((s) => s.selectedDecalId)
  const unitsToMm = useStore((s) => s.unitsToMm)
  const measurement = useStore((s) => s.measurement)
  const setMeasurement = useStore((s) => s.setMeasurement)

  const selected = decals.find((d) => d.id === selectedId) ?? decals[0]

  const run = () => {
    const mesh = carBodyRef.current
    if (!mesh || !selected) return
    const box: DecalBox = {
      position: selected.position.clone(),
      orientation: new THREE.Quaternion().setFromEuler(selected.orientation),
      size: selected.size.clone(),
    }
    const res = measureDecal(mesh, box, unitsToMm)
    setMeasurement(res)
    requestAnimationFrame(() => {
      if (canvasRef.current) drawUnwrap(canvasRef.current, res)
    })
  }

  const downloadUnwrap = () => {
    if (!canvasRef.current) return
    const a = document.createElement('a')
    a.href = canvasRef.current.toDataURL('image/png')
    a.download = 'sticker-unwrap.png'
    a.click()
  }

  return (
    <div className="panel">
      <h3>ステッカー採寸 / 印刷寸法推定</h3>
      <p className="note">
        選択中デカールが覆う車体面を抽出→3D面積を積算→平面展開し、印刷寸法と曲面歪みを推定します。
      </p>
      <button onClick={run} disabled={!selected}>
        {selected ? `採寸する (${selected.id})` : 'デカールを配置してください'}
      </button>

      {measurement && (
        <div className="note" style={{ marginTop: 10, lineHeight: 1.7 }}>
          <div>被覆三角形: <b>{measurement.coveredTriangles}</b></div>
          <div>3D表面積: <b>{measurement.printAreaCm2.toFixed(1)} cm²</b></div>
          <div>
            推定印刷寸法: <b>{measurement.printWidthMm.toFixed(0)} × {measurement.printHeightMm.toFixed(0)} mm</b>
          </div>
          <div>
            面積歪み(平均): <b>{measurement.meanAreaDistortionPct.toFixed(2)} %</b>
          </div>
          <div>
            総ガウス曲率(角度欠損): <b>{measurement.totalAngleDefect.toFixed(3)} rad</b>{' '}
            {Math.abs(measurement.totalAngleDefect) < 0.05 ? '→ ほぼ可展面' : '→ 二重曲面(無歪み展開不可)'}
          </div>
          <p className="warn">
            ⚠ 寸法は推定値です。絶対精度は実寸スケール({unitsToMm}mm/単位)に依存。二重曲面では
            裁断にダーツ/伸縮ビニールが必要です。
          </p>
        </div>
      )}

      <h3 style={{ marginTop: 12 }}>展開図 (歪みヒートマップ)</h3>
      <canvas
        ref={canvasRef}
        width={300}
        height={240}
        style={{ width: '100%', border: '1px solid #333', borderRadius: 6, background: '#0d0f14' }}
      />
      <div style={{ fontSize: 11, color: '#888' }}>緑=低歪み / 赤=高歪み</div>
      <button className="link" onClick={downloadUnwrap} disabled={!measurement}>
        展開図PNGを書き出し
      </button>
    </div>
  )
}
