import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vite config: React (JSX) + Tailwind CSS v4 plugin
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Must match CLIENT_URL in server/.env (CORS + cookies)
  server: { port: 5199, strictPort: true },
  preview: { port: 5199, strictPort: true },
})
