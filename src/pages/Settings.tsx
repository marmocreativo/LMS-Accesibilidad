import { LogOut } from "lucide-react"
import { Button } from "@/components/ui/button"
import { A11yControls } from "@/components/A11yControls"
import { logout } from "@/components/AuthGate"
import { usePageTitle } from "@/lib/use-page-title"

export default function Settings() {
  usePageTitle("Ajustes de accesibilidad")
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Ajustes de accesibilidad</h1>
        <p>
          Cambia la pantalla a tu medida. También puedes pedírselo al asistente con tus palabras, por ejemplo:
          <strong> «No alcanzo a leer bien el texto»</strong>.
        </p>
      </div>
      <A11yControls />
      <section aria-labelledby="teclado" className="space-y-2 rounded-2xl border p-4">
        <h2 id="teclado" className="text-xl font-bold">Navegación con teclado y lector de pantalla</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Tab y Mayús + Tab recorren los controles en orden.</li>
          <li>Al inicio de cada página hay enlaces para saltar al contenido o abrir el asistente.</li>
          <li>Escape cierra el asistente y las ventanas de confirmación.</li>
          <li>La app respeta las preferencias del sistema: tema oscuro, más contraste, menos movimiento y colores forzados.</li>
        </ul>
      </section>
      <Button variant="outline" onClick={() => void logout()}>
        <LogOut aria-hidden="true" /> Salir del demo
      </Button>
    </div>
  )
}
