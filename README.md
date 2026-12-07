# LMS-Accesibilidad · Aula

Prototipo de UI de un LMS (pensado primero para móvil, adaptable a tablet y escritorio) con **asistente de IA (Gemini)**, construido con React + Vite + TypeScript + Tailwind v4 + shadcn/ui (primitivas Base UI).

## Arranque local

```bash
npm install
cp .env.example .env.local   # pon DEMO_PASSWORD y GEMINI_API_KEY
npm run dev                  # http://localhost:5173 (Vite monta la misma API /api/*)
```

Para probar el servidor de producción en local: `npm run build` y luego `node --env-file=.env.local server/server.mjs`.

## Arquitectura del demo

```
Navegador ──► server/server.mjs (Node, sin dependencias)
               ├─ /            → app React compilada (dist/)
               ├─ /api/login   → pseudo login: compara con DEMO_PASSWORD y da una cookie HttpOnly (12 h)
               ├─ /api/session → ¿hay sesión? + modelo configurado
               ├─ /api/logout
               ├─ /api/genai/* → proxy a Gemini: exige sesión, agrega GEMINI_API_KEY,
               │                 solo permite :generateContent
               └─ /api/health  → healthcheck
```

- **La clave de Gemini nunca llega al navegador**: vive solo en el entorno del servidor.
- Sin la clave de acceso no se muestra la app y el proxy de IA responde 401.
- Límite de 10 intentos de acceso fallidos por IP cada 10 minutos.
- Es un *pseudo* login, pensado para un demo: hay una sola clave compartida y no hay cuentas de usuario.

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `DEMO_PASSWORD` | Sí | Clave de acceso del demo. Sin ella nadie puede entrar. |
| `GEMINI_API_KEY` | Recomendada | Clave de Google AI Studio. Sin ella el asistente usa el modo demostración. |
| `GEMINI_MODEL` | No | Por defecto `gemini-3.8-flash`. |
| `GEMINI_THINKING` | No | `LOW` por defecto. Con `MEDIUM` o `HIGH` razona más, pero tarda más. Si el modelo no admite el nivel, se reintenta sin él. |
| `SESSION_SECRET` | No | Firma las sesiones. Si falta, cada reinicio o redeploy cierra las sesiones abiertas. |
| `PORT` | No | Puerto interno, `3000` por defecto. |

## Despliegue en Dokploy

1. Sube el proyecto a un repositorio Git. `.env.local` está en `.gitignore`, así que no se sube; la imagen tampoco lo incluye (`.dockerignore`).
2. En Dokploy: **Create Application** → origen: tu repositorio → **Build Type: Dockerfile** (ruta `Dockerfile`, contexto `.`).
3. En **Environment** agrega:
   ```
   DEMO_PASSWORD=<la clave del demo>
   GEMINI_API_KEY=<tu clave de Google AI Studio>
   SESSION_SECRET=<cadena aleatoria larga>
   ```
4. En **Domains** agrega tu dominio con **Container Port 3000** y activa HTTPS (Let's Encrypt). Con HTTPS la cookie sale con `Secure`.
5. **Deploy**. El contenedor tiene healthcheck en `/api/health`.

Para generar `SESSION_SECRET`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

La imagen es de dos etapas (`node:24-alpine`). La final solo contiene `dist/` y `server/`, corre como usuario `node` y no tiene `node_modules`.

Sin clave de Gemini, el asistente funciona en **modo demostración** (entiende peticiones básicas: agrandar texto, contraste, leer, resumir, ejemplos, emergencias).

## Qué incluye (según el documento de requerimientos)

| # | Función del agente | Dónde |
|---|---|---|
| 01 | Ajustar la interfaz (texto, contraste, daltonismo, animaciones, espaciado, fuente, pantalla simplificada) | Pidiéndolo al asistente ("No alcanzo a leer bien el texto") o en **Accesibilidad**. Se guarda en el perfil (localStorage) y se puede **Deshacer**. |
| 02 | Leer en voz alta con resaltado de frase, describir la gráfica, velocidad y voz ajustables, control por voz ("pausa", "sigue", "repite", "siguiente", "anterior", "más lento") | Botón **Escuchar** en la clase o "Léeme esta clase" al asistente |
| 03 | Resúmenes: puntos clave, en una frase, más corto, más simple, con ejemplo, quiz | Botón **Resumir** en la clase |
| 04 | Dudas con el contexto de la clase abierta, ejemplos, ejercicios, dictado por voz | Pestaña **Conversar** del asistente |
| 05 | Herramientas extra: 911, contacto de confianza, ubicación, Línea de la Vida, soporte. **Siempre piden confirmación** | Pestaña **Ayuda** del asistente o "Necesito ayuda, llama a emergencias" |

Tiempos medidos con `gemini-3.8-flash` y razonamiento LOW: 2–4 s para dudas y ajustes, ~3 s para resúmenes, ~5 s para quiz y emergencias.

El agente usa *function calling* de Gemini (`src/lib/agent.ts`): `ajustar_interfaz`, `deshacer_ajustes`, `leer_en_voz_alta`, `controlar_lectura`, `resumir_clase`, `navegar`, `herramienta_emergencia`. Los resúmenes y quizzes usan salida JSON estructurada.

## Accesibilidad (objetivo: WCAG 2.2 AA, AAA donde es viable)

**¿Por qué shadcn?** La versión actual de shadcn/ui usa primitivas de **Base UI**, que implementan los patrones WAI-ARIA (diálogos con foco atrapado, radios, switches, tabs y sliders operables por teclado). Se ajustaron los componentes generados para cumplir lo que no traen de serie: objetivos de 44 px, textos en español, contraste AAA y nombres accesibles explícitos.

| Criterio | Cómo se cumple |
|---|---|
| 1.1.1 Contenido no textual | Gráfica SVG con `<title>`/`<desc>` + descripción extendida; iconos decorativos con `aria-hidden` |
| 1.3.1 Información y relaciones | Landmarks (`header`, `main`, `nav`), encabezados en orden, `fieldset`/`legend`, tabla equivalente a la gráfica de progreso |
| 1.4.1 Uso del color | Estados siempre con icono + texto; paletas para protanopia, deuteranopia y tritanopia |
| 1.4.3 / 1.4.6 Contraste | **≥7:1 (AAA)** en todo el texto de los 4 temas y paletas de daltonismo (verificado) |
| 1.4.4 / 1.4.10 Cambio de tamaño y reflow | Escala de 90 % a 200 % en `rem`; sin scroll horizontal a 320 px con 200 % + espaciado máximo; la barra inferior deja de ser fija con texto grande. El diseño (móvil · tablet con riel · escritorio con barra lateral) se elige con el ancho ÷ escala de texto, así que agrandar el texto lleva al diseño más angosto en vez de desbordar |
| 1.4.11 Contraste no textual | Bordes de controles ≥3:1, foco ≥3:1 |
| 1.4.12 Espaciado del texto | Modo "Máximo" con los valores exactos de la norma |
| 2.1.1 Teclado | Todo es operable con teclado; Escape cierra paneles |
| 2.3.3 Animaciones | Respeta `prefers-reduced-motion` + ajuste manual |
| 2.4.1 Saltar bloques | Enlaces "Saltar al contenido" y "Abrir asistente de IA" |
| 2.4.2 / 2.4.3 Título y orden del foco | Título por página; al navegar el foco va al `h1` y se anuncia la página |
| 2.4.7 / 2.4.11 / 2.4.13 Foco visible | Contorno de 3 px (5 px en modo "foco reforzado") con separación; `scroll-padding` para que la barra no lo tape |
| 2.5.5 / 2.5.8 Tamaño del objetivo | Mínimo 44 × 44 px en todos los controles |
| 3.1.1 Idioma | `lang="es-MX"` |
| 3.3.4 Prevención de errores | Confirmación antes de llamar, enviar avisos o compartir ubicación |
| 4.1.2 Nombre, rol, valor | Base UI + `aria-labelledby` explícito en radios y switches |
| 4.1.3 Mensajes de estado | Regiones vivas para cambios de ajustes, respuestas del asistente y resultados |

También respeta `prefers-color-scheme`, `prefers-contrast: more` y `forced-colors` (alto contraste de Windows).

**Auditoría automática:** axe-core (reglas WCAG 2.0/2.1/2.2 A, AA, AAA y buenas prácticas) sin violaciones en las 6 pantallas × 4 temas × paletas de daltonismo, panel de IA, quiz y diálogo de emergencia. Las pruebas automáticas cubren solo una parte de WCAG: falta probar con lectores de pantalla reales (TalkBack, VoiceOver, NVDA) y con usuarios.

## Estructura

```
server/app.mjs           API del demo: login, sesión y proxy a Gemini
server/server.mjs        Servidor de producción (estáticos + API)
Dockerfile               Imagen para Dokploy
src/
  components/AuthGate.tsx Pantalla de acceso del demo
  lib/a11y-settings.tsx   Perfil de accesibilidad (temas, escala, deshacer, persistencia)
  lib/agent.ts            Agente Gemini + herramientas + modo demostración
  lib/reader.tsx          Lectura en voz alta con resaltado y control por voz
  lib/announcer.tsx       Regiones vivas para lectores de pantalla
  components/AiPanel.tsx  Panel del asistente (Conversar · Accesibilidad · Ayuda)
  components/Emergency.tsx Herramientas extra con confirmación
  pages/                  Inicio, Cursos, Clase, Progreso, Mensajes, Ajustes
  index.css               Tokens de color, temas, espaciado y movimiento
```
