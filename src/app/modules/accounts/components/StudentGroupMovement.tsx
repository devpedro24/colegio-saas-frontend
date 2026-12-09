import {useQuery} from '@tanstack/react-query'
import {useEffect, useRef} from 'react'
import {FormattedMessage, useIntl} from 'react-intl'
import {useLocation} from 'react-router-dom'
import {api} from '@/lib/api/client'

type Movement = {origen: string; destino: string; fecha_efectiva: string}

export function StudentGroupMovement({token, student, tenant}: {token: string; student: string; tenant?: string | null}) {
  const intl = useIntl()
  const location = useLocation()
  const panel = useRef<HTMLElement>(null)
  const valid = /^[A-Za-z0-9_-]{24}$/.test(token)
  const details = useQuery({
    queryKey: ['matriculas', 'mi-movimiento', tenant, student, token],
    enabled: valid,
    refetchOnMount: 'always',
    queryFn: () => api.get<{data: Movement}>('/notification-updates/movimientos/' + token).then(response => response.data),
  })
  useEffect(() => {
    if (details.isSuccess) panel.current?.focus()
  }, [details.isSuccess, location.key])

  return <section ref={panel} tabIndex={-1} aria-labelledby='student-movement-title' className='card mb-5'>
    <div className='card-header'><h3 className='card-title' id='student-movement-title'><FormattedMessage id='account.movement.title' /></h3></div>
    <div className='card-body' aria-live='polite'>
      {!valid || details.isError ? <p role='alert'><FormattedMessage id='account.movement.unavailable' /></p>
        : details.data ? <dl className='row gy-3 mb-0'>
          <div className='col-12 col-sm-4'><dt><FormattedMessage id='account.movement.from' /></dt><dd>{details.data.origen}</dd></div>
          <div className='col-12 col-sm-4'><dt><FormattedMessage id='account.movement.to' /></dt><dd>{details.data.destino}</dd></div>
          <div className='col-12 col-sm-4'><dt><FormattedMessage id='account.movement.effective' /></dt>
            <dd><time dateTime={details.data.fecha_efectiva}>{intl.formatDate(details.data.fecha_efectiva + 'T12:00:00Z',
              {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'})}</time></dd></div>
        </dl> : <FormattedMessage id='account.movement.loading' />}
    </div>
  </section>
}
