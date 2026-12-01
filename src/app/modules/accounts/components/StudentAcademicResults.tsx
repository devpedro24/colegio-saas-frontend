import {useQuery} from '@tanstack/react-query'
import {useEffect, useRef} from 'react'
import {FormattedMessage, useIntl} from 'react-intl'
import {useLocation, useSearchParams} from 'react-router-dom'
import {api} from '@/lib/api/client'

type Result = {
  token: string
  ano: string
  materia: string
  periodo: string
  estado: 'calculado' | 'pendiente'
  origen: string
  nota: string | null
  materia_origen?: string
  fuente_elegida?: 'certificado' | 'colegio'
}

export function StudentAcademicResults({student, tenant}: {student: string; tenant?: string | null}) {
  const intl = useIntl()
  const [params] = useSearchParams()
  const selected = params.get('resultado')
  const location = useLocation()
  const selectedRow = useRef<HTMLLIElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const results = useQuery({
    queryKey: ['evaluacion', 'mis-resultados', tenant, student],
    queryFn: () => api.get<{data: Result[]}>('/ingreso/mis-resultados').then(response => response.data),
    refetchOnMount: 'always',
  })
  const found = results.data?.some(row => row.token === selected)
  useEffect(() => {
    if (location.hash === '#student-results-title') heading.current?.focus()
  }, [location.hash, location.key])
  useEffect(() => {
    if (found && selectedRow.current) {
      selectedRow.current.focus({preventScroll: true})
      selectedRow.current.scrollIntoView({block: 'center'})
    }
  }, [found, selected, location.key])
  return <section className='card mb-5' aria-labelledby='student-results-title'>
    <div className='card-header'><h3 className='card-title' id='student-results-title' ref={heading} tabIndex={-1}><FormattedMessage id='account.results.title' /></h3></div>
    <div className='card-body' aria-live='polite'>
      {selected && results.isSuccess && !found && <p role='status'><FormattedMessage id='account.results.unavailable' /></p>}
      {results.isLoading && <FormattedMessage id='account.results.loading' />}
      {results.isError ? <div role='alert'><FormattedMessage id='account.results.error' />{' '}
        <button type='button' className='btn btn-sm btn-light' onClick={() => results.refetch()}>
          <FormattedMessage id='intake.settings.retry' /></button></div>
      : results.data?.length === 0 ? <FormattedMessage id='account.results.empty' />
      : <ul className='list-unstyled mb-0'>{results.data?.map(row =>
        <li className={`d-flex flex-wrap align-items-center justify-content-between border-bottom py-3 gap-2${selected === row.token ? ' bg-light-primary rounded px-3' : ''}`}
          key={row.token} ref={selected === row.token ? selectedRow : null} tabIndex={selected === row.token ? -1 : undefined}>
          <div><strong className='text-break'>{row.materia}</strong>
            <div className='text-gray-600'>{row.ano} · <FormattedMessage id='account.results.period' values={{period: row.periodo}} /></div>
          </div>
          <div className='d-flex align-items-center flex-wrap gap-3'>
            <span className={`badge text-wrap badge-light-${row.estado === 'pendiente' ? 'warning' : 'success'}`}>
              {row.fuente_elegida ? <FormattedMessage id={`account.results.selected.${row.fuente_elegida}`} />
                : row.materia_origen ? <FormattedMessage id='account.results.internalEquivalence' values={{subject: row.materia_origen}} />
                : <FormattedMessage id={`account.results.${row.origen}`} />}</span>
            {row.nota != null && <strong>{/^\d+(\.\d+)?$/.test(row.nota)
              ? intl.formatNumber(Number(row.nota), {minimumFractionDigits: row.nota.split('.')[1]?.length ?? 0})
              : row.nota}</strong>}
          </div>
        </li>)}</ul>}
    </div>
  </section>
}
