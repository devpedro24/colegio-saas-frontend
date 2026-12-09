import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {getEnrollmentStates} from '../admisiones/ingreso.types'
import {Icon, Panel} from './DashboardLayout'

export type Summary = {
  total: number
  confirmadas: number
  pendientes_grupo: number
  por_revisar: number
  otros: Record<string, number>
}

const applicationsPath = '/admisiones/solicitudes'
const filteredPath = (state: string) => applicationsPath + '?' + new URLSearchParams({estado: state})

export function EnrollmentStatus({summary}: {summary: Summary}) {
  const intl = useIntl()
  const t = (key: string) => intl.formatMessage({id: 'schoolDashboard.' + key})
  return <Panel id='school-dashboard-enrollment' title={t('enrollment')} icon='person-check' tone='violet'
    footer={<Link to={applicationsPath}>{t('openEnrollment')} <Icon name='arrow-right' /></Link>}>
    {summary.total === 0 ? <p className='school-dashboard__empty'>{t('enrollmentEmpty')}</p>
      : <EnrollmentCounts summary={summary} />}
  </Panel>
}

function EnrollmentCounts({summary}: {summary: Summary}) {
  const intl = useIntl()
  const t = (key: string) => intl.formatMessage({id: 'schoolDashboard.' + key})
  const states = getEnrollmentStates(intl)
  const otherStates = Object.entries(summary.otros)
  const otherCount = otherStates.reduce((sum, [, count]) => sum + count, 0)
  const rows = [
    {label: 'confirmed', count: summary.confirmadas, tone: 'violet', state: 'matriculada'},
    {label: 'awaitingGroup', count: summary.pendientes_grupo, tone: 'blue', state: 'aprobada'},
    {label: 'inReview', count: summary.por_revisar, tone: 'amber', state: 'por_revisar'},
  ]
  const segments = [...rows, {count: otherCount, tone: 'neutral'}]

  return <>
    <div className='school-dashboard__enrollment-total'>
      <div><strong>{intl.formatNumber(summary.total)}</strong> <span>{intl.formatMessage(
        {id: 'schoolDashboard.applicationScope'}, {count: summary.total})}</span></div>
      <span className='school-dashboard__completion'>{intl.formatMessage({id: 'schoolDashboard.completion'}, {
        percent: intl.formatNumber(summary.confirmadas / summary.total, {style: 'percent', maximumFractionDigits: 1}),
      })}</span>
    </div>
    <div className='school-dashboard__segments' aria-hidden='true'>
      {segments.filter(segment => segment.count > 0).map(segment =>
        <span key={segment.tone} data-tone={segment.tone} style={{flexGrow: segment.count}} />)}
    </div>
    <ul className='school-dashboard__legend'>
      {rows.map(row => <li key={row.state}>
        <span className='school-dashboard__dot' data-tone={row.tone} />
        {row.count > 0 ? <Link to={filteredPath(row.state)}>{t(row.label)}</Link> : <span>{t(row.label)}</span>}
        <strong>{intl.formatNumber(row.count)}</strong>
      </li>)}
      {otherCount > 0 && <li className='school-dashboard__other-total'>
        <span className='school-dashboard__dot' data-tone='neutral' />
        <details><summary>{t('otherStatuses')}</summary>
          <ul className='school-dashboard__other-states'>{otherStates.map(([state, count]) => <li key={state}>
            <Link to={filteredPath(state)}>{states[state] ?? state}</Link><strong>{intl.formatNumber(count)}</strong>
          </li>)}</ul>
        </details>
        <strong>{intl.formatNumber(otherCount)}</strong>
      </li>}
    </ul>
  </>
}
