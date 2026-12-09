import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react(), tailwind()],
  server: { port: 5174, strictPort: true },
})
