import {useMutation, useQueryClient} from '@tanstack/react-query'
import {useIntl} from 'react-intl'
import {api, ApiError} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'
import {useEnrollmentScope} from './enrollmentSettings.api'

export type EnrollmentCertificateData = {
  puede_emitir: boolean
  firmante: string
  emitidas: Array<{token: string; numero: string; grado: string; grupo: string; fecha_expedicion: string; firmante: string}>
}

export function EnrollmentCertificates({token, version, data, kind}: {
  token: string; version: number | null; data: EnrollmentCertificateData; kind: 'study' | 'final'
}) {
  const en = useIntl().locale.startsWith('en')
  const cache = useQueryClient()
  const scope = useEnrollmentScope()
  const toast = useToast()
  const final = kind === 'final'
  const title = final ? (en ? 'Final grade certificates' : 'Certificados finales de notas') : (en ? 'Enrollment certificates' : 'Constancias de estudio')
  const action = final ? (en ? 'Issue final grade certificate' : 'Emitir certificado final de notas') : (en ? 'Issue enrollment certificate' : 'Emitir constancia de estudio')
  const path = `/matriculas/${token}/${final ? 'certificados-finales' : 'constancias-estudio'}`
  const refresh = () => cache.invalidateQueries({queryKey: ['matriculas', scope, 'ficha', token]})
  const issue = useMutation({
    mutationFn: () => api.post(path, {version}),
    onSuccess: async () => {
      await refresh()
      toast.success(en ? 'Certificate ready to download.' : (final ? 'Certificado final de notas listo para descargar.' : 'Constancia de estudio lista para descargar.'))
    },
    onError: error => {if (error instanceof ApiError && error.status === 409) void refresh()},
  })
  if (!data.puede_emitir && !data.emitidas.length) return null
  return <section className='border-top pt-5 mt-5' aria-labelledby={`${kind}-certificates`}>
    <div className='d-flex flex-wrap align-items-center justify-content-between gap-3'>
      <h4 id={`${kind}-certificates`} className='mb-0'>{title}</h4>
      {data.puede_emitir && <div className='d-flex flex-wrap align-items-center gap-3'>
        <span className='text-muted'>{en ? 'Signed by' : 'Firmante'} · {data.firmante}</span>
        <button type='button' className='btn btn-light-primary btn-sm' disabled={issue.isPending} onClick={() => issue.mutate()}>
          {issue.isPending ? (en ? 'Issuing…' : 'Emitiendo…') : action}</button>
      </div>}
    </div>
    {issue.error && <p role='alert' className='text-danger mt-3'>{issue.error.message}</p>}
    {data.emitidas.map(doc => <div key={doc.token} className='d-flex flex-wrap align-items-center justify-content-between gap-3 mt-4'>
      <div><strong>{doc.numero}</strong> · {doc.grado} / {doc.grupo}
        <div className='text-muted'>{doc.fecha_expedicion} · {doc.firmante}</div></div>
      <a href={`/api${path}/${doc.token}/pdf`} download className='btn btn-sm btn-light-primary' aria-label={`${en ? 'Download' : 'Descargar'} ${doc.numero} (PDF)`}>
        {en ? 'Download PDF' : 'Descargar PDF'}</a>
    </div>)}
  </section>
}
