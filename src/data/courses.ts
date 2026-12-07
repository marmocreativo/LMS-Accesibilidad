export interface LessonFigure {
  alt: string
  /** Descripción larga que la IA (o el texto base) ofrece para baja visión */
  description: string
  slope: number
  intercept: number
}

export interface Lesson {
  id: string
  number: string
  title: string
  minutes: number
  status: "completada" | "en-curso" | "pendiente"
  paragraphs: string[]
  formula?: string
  figure?: LessonFigure
  /** Resumen de respaldo cuando no hay conexión con la IA */
  fallbackSummary?: { points: string[]; oneLiner: string }
}

export interface Module {
  id: string
  number: number
  title: string
  lessons: Lesson[]
}

export interface Course {
  id: string
  title: string
  teacher: string
  totalLessons: number
  completedLessons: number
  modules: Module[]
}

const leccion32: Lesson = {
  id: "3-2",
  number: "3.2",
  title: "Pendiente y ordenada al origen",
  minutes: 12,
  status: "en-curso",
  formula: "y = mx + b",
  paragraphs: [
    "Toda recta en el plano se puede escribir como y = mx + b. A esta forma se le llama ecuación pendiente-ordenada al origen.",
    "La pendiente m indica cuánto sube o baja la recta por cada unidad que avanzas a la derecha. Si m es positiva, la recta sube; si es negativa, baja.",
    "Cuando m vale cero, la recta es horizontal: avanzar a la derecha no cambia el valor de y.",
    "La ordenada al origen b es el punto donde la recta cruza el eje y. Es el valor de y cuando x vale cero.",
    "Por ejemplo, en y = 2x + 1 la pendiente es 2 y la recta cruza el eje y en 1. Por cada paso a la derecha, la recta sube dos.",
  ],
  figure: {
    alt: "Gráfica de la recta y = 2x + 1 en un plano cartesiano.",
    description:
      "Una recta que sube de izquierda a derecha. Cruza el eje y en el punto (0, 1) y el eje x en el punto (−0.5, 0). Por cada unidad que avanza a la derecha, sube dos unidades. Se marca un triángulo que muestra el avance de 1 y la subida de 2.",
    slope: 2,
    intercept: 1,
  },
  fallbackSummary: {
    points: [
      "Una recta se escribe como y = mx + b.",
      "m es la pendiente: cuánto sube o baja por cada paso a la derecha.",
      "b es la ordenada al origen: donde la recta cruza el eje y.",
    ],
    oneLiner: "La pendiente dice qué tan inclinada está la recta; b dice dónde empieza.",
  },
}

export const courses: Course[] = [
  {
    id: "matematicas-2",
    title: "Matemáticas II",
    teacher: "Mtra. Laura Fuentes",
    totalLessons: 8,
    completedLessons: 5,
    modules: [
      {
        id: "m3",
        number: 3,
        title: "Funciones lineales",
        lessons: [
          {
            id: "3-1",
            number: "3.1",
            title: "¿Qué es una función?",
            minutes: 10,
            status: "completada",
            paragraphs: [
              "Una función es una regla que asigna a cada valor de entrada exactamente un valor de salida.",
              "Por ejemplo, la regla «el doble más uno» asigna al 3 el valor 7.",
              "Las funciones se escriben como f(x), donde x es la entrada.",
            ],
          },
          leccion32,
          {
            id: "3-3",
            number: "3.3",
            title: "Gráficas de rectas",
            minutes: 15,
            status: "pendiente",
            paragraphs: [
              "Para graficar una recta basta con conocer dos de sus puntos.",
              "Con la forma y = mx + b, el primer punto es (0, b) y el segundo se obtiene avanzando 1 y subiendo m.",
            ],
          },
          {
            id: "3-4",
            number: "3.4",
            title: "Problemas aplicados",
            minutes: 18,
            status: "pendiente",
            paragraphs: [
              "Muchas situaciones cotidianas cambian a ritmo constante y se modelan con rectas.",
              "Un taxi que cobra un banderazo más una tarifa por kilómetro es un ejemplo de función lineal.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "biologia-1",
    title: "Biología I",
    teacher: "Dr. Andrés Rivas",
    totalLessons: 10,
    completedLessons: 9,
    modules: [],
  },
  {
    id: "historia-mexico",
    title: "Historia de México",
    teacher: "Mtro. Julio Paredes",
    totalLessons: 12,
    completedLessons: 3,
    modules: [],
  },
  {
    id: "ingles-2",
    title: "Inglés II",
    teacher: "Teacher Ana Bell",
    totalLessons: 6,
    completedLessons: 6,
    modules: [],
  },
]

export function findLesson(courseId: string, lessonId: string) {
  const course = courses.find((c) => c.id === courseId)
  if (!course) return null
  for (const mod of course.modules) {
    const lesson = mod.lessons.find((l) => l.id === lessonId)
    if (lesson) return { course, module: mod, lesson }
  }
  return null
}

export const CURRENT = { courseId: "matematicas-2", lessonId: "3-2" }

/** Divide un párrafo en frases para resaltarlas al leer en voz alta. */
export function splitSentences(text: string): string[] {
  return text.match(/[^.!?¿¡]+(?:[.!?]+|$)|[¿¡][^?!]+[?!]/g)?.map((s) => s.trim()).filter(Boolean) ?? [text]
}

export const messages = [
  { id: 1, from: "Mtra. Laura Fuentes", subject: "Tarea del módulo 3", preview: "Recuerden entregar los ejercicios de pendiente antes del viernes.", time: "Hoy, 8:10", unread: true },
  { id: 2, from: "Coordinación académica", subject: "Semana de evaluaciones", preview: "Las evaluaciones parciales serán del 14 al 18 de diciembre.", time: "Ayer", unread: true },
  { id: 3, from: "Dr. Andrés Rivas", subject: "Práctica de laboratorio", preview: "Gracias por su participación. Ya están las calificaciones.", time: "Lun", unread: false },
]

/** Segmentos de lectura de una clase: título, párrafos por frase y descripción de la figura. */
export function lessonSegments(lesson: Lesson) {
  const segs: { id: string; text: string; paragraph: number }[] = [{ id: "title", text: `Clase ${lesson.number}. ${lesson.title}.`, paragraph: 0 }]
  lesson.paragraphs.forEach((p, i) => splitSentences(p).forEach((s, j) => segs.push({ id: `p${i}-s${j}`, text: s, paragraph: i })))
  if (lesson.figure) segs.push({ id: "figure", text: `Descripción de la gráfica: ${lesson.figure.description}`, paragraph: lesson.paragraphs.length - 1 })
  return segs
}
