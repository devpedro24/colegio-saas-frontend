import {useState} from 'react'
import {Link} from 'react-router-dom'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {api} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'

type Setting = {correo: string | null; envio_habilitado: boolean}
const key = ['platform-demo-setting']
const endpoint = '/platform/demo-setting'

export function DemoContact() {
  const toast = useToast()
  const client = useQueryClient()
  const [draft, setDraft] = useState<string | null>(null)
  const query = useQuery({queryKey: key, queryFn: () => api.get<Setting>(endpoint)})
  const save = useMutation({
    mutationFn: (correo: string) => api.put<Setting>(endpoint, {correo: correo.trim() || null}),
    onSuccess: data => {
      client.setQueryData(key, data)
      setDraft(null)
      toast.success('Se guardó el correo para solicitudes de demo.', 'updated')
    },
    onError: error => toast.error(error.message),
  })

  return <section className='card mb-5'>
    <div className='card-header'><h3 className='card-title'>Solicitudes de demo</h3></div>
    <form onSubmit={event => { event.preventDefault(); if (draft !== null) save.mutate(draft) }}>
      <div className='card-body'>
        <label className='form-label' htmlFor='demo-contact'>Correo que recibe las solicitudes</label>
        <input id='demo-contact' type='email' maxLength={254} className='form-control' placeholder='admisiones@ejemplo.com'
          value={draft ?? query.data?.correo ?? ''} disabled={!query.data || save.isPending}
          onChange={event => setDraft(event.target.value)} />
        <p className='form-text'>Las solicitudes se guardan en la plataforma. Deja el correo vacío para pausar los avisos por correo.</p>
        <Link to='/configuracion/solicitudes-demo'>Ver solicitudes de demo</Link>
        {query.data && !query.data.envio_habilitado && <p className='text-warning-emphasis'>El envío requiere configurar el correo saliente de la plataforma.</p>}
        {query.isError && <p role='alert' className='text-danger'>{query.error.message}</p>}
      </div>
      <div className='card-footer text-end'><button className='btn btn-primary' disabled={draft === null || save.isPending}>Guardar correo</button></div>
    </form>
  </section>
}
