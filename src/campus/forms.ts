const dialogs = document.querySelectorAll<HTMLDialogElement>('.campus-dialog')
for (const dialog of dialogs) {
  const opener = document.querySelector<HTMLButtonElement>(`[data-open="${dialog.id}"]`)!
  opener.addEventListener('click', () => dialog.showModal())
  dialog.querySelector('.dismiss')!.addEventListener('click', () => dialog.close())
}

type FormResponse = {codigo?: string; message?: string; errors?: Record<string, string[]>}

async function submit(form: HTMLFormElement, endpoint: string, complete: (result: FormResponse) => void) {
  const button = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  const status = form.querySelector<HTMLElement>('[role=status]')!
  if (button.disabled) return
  button.disabled = true
  status.textContent = 'Un momento…'
  const fields = Object.fromEntries(new FormData(form))
  if (typeof fields.codigo === 'string') fields.codigo = fields.codigo.trim().toLowerCase()
  try {
    const response = await fetch(endpoint, {
      method: 'POST', credentials: 'omit', redirect: 'error', headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify(fields),
    })
    const data: FormResponse = await response.json().catch(() => ({}))
    if (!response.ok) {
      if (response.status === 422 && data.errors) {
        const [name, messages] = Object.entries(data.errors)[0]
        form.querySelector<HTMLInputElement>(`[name="${CSS.escape(name)}"]`)?.focus()
        status.textContent = messages[0]
      } else if (response.status === 429) {
        status.textContent = 'Has realizado varios intentos. Inténtalo más tarde.'
      } else {
        status.textContent = response.status === 404 && form === school
          ? 'No encontramos ese colegio o sede. Revisa el subdominio.'
          : 'No se pudo completar la solicitud. Inténtalo más tarde.'
      }
      return
    }
    status.textContent = ''
    complete(data)
  } catch {
    status.textContent = 'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.'
  } finally {
    button.disabled = false
  }
}

const school = document.querySelector<HTMLFormElement>('#school-form')!

function schoolLogin(subdomain: string) {
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)?$/.test(subdomain) || subdomain === 'app') throw new Error('Subdominio inválido')
  const url = new URL('/auth', import.meta.env.VITE_CAMPUS_ORIGIN || location.origin)
  url.hostname = subdomain + '.' + import.meta.env.VITE_TENANT_BASE_DOMAIN
  return url
}

const directory = document.querySelector<HTMLInputElement>('#school-name')!
const matches = document.querySelector<HTMLUListElement>('#school-results')!
const feedback = document.querySelector<HTMLElement>('#school-search-status')!
let timer: ReturnType<typeof setTimeout>
let activeSearch: AbortController | undefined

function updateSearch() {
  clearTimeout(timer)
  activeSearch?.abort()
  matches.replaceChildren()
  const nombre = directory.value.trim()
  if (nombre.length < 3) {
    feedback.textContent = 'Escribe al menos tres caracteres.'
    return
  }
  const controller = new AbortController()
  activeSearch = controller
  feedback.textContent = 'Buscando…'
  timer = setTimeout(async () => {
    try {
      const response = await fetch('/api/publico/colegios/buscar', {
        method: 'POST', credentials: 'omit', redirect: 'error', signal: controller.signal,
        headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({nombre}),
      })
      if (response.status === 429) {
        feedback.textContent = 'Has realizado varias búsquedas. Inténtalo de nuevo en un minuto.'
        return
      }
      if (!response.ok) throw new Error('Búsqueda no disponible')
      const {data}: {data: {nombre: string; subdominio: string; municipio?: string | null; departamento?: string | null; referencia_publica?: string | null}[]} = await response.json()
      if (controller.signal.aborted) return
      for (const item of data) {
        const url = schoolLogin(item.subdominio)
        const link = document.createElement('a')
        link.href = url.href
        const label = document.createElement('strong')
        const place = [item.municipio, item.departamento].filter(Boolean).join(', ')
        label.textContent = [item.nombre, place, item.referencia_publica].filter(Boolean).join(' · ')
        const host = document.createElement('small')
        host.textContent = url.host
        link.append(label, host)
        const row = document.createElement('li')
        row.append(link)
        matches.append(row)
      }
      feedback.textContent = data.length
        ? 'Selecciona tu colegio. Si el nombre se repite, revisa la ubicación o el subdominio.'
        : 'Sin coincidencias. También puedes usar el enlace que te dio tu colegio.'
    } catch {
      if (!controller.signal.aborted) feedback.textContent = 'No pudimos buscar. Inténtalo de nuevo.'
    }
  }, 400)
}
directory.addEventListener('input', updateSearch)
directory.closest('dialog')!.addEventListener('close', () => {
  directory.value = ''
  updateSearch()
})

school.addEventListener('submit', event => {
  event.preventDefault()
  void submit(school, '/api/publico/colegio', ({codigo}) => {
    location.assign(schoolLogin(codigo ?? ''))
  })
})

const demo = document.querySelector<HTMLFormElement>('#demo-form')!
demo.addEventListener('submit', event => {
  event.preventDefault()
  void submit(demo, '/api/publico/demo', () => {
    demo.reset()
    demo.querySelector<HTMLElement>('[role=status]')!.textContent = 'Solicitud enviada. Te contactaremos para coordinar la demo.'
  })
})
