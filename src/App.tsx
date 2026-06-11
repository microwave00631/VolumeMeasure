import { Suspense } from 'react'
import { useStore } from './store'
import { CarViewer } from './scene/CarViewer'
import { DenoiseLab } from './scene/DenoiseLab'
import { StepNav } from './ui/StepNav'
import { ImportPanel } from './ui/ImportPanel'
import { DesignPanel } from './ui/DesignPanel'
import { PreviewPanel } from './ui/PreviewPanel'
import { MeasurePanel } from './ui/MeasurePanel'

export default function App() {
  const step = useStore((s) => s.step)

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 style={{ margin: '0 0 4px' }}>痛車クリエイター</h2>
        <p className="subtitle">アーキ検証スパイク</p>
        <StepNav />
        <hr />
        {step === 'import' && <ImportPanel />}
        {step === 'denoise' && (
          <div className="panel">
            <h3>LiDARデノイズ検証</h3>
            <p className="note">
              右の3Dビューで、溝付きノイズ曲面に対する平滑化を比較できます。単純平均は溝も
              鈍りますが、特徴保存バイラテラルは溝/エッジを保ちます。
            </p>
          </div>
        )}
        {step === 'design' && <DesignPanel />}
        {step === 'preview' && <PreviewPanel />}
        {step === 'measure' && <MeasurePanel />}
      </aside>

      <main className="viewport">
        {step === 'denoise' ? (
          <DenoiseLab />
        ) : (
          <Suspense fallback={<div className="loading">読み込み中…</div>}>
            <CarViewer />
          </Suspense>
        )}
      </main>
    </div>
  )
}
