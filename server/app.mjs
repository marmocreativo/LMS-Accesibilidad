/**
 * API del demo (sin dependencias):
 *   POST /api/login    { password } → cookie de sesión si coincide con DEMO_PASSWORD
 *   GET  /api/session  → estado de la sesión y configuración de IA
 *   POST /api/logout   → cierra la sesión
 *   POST /api/genai/*  → proxy a Gemini; la clave GEMINI_API_KEY nunca sale del servidor
 *   GET  /api/health   → para el healthcheck del contenedor
 *
 * Se usa igual en producción (server/server.mjs) y en desarrollo (middleware de Vite).
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"

const COOKIE = "lms_demo"
const SESSION_HOURS = 12
const GEMINI_ORIGIN = "https://generativelanguage.googleapis.com"
const MAX_BODY = 1024 * 1024 // 1 MB
// Solo se permiten llamadas de generación de contenido; nada de listar modelos, archivos, etc.
const ALLOWED_PATH = /^\/v1(beta)?\/models\/[\w.-]+:generateContent$/

function json(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers })
  res.end(JSON.stringify(body))
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on("data", (c) => {
      size += c.length
      if (size > MAX_BODY) { reject(Object.assign(new Error("too_large"), { status: 413 })); req.destroy(); return }
      chunks.push(c)
    })
    req.on("end", () => resolve(Buffer.concat(chunks)))
    req.on("error", reject)
  })
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((p) => p.trim().split("=")).filter(([k]) => k).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]))
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

export function createApi(env = process.env) {
  const password = env.DEMO_PASSWORD
  const geminiKey = env.GEMINI_API_KEY
  const config = {
    gemini: Boolean(geminiKey),
    model: env.GEMINI_MODEL || "gemini-3.8-flash",
    thinking: (env.GEMINI_THINKING || "LOW").toUpperCase(),
  }
  // Si no se define SESSION_SECRET, cada reinicio invalida las sesiones (aceptable para un demo)
  const secret = env.SESSION_SECRET || randomBytes(32).toString("hex")

  if (!password) console.warn("[demo] DEMO_PASSWORD no está definida: nadie podrá entrar al demo.")
  if (!geminiKey) console.warn("[demo] GEMINI_API_KEY no está definida: el asistente usará el modo demostración.")

  const sign = (payload) => createHmac("sha256", secret).update(payload).digest("base64url")
  const newToken = () => {
    const exp = Date.now() + SESSION_HOURS * 3600_000
    const payload = `${exp}.${randomBytes(8).toString("hex")}`
    return `${payload}.${sign(payload)}`
  }
  const validToken = (token) => {
    if (!token) return false
    const i = token.lastIndexOf(".")
    if (i < 0) return false
    const payload = token.slice(0, i)
    if (!safeEqual(token.slice(i + 1), sign(payload))) return false
    return Number(payload.split(".")[0]) > Date.now()
  }
  const isAuthed = (req) => validToken(parseCookies(req.headers.cookie)[COOKIE])

  const cookieHeader = (req, value, maxAge) => {
    const secure = req.headers["x-forwarded-proto"] === "https" || req.socket.encrypted ? "; Secure" : ""
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`
  }

  // Límite simple de intentos de acceso por IP: 10 por cada 10 minutos
  const attempts = new Map()
  const tooMany = (ip) => {
    const now = Date.now()
    const list = (attempts.get(ip) || []).filter((t) => now - t < 600_000)
    attempts.set(ip, list)
    return list.length >= 10
  }
  // Detrás de Traefik (Dokploy) la IP real es la última de X-Forwarded-For; las anteriores las puede inventar el cliente
  const clientIp = (req) => String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",").pop().trim()

  /** Devuelve true si atendió la petición. */
  return async function handle(req, res) {
    const url = new URL(req.url, "http://localhost")
    if (!url.pathname.startsWith("/api/")) return false

    try {
      if (url.pathname === "/api/health") {
        json(res, 200, { ok: true })
        return true
      }

      if (url.pathname === "/api/login" && req.method === "POST") {
        const ip = clientIp(req)
        if (tooMany(ip)) {
          json(res, 429, { ok: false, error: "Demasiados intentos. Espera unos minutos." })
          return true
        }
        let body = {}
        try { body = JSON.parse((await readBody(req)).toString() || "{}") } catch { /* cuerpo inválido */ }
        if (password && typeof body.password === "string" && safeEqual(body.password, password)) {
          attempts.delete(ip)
          json(res, 200, { ok: true, ...config }, { "Set-Cookie": cookieHeader(req, newToken(), SESSION_HOURS * 3600) })
        } else {
          attempts.get(ip)?.push(Date.now()) ?? attempts.set(ip, [Date.now()])
          json(res, 401, { ok: false, error: "La clave no es correcta." })
        }
        return true
      }

      if (url.pathname === "/api/session" && req.method === "GET") {
        if (isAuthed(req)) json(res, 200, { ok: true, ...config })
        else json(res, 401, { ok: false })
        return true
      }

      if (url.pathname === "/api/logout" && req.method === "POST") {
        json(res, 200, { ok: true }, { "Set-Cookie": cookieHeader(req, "", 0) })
        return true
      }

      if (url.pathname.startsWith("/api/genai/")) {
        if (!isAuthed(req)) { json(res, 401, { error: { message: "Sesión no válida" } }); return true }
        if (!geminiKey) { json(res, 503, { error: { message: "El servidor no tiene GEMINI_API_KEY" } }); return true }
        const path = url.pathname.slice("/api/genai".length)
        if (req.method !== "POST" || !ALLOWED_PATH.test(path)) { json(res, 403, { error: { message: "Operación no permitida" } }); return true }

        const body = await readBody(req)
        const upstream = await fetch(`${GEMINI_ORIGIN}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
          body,
          signal: AbortSignal.timeout(60_000),
        })
        res.writeHead(upstream.status, {
          "Content-Type": upstream.headers.get("content-type") || "application/json",
          "Cache-Control": "no-store",
        })
        res.end(Buffer.from(await upstream.arrayBuffer()))
        return true
      }

      json(res, 404, { error: "No encontrado" })
      return true
    } catch (err) {
      console.error("[demo] error en API:", err?.message)
      if (!res.headersSent) json(res, err?.status || 502, { error: { message: "Error del servidor" } })
      else res.end()
      return true
    }
  }
}
