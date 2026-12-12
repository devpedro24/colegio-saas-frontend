import './forms'

type Preview = {
  title: string
  subtitle: string
  metric: string
  caption: string
  rows: [string, string][]
  color: string
}

const previews: Preview[] = [
  {title: 'Convocatoria de matrícula', subtitle: 'Admisiones', metric: '24', caption: 'solicitudes recibidas',
    rows: [['Documentos validados', '14'], ['En revisión', '6'], ['Pendientes de grupo', '4']], color: '#c2d7be'},
  {title: 'Horario de Primero A', subtitle: 'Organización académica', metric: 'Lun', caption: 'jornada de la mañana',
    rows: [['Matemáticas', '7:00'], ['Ciencias Naturales', '8:00'], ['Lenguaje', '9:00']], color: '#dbcdea'},
  {title: 'Ciencias Naturales', subtitle: 'Aula de clase', metric: '03', caption: 'recursos de la unidad',
    rows: [['Guía de observación', 'Lectura'], ['Diario de campo', 'Tarea'], ['El ecosistema local', 'Actividad']], color: '#c9dde4'},
  {title: 'Asistencia de Primero B', subtitle: 'Jornada escolar', metric: '28', caption: 'estudiantes del grupo',
    rows: [['Asistieron', '25'], ['Ausencias justificadas', '2'], ['Por justificar', '1']], color: '#edd7b9'},
  {title: 'Resultados del periodo', subtitle: 'Trayectoria académica', metric: 'P1', caption: 'primer periodo',
    rows: [['Matemáticas', '4,2'], ['Lenguaje', '4,0'], ['Química', 'Pendiente']], color: '#d9cae7'},
]

const stage = document.querySelector<HTMLElement>('.stage')!
const preview = document.querySelector<HTMLElement>('#preview')!
const steps = Array.from(document.querySelectorAll('#steps a'))
const chapters = Array.from(document.querySelectorAll<HTMLElement>('[data-chapter]'))
const counter = document.querySelector<HTMLElement>('#counter')!
let current = -1

function show(index: number) {
  if (current === index) return
  current = index
  const data = previews[index]
  stage.style.setProperty('--paper', data.color)
  preview.innerHTML = `<div class="demo"><p class="demo-kicker">${data.subtitle}</p><strong class="demo-title">${data.title}</strong>
    <div class="demo-total"><b>${data.metric}</b><span>${data.caption}</span></div>
    <ul>${data.rows.map(([name, value]) => `<li><span>${name}</span><strong>${value}</strong></li>`).join('')}</ul></div>`
  counter.textContent = `${String(index + 1).padStart(2, '0')} / 05`
  steps.forEach((step, i) => {
    if (i === index) step.setAttribute('aria-current', 'step')
    else step.removeAttribute('aria-current')
  })
}

function syncTour() {
  const guide = window.innerHeight * 0.5
  let index = 0
  chapters.forEach((chapter, i) => { if (chapter.getBoundingClientRect().top <= guide) index = i })
  show(index)
}

let scheduled = false
function schedule() {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(() => { syncTour(); scheduled = false })
}
syncTour()
window.addEventListener('scroll', schedule, {passive: true})
window.addEventListener('resize', schedule)
