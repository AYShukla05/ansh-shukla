import fs from 'node:fs'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function excludeAiStudioAttachments(): Plugin {
  return {
    name: 'exclude-aistudio-attachments',
    closeBundle() {
      const target = path.resolve(import.meta.dirname, 'dist', 'assets', 'aistudio')
      if (fs.existsSync(target)) {
        fs.rmSync(target, { recursive: true, force: true })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), excludeAiStudioAttachments()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
})
