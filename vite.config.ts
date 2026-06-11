import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// @imgly/background-removal ships WASM/ONNX assets; keep them external-friendly.
export default defineConfig({
  plugins: [react()],
  server: { host: true },
})
