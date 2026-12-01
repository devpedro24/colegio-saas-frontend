import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {Icon, Panel} from './DashboardLayout'

export type UpcomingEvent = {url_token: string; titulo: string; fecha: string; hora_inicio: string | null; categoria: string}
export const calendarPath = '/comunicacion/eventos'

export function UpcomingEvents({events}: {events: UpcomingEvent[]}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  return <Panel id='school-dashboard-events' title={t('schoolDashboard.events')} icon='calendar-event' tone='blue'
    footer={<Link to={calendarPath}>{t('schoolDashboard.openCalendar')} <Icon name='arrow-right' /></Link>}>
    {events.length === 0 ? <p className='school-dashboard__empty'>{t('schoolDashboard.eventsEmpty')}</p>
      : <ul className='school-dashboard__list'>
        {events.map((event, index) => {
          const day = new Date(event.fecha + 'T00:00:00Z')
          const time = event.hora_inicio && new Date(event.fecha + 'T' + event.hora_inicio.slice(0, 5) + ':00Z')
          return <li key={event.url_token}>
            <time className='school-dashboard__date' dateTime={event.fecha} data-tone={['violet', 'blue', 'green'][index]}
              aria-label={intl.formatDate(day, {dateStyle: 'long', timeZone: 'UTC'})}>
              <strong>{intl.formatDate(day, {day: '2-digit', timeZone: 'UTC'})}</strong>
              <span>{intl.formatDate(day, {month: 'short', timeZone: 'UTC'}).replace('.', '')}</span>
            </time>
            <div><h3><Link to={calendarPath + '?evento=' + encodeURIComponent(event.url_token)}>{event.titulo}</Link></h3>
              <p>{time ? intl.formatTime(time, {hour: 'numeric', minute: '2-digit', timeZone: 'UTC'}) : t('schoolDashboard.allDay')}
                {' · '}{t('events.category.' + event.categoria)}</p></div>
          </li>
        })}
      </ul>}
  </Panel>
}
