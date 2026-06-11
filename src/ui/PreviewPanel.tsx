export function PreviewPanel() {
  const screenshot = () => {
    const canvas = document.querySelector('canvas')
    if (!canvas) return
    const url = canvas.toDataURL('image/png')
    const a = document.createElement('a')
    a.href = url
    a.download = 'itasha-preview.png'
    a.click()
  }

  return (
    <div className="panel">
      <h3>完成予想図</h3>
      <p className="note">
        クリアコート付きPBRで車体とデカールを合成表示します。カメラを回して構図を決め、
        PNGで書き出せます。
      </p>
      <button onClick={screenshot}>PNGで書き出し</button>
      <p className="note" style={{ marginTop: 12 }}>
        ※ 環境光(映り込み)は簡易ライトで近似しています。実機ではHDRI環境マップや
        撮影時の太陽位置(時刻+GPS)を使うと、より実車に近い見えになります。
      </p>
    </div>
  )
}
