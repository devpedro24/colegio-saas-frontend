import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {Icon, Panel} from './DashboardLayout'
import {calendarPath} from './UpcomingEvents'

export type Notice = {url_token: string; titulo: string; resumen: string}

export function InstitutionalNotices({notices}: {notices: Notice[]}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  return <Panel id='school-dashboard-announcements' title={t('schoolDashboard.announcements')} icon='megaphone' tone='amber'>
    {notices.length === 0 ? <p className='school-dashboard__empty'>{t('schoolDashboard.noticesEmpty')}</p>
      : <ul className='school-dashboard__list'>
        {notices.map((notice, index) => <li key={notice.url_token}>
          <span className='school-dashboard__icon' data-tone={['violet', 'blue', 'amber'][index]}><Icon name='megaphone' /></span>
          <div className='min-w-0 text-break'><h3><Link to={calendarPath + '?evento=' + encodeURIComponent(notice.url_token)}>{notice.titulo}</Link></h3>
            <p>{notice.resumen}</p></div>
        </li>)}
      </ul>}
  </Panel>
}
