import { useStore, type Step } from '../store'

const STEPS: { key: Step; label: string }[] = [
  { key: 'import', label: '1. 取込' },
  { key: 'denoise', label: '2. デノイズ検証' },
  { key: 'design', label: '3. デザイン' },
  { key: 'preview', label: '4. 完成予想' },
  { key: 'measure', label: '5. 採寸' },
]

export function StepNav() {
  const step = useStore((s) => s.step)
  const setStep = useStore((s) => s.setStep)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {STEPS.map((s) => (
        <button
          key={s.key}
          onClick={() => setStep(s.key)}
          style={{
            textAlign: 'left',
            padding: '8px 10px',
            borderRadius: 6,
            border: '1px solid #333',
            background: step === s.key ? '#2a4cff' : '#1a1d26',
            color: step === s.key ? '#fff' : '#bbb',
            cursor: 'pointer',
          }}
        >
          {s.label}
        </button>
      ))}
    </div>
  )
}
