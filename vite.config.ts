import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
// @ts-expect-error módulo JS sin tipos, compartido con el servidor de producción
import { createApi } from './server/app.mjs'

/** En desarrollo monta la misma API (/api/*) que usa el servidor de producción. */
function demoApi(env: Record<string, string>): Plugin {
  return {
    name: 'demo-api',
    configureServer(server) {
      const handle = createApi(env)
      server.middlewares.use(async (req, res, next) => {
        if (!(await handle(req, res))) next()
      })
    },
  }
}

export default defineConfig(({ mode }) => ({
  // Carga también variables sin prefijo VITE_ (solo para el servidor, nunca llegan al navegador)
  plugins: [react(), tailwindcss(), demoApi(loadEnv(mode, process.cwd(), ''))],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
}))
