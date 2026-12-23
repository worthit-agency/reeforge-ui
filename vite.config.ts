import { execSync } from 'node:child_process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// The commit this UI was built from, shown as the serial number: Vercel gives it; elsewhere git does.
function buildId(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA
  if (sha) return sha.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return 'dev'
  }
}

// In dev, /api is proxied to nexo-bk so the browser never hits CORS.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    define: { __BUILD_ID__: JSON.stringify(buildId()) },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: (env.NEXO_API_URL || 'http://127.0.0.1:8000').replace(/\/+(api\/?)?$/, ''), changeOrigin: true },
      },
    },
  }
})
