import {useState, type FormEvent} from 'react'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useIntl} from 'react-intl'
import {api, ApiError} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'
import {useEnrollmentScope} from './enrollmentSettings.api'

type Source = {token: string; nombre: string; valor: string; huella: string}
type Target = {token: string; materia: string; periodo: string; origenes: Source[]}
type Decision = {traslado: string; origen: string; destino: string; periodo: string; valor: string; motivo: string; responsable: string; fecha: string}

export function InternalEquivalences({token}: {token: string}) {
  const en = useIntl().locale.startsWith('en')
  const gradeLabel = (value: string) => en ? value : value.replace('.', ',')
  const [open, setOpen] = useState(false)
  const [targetToken, setTarget] = useState('')
  const [sourceToken, setSource] = useState('')
  const [reason, setReason] = useState('')
  const scope = useEnrollmentScope()
  const cache = useQueryClient()
  const toast = useToast()
  const path = '/matriculas/' + token + '/equivalencias-internas'
  const query = useQuery({queryKey: ['matriculas', scope, 'equivalencias-internas', token], enabled: open,
    queryFn: () => api.get<{destinos: Target[]; historial: Decision[]}>(path)})
  const target = query.data?.destinos.find(row => row.token === targetToken)
  const source = target?.origenes.find(row => row.huella === sourceToken)
  const save = useMutation({mutationFn: ({slot, from, reason}: {slot: string; from: Source; reason: string}) =>
    api.post(path + '/' + slot, {origen_token: from.token, huella: from.huella, motivo: reason}),
    onSuccess: async () => {
      setTarget(''); setSource(''); setReason('')
      toast.success(en ? 'Internal equivalence recognized.' : 'Equivalencia interna reconocida.', 'updated')
      await Promise.all([['matriculas', scope], ['evaluacion'], ['boletines'], ['anos-lectivos']].map(queryKey => cache.invalidateQueries({queryKey})))
    },
    onError: e => {if (e instanceof ApiError && [404, 409].includes(e.status)) void query.refetch()},
  })
  function submit(e: FormEvent) {
    e.preventDefault()
    if (target && source && reason.trim() && !save.isPending) save.mutate({slot: target.token, from: source, reason: reason.trim()})
  }
  return <section className='border-top mt-5 pt-4'>
    <button className='btn btn-light-primary' type='button' aria-expanded={open} onClick={() => setOpen(!open)}>
      {en ? 'Internal subject equivalences' : 'Equivalencias internas'}</button>
    {open && <div className='mt-3'>
      {query.isPending && <p role='status'>{en ? 'Loading…' : 'Cargando…'}</p>}
      {query.error && <p role='alert'>{query.error.message}</p>}
      {query.data && <>
        {query.data.destinos.length > 0 ? <form onSubmit={submit}><fieldset disabled={save.isPending}>
          <div className='row g-3'>
            <label className='col-md-6 form-label'>{en ? 'Destination subject and term' : 'Materia y periodo de destino'}
              <select name='destino_interno' className='form-select' required value={target?.token ?? ''}
                onChange={e => {setTarget(e.target.value); setSource(''); setReason(''); save.reset()}}>
                <option value=''>{en ? 'Select' : 'Selecciona'}</option>
                {query.data.destinos.map(d => <option key={d.token} value={d.token}>{d.materia} · {d.periodo}</option>)}</select></label>
            <label className='col-md-6 form-label'>{en ? 'Original subject and final grade' : 'Materia y definitiva de origen'}
              <select name='origen_interno' className='form-select' required disabled={!target} value={source?.huella ?? ''}
                onChange={e => {setSource(e.target.value); setReason(''); save.reset()}}>
                <option value=''>{en ? 'Select' : 'Selecciona'}</option>
                {target?.origenes.map(s => <option key={s.token} value={s.huella}>{s.nombre} · {gradeLabel(s.valor)}</option>)}</select></label>
          </div>
          <label className='form-label d-block mt-3'>{en ? 'Reason for recognition' : 'Motivo del reconocimiento'}
            <textarea name='motivo_interno' className='form-control' value={reason} onChange={e => setReason(e.target.value)} required maxLength={1500}/></label>
          <button type='submit' className='btn btn-sm btn-primary' disabled={!source || !reason.trim()}>
            {en ? 'Recognize final grade' : 'Reconocer definitiva'}</button>
        </fieldset></form> : <p>{en ? 'There are no grades available for recognition.' : 'No hay definitivas disponibles para reconocer.'}</p>}
        {save.error && <p role='alert' className='text-danger'>{save.error.message}</p>}
        {query.data.historial.map(h => <article key={h.traslado} className='border rounded p-3 mt-3'>
          <strong>{h.origen} → {h.destino} · {gradeLabel(h.valor)}</strong><div>{h.periodo} · {h.responsable} · {h.fecha.slice(0, 10)}</div><p className='mb-0'>{h.motivo}</p>
        </article>)}
      </>}
    </div>}
  </section>
}
