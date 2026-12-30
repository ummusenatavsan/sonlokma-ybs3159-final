import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { demoAuth } from './server/demoAuth.ts'
import { createSupabaseApi } from './server/supabaseAuth.ts'

export default defineConfig(({ mode, command, isPreview }) => {
  const env = { ...loadEnv(mode, process.cwd(), ["CRM_", "SUPABASE_"]), ...process.env }
  const configured = env.CRM_DATA_MODE?.trim() || undefined
  const demoServer = command === "serve" && !isPreview && mode !== "production"
  if (mode === "demo" && configured && configured !== "demo") {
    throw new Error("Demo başlatma isteği CRM_DATA_MODE ile çakışıyor. Yerel demo için CRM_DATA_MODE=demo seçin.")
  }
  const source = configured ?? (demoServer ? "demo" : "disabled")
  if (!["disabled", "demo", "supabase"].includes(source)) throw new Error("CRM_DATA_MODE geçersiz.")
  const adapter = source === "supabase" ? {
    name: "sonlokma-supabase-api",
    configureServer(server: import("vite").ViteDevServer) {
      server.middlewares.use(createSupabaseApi(env))
    },
    configurePreviewServer(server: import("vite").PreviewServer) {
      server.middlewares.use(createSupabaseApi(env))
    },
  } : null
  return {
  cacheDir: `node_modules/.vite-crm-${mode}`,
  define: { __CRM_MODE__: JSON.stringify(source === "demo" && !demoServer ? "disabled" : source) },
  plugins: [react(), ...(adapter ? [adapter] : source === "demo" && demoServer ? [demoAuth()] : [])],
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.demo-local/**', '**/data/**', '**/references/**', '**/server/**'] },
  },
  }
})
