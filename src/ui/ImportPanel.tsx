import { useStore } from '../store'

export function ImportPanel() {
  const modelUrl = useStore((s) => s.modelUrl)
  const setModelUrl = useStore((s) => s.setModelUrl)
  const unitsToMm = useStore((s) => s.unitsToMm)
  const setUnitsToMm = useStore((s) => s.setUnitsToMm)

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) setModelUrl(URL.createObjectURL(f))
  }

  return (
    <div className="panel">
      <h3>モデル取込</h3>
      <p className="note">
        スキャン(LiDAR)はネイティブ/既存アプリで行い、glTF/GLBをここに取り込む構成。
        未取込時はサンプル車体(手続き生成)を表示します。
      </p>
      <input type="file" accept=".glb,.gltf,model/gltf-binary" onChange={onFile} />
      {modelUrl && (
        <button className="link" onClick={() => setModelUrl(null)}>
          サンプル車体に戻す
        </button>
      )}

      <h3 style={{ marginTop: 16 }}>実寸スケール</h3>
      <p className="note">
        印刷寸法の<strong>絶対精度はこのスケールに律速</strong>されます。スキャン由来の
        実寸メタが無い場合は手動入力。1シーン単位 = ? mm。
      </p>
      <label>
        1単位 ={' '}
        <input
          type="number"
          value={unitsToMm}
          min={1}
          style={{ width: 90 }}
          onChange={(e) => setUnitsToMm(+e.target.value)}
        />{' '}
        mm
      </label>
      <p className="warn">
        ⚠ 単眼撮影だけではスケールを復元できません。LiDARの実寸 or 既知寸法の基準体が必要。
      </p>
    </div>
  )
}
