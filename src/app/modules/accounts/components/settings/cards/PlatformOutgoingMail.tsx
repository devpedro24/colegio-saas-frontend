import {useState} from 'react'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {api} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'

type Connection = {host: string; port: number; email: string; sender_name: string; username: string}
type Settings = {conexion: Connection | null; servidores: string[]}
const key = ['platform-outgoing-mail']
const endpoint = '/platform/outgoing-mail'

export function PlatformOutgoingMail() {
  const client = useQueryClient()
  const toast = useToast()
  const query = useQuery({queryKey: key, queryFn: () => api.get<Settings>(endpoint)})
  const [draft, setDraft] = useState<Partial<Connection>>({})
  const [password, setPassword] = useState('')
  const saved = query.data?.conexion
  const current = {host: query.data?.servidores[0] ?? '', port: 465, email: '', sender_name: 'GirCampus', username: '', ...saved, ...draft}
  const username = draft.username ?? (saved?.username === saved?.email ? current.email : saved?.username) ?? current.email
  const needsPassword = !saved || saved.host !== current.host || saved.port !== current.port || saved.email !== current.email || saved.username !== username
  const save = useMutation({
    mutationFn: () => api.put<Settings>(endpoint, {...current, username, ...(password ? {app_password: password} : {})}),
    onSuccess: data => {
      client.setQueryData(key, data)
      void client.invalidateQueries({queryKey: ['platform-demo-setting']})
      setDraft({})
      setPassword('')
      toast.success('Conexión verificada y guardada.', 'updated')
    },
    onError: error => { setPassword(''); toast.error(error.message) },
  })

  return <section className='card mb-5'>
    <div className='card-header'><h3 className='card-title'>Correo saliente de la plataforma</h3></div>
    <form onSubmit={event => {event.preventDefault(); save.mutate()}}>
      <fieldset className='card-body border-0' disabled={!query.data || save.isPending}>
        {query.isError && <p role='alert' className='text-danger'>{query.error.message}</p>}
        <p>Estas credenciales se usan para enviar las solicitudes de demo y las notificaciones de la plataforma.</p>
        <div className='row g-4'>
          <label className='col-md-6 form-label'>Servidor SMTP
            <select className='form-select mt-2' value={current.host} onChange={e => setDraft({...draft, host: e.target.value})}>
              {query.data?.servidores.map(host => <option key={host}>{host}</option>)}
            </select>
          </label>
          <label className='col-md-6 form-label'>Conexión
            <select className='form-select mt-2' value={current.port} onChange={e => setDraft({...draft, port: Number(e.target.value)})}>
              <option value={465}>TLS · Puerto 465</option><option value={587}>STARTTLS · Puerto 587</option>
            </select>
          </label>
          <label className='col-md-6 form-label'>Correo del remitente
            <input className='form-control mt-2' type='email' required maxLength={254} value={current.email}
              onChange={e => setDraft({...draft, email: e.target.value})} />
          </label>
          <label className='col-md-6 form-label'>Nombre del remitente
            <input className='form-control mt-2' required maxLength={120} value={current.sender_name}
              onChange={e => setDraft({...draft, sender_name: e.target.value})} />
          </label>
          <label className='col-md-6 form-label'>Usuario SMTP
            <input className='form-control mt-2' required maxLength={254} value={username}
              onChange={e => setDraft({...draft, username: e.target.value})} />
          </label>
          <label className='col-md-6 form-label'>Clave SMTP o contraseña de aplicación
            <input className='form-control mt-2' type='password' autoComplete='new-password' required={needsPassword} maxLength={1024}
              value={password} onChange={e => setPassword(e.target.value)} placeholder={needsPassword ? '' : 'Deja en blanco para conservarla'} />
          </label>
        </div>
        {current.host === 'smtp.gmail.com' && <p className='form-text'>Para Gmail, utiliza la contraseña de aplicación de la cuenta remitente.</p>}
      </fieldset>
      <div className='card-footer text-end'><button className='btn btn-primary' disabled={!query.data || save.isPending}>
        {save.isPending ? 'Verificando conexión…' : 'Probar y guardar'}
      </button></div>
    </form>
  </section>
}
