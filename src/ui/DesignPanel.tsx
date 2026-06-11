import { useState } from 'react'
import { useStore } from '../store'
import { cutoutBackground } from '../features/cutout'

export function DesignPanel() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pending = useStore((s) => s.pendingTextureUrl)
  const setPending = useStore((s) => s.setPendingTextureUrl)
  const decals = useStore((s) => s.decals)
  const selectedId = useStore((s) => s.selectedDecalId)
  const selectDecal = useStore((s) => s.selectDecal)
  const removeDecal = useStore((s) => s.removeDecal)
  const updateDecal = useStore((s) => s.updateDecal)

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    setError(null)
    setBusy(true)
    try {
      const res = await cutoutBackground(f)
      setPending(res.url)
    } catch (err) {
      setError('背景切り抜きに失敗しました(初回はモデルDLが必要・ネット接続を確認)')
      console.error(err)
    } finally {
      setBusy(false)
    }
  }

  const selected = decals.find((d) => d.id === selectedId)

  return (
    <div className="panel">
      <h3>デザイン (画像→切抜→曲面配置)</h3>
      <input type="file" accept="image/*" onChange={onFile} disabled={busy} />
      {busy && <p className="note">背景を切り抜き中…</p>}
      {error && <p className="warn">{error}</p>}

      {pending && (
        <div className="note" style={{ marginTop: 8 }}>
          <img src={pending} alt="cutout" style={{ maxWidth: 120, background: '#fff3' }} />
          <p>車体をクリックして貼り付け位置を指定してください。</p>
        </div>
      )}

      <p className="note" style={{ marginTop: 8 }}>
        貼付は曲面への<strong>投影(DecalGeometry)</strong>です。二重曲面では実ステッカーは
        伸び・歪みを伴うため、正確な裁断寸法は「採寸」ステップで確認します。
      </p>

      <h3 style={{ marginTop: 12 }}>配置済みデカール ({decals.length})</h3>
      {decals.map((d) => (
        <div
          key={d.id}
          onClick={() => selectDecal(d.id)}
          style={{
            padding: 6,
            border: `1px solid ${d.id === selectedId ? '#2a4cff' : '#333'}`,
            borderRadius: 6,
            marginBottom: 6,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <img src={d.textureUrl} alt="" style={{ width: 36, height: 36, objectFit: 'contain' }} />
          <span style={{ flex: 1 }}>{d.id}</span>
          <button className="link" onClick={(e) => { e.stopPropagation(); removeDecal(d.id) }}>
            削除
          </button>
        </div>
      ))}

      {selected && (
        <div style={{ marginTop: 8 }}>
          <h3>サイズ調整 (投影ボックス)</h3>
          {(['x', 'y'] as const).map((axis) => (
            <label key={axis} style={{ display: 'block' }}>
              {axis === 'x' ? '幅' : '高さ'}: {selected.size[axis].toFixed(2)}
              <input
                type="range" min={0.2} max={2} step={0.05} value={selected.size[axis]}
                onChange={(e) => {
                  const size = selected.size.clone()
                  size[axis] = +e.target.value
                  updateDecal(selected.id, { size })
                }}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
