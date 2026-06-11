import { create } from 'zustand'
import * as THREE from 'three'
import type { MeasureResult } from './features/measure'

export type Step = 'import' | 'denoise' | 'design' | 'preview' | 'measure'

export interface DecalState {
  id: string
  /** 透過済み画像のURL (背景切り抜き後) */
  textureUrl: string
  position: THREE.Vector3
  orientation: THREE.Euler
  /** 投影サイズ (シーン単位) */
  size: THREE.Vector3
}

interface AppState {
  step: Step
  setStep: (s: Step) => void

  /** アップロードされたGLBのObjectURL (なければ手続き生成カーを使用) */
  modelUrl: string | null
  setModelUrl: (u: string | null) => void

  /** 実寸スケール: 1シーン単位 = ? mm。採寸の絶対精度を左右する。 */
  unitsToMm: number
  setUnitsToMm: (v: number) => void

  /** Designステップで配置待ちの切り抜き済み画像URL (車体クリックで配置) */
  pendingTextureUrl: string | null
  setPendingTextureUrl: (u: string | null) => void

  decals: DecalState[]
  selectedDecalId: string | null
  addDecal: (d: Omit<DecalState, 'id'>) => string
  updateDecal: (id: string, patch: Partial<DecalState>) => void
  removeDecal: (id: string) => void
  selectDecal: (id: string | null) => void

  measurement: MeasureResult | null
  setMeasurement: (m: MeasureResult | null) => void
}

let decalCounter = 0

export const useStore = create<AppState>((set) => ({
  step: 'import',
  setStep: (step) => set({ step }),

  modelUrl: null,
  setModelUrl: (modelUrl) => set({ modelUrl }),

  unitsToMm: 1000, // 既定: 1単位=1m=1000mm (車体を実寸~数m想定の仮値)
  setUnitsToMm: (unitsToMm) => set({ unitsToMm }),

  pendingTextureUrl: null,
  setPendingTextureUrl: (pendingTextureUrl) => set({ pendingTextureUrl }),

  decals: [],
  selectedDecalId: null,
  addDecal: (d) => {
    const id = `decal-${++decalCounter}`
    set((s) => ({ decals: [...s.decals, { ...d, id }], selectedDecalId: id }))
    return id
  },
  updateDecal: (id, patch) =>
    set((s) => ({ decals: s.decals.map((d) => (d.id === id ? { ...d, ...patch } : d)) })),
  removeDecal: (id) =>
    set((s) => ({
      decals: s.decals.filter((d) => d.id !== id),
      selectedDecalId: s.selectedDecalId === id ? null : s.selectedDecalId,
    })),
  selectDecal: (selectedDecalId) => set({ selectedDecalId }),

  measurement: null,
  setMeasurement: (measurement) => set({ measurement }),
}))
