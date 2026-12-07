import { BrowserRouter, Route, Routes } from "react-router-dom"
import { AppShell } from "@/components/AppShell"
import { AuthGate } from "@/components/AuthGate"
import { A11yProvider } from "@/lib/a11y-settings"
import { AnnouncerProvider } from "@/lib/announcer"
import { AppStateProvider } from "@/lib/app-state"
import { ReaderProvider } from "@/lib/reader"
import Courses from "@/pages/Courses"
import Home from "@/pages/Home"
import LessonPage from "@/pages/Lesson"
import Messages from "@/pages/Messages"
import ProgressPage from "@/pages/Progress"
import Settings from "@/pages/Settings"

export default function App() {
  return (
    <A11yProvider>
      <AnnouncerProvider>
        <AuthGate>
        <ReaderProvider>
          <AppStateProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<Home />} />
                  <Route path="cursos" element={<Courses />} />
                  <Route path="cursos/:courseId/clase/:lessonId" element={<LessonPage />} />
                  <Route path="progreso" element={<ProgressPage />} />
                  <Route path="mensajes" element={<Messages />} />
                  <Route path="ajustes" element={<Settings />} />
                  <Route path="*" element={<Home />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </AppStateProvider>
        </ReaderProvider>
        </AuthGate>
      </AnnouncerProvider>
    </A11yProvider>
  )
}
