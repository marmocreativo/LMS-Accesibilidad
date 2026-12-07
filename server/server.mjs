/**
 * Servidor de producción: sirve el build (dist/) y la API del demo.
 * Variables de entorno: PORT, DEMO_PASSWORD, GEMINI_API_KEY, GEMINI_MODEL, GEMINI_THINKING, SESSION_SECRET
 */
import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import { createServer } from "node:http"
import { extname, join, normalize, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { createApi } from "./app.mjs"

const PORT = Number(process.env.PORT) || 3000
const ROOT = resolve(fileURLToPath(new URL("../dist", import.meta.url)))

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), geolocation=(self), microphone=(self)",
  "X-Robots-Tag": "noindex, nofollow",
}

const api = createApi(process.env)

async function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost")
  let file = normalize(join(ROOT, decodeURIComponent(url.pathname)))
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(400); res.end(); return }

  let info = await stat(file).catch(() => null)
  if (info?.isDirectory()) { file = join(file, "index.html"); info = await stat(file).catch(() => null) }
  // Rutas de la SPA (p. ej. /cursos/...) → index.html
  const isAsset = /\.[a-z0-9]+$/i.test(url.pathname)
  if (!info && !isAsset) { file = join(ROOT, "index.html"); info = await stat(file).catch(() => null) }
  if (!info) { res.writeHead(404, SECURITY_HEADERS); res.end("No encontrado"); return }

  const immutable = url.pathname.startsWith("/assets/")
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": TYPES[extname(file)] || "application/octet-stream",
    "Content-Length": info.size,
    "Cache-Control": immutable ? "public, max-age=31536000, immutable" : "no-cache",
  })
  if (req.method === "HEAD") { res.end(); return }
  createReadStream(file).pipe(res)
}

createServer(async (req, res) => {
  if (await api(req, res)) return
  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); res.end(); return }
  await serveStatic(req, res)
}).listen(PORT, () => console.log(`[demo] Aula LMS escuchando en el puerto ${PORT}`))
