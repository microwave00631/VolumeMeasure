/**
 * 背景切り抜き — ブラウザ完結 (サーバ不要)。
 * @imgly/background-removal は WASM/ONNX モデルをCDNから取得して実行する。
 *
 * 注記: MediaPipe Selfie Segmentation は人物専用なので一般物体(ロゴ/キャラ)には
 * 不適。汎用前景分離が要るためこちらを採用。初回はモデルDLで数秒かかる。
 */
import { removeBackground } from '@imgly/background-removal'

export interface CutoutResult {
  /** 透過PNGのData URL */
  url: string
  width: number
  height: number
}

export async function cutoutBackground(file: Blob): Promise<CutoutResult> {
  const blob = await removeBackground(file)
  const url = URL.createObjectURL(blob)
  const { width, height } = await imageSize(url)
  return { url, width, height }
}

function imageSize(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight })
    img.onerror = reject
    img.src = url
  })
}
