import {useSchoolDashboard, type SchoolSummary} from './dashboard.api'
import {useIntl} from 'react-intl'
import {useAuth} from '@/app/modules/auth'
import {roleLabels} from '@/app/modules/accounts/accountPresentation'
import {useAuthz} from '@/app/modules/auth/core/authz'
import {useImpersonation} from '@/app/modules/impersonation/impersonation.store'
import {DashboardLayout, Icon, Panel} from './DashboardLayout'
import {EnrollmentStatus} from './EnrollmentStatus'
import {PendingTasks} from './PendingTasks'
import {InstitutionalNotices} from './InstitutionalNotices'
import {AttendanceTrend} from './AttendanceTrend'
import {attendanceRate} from './attendanceTrend.api'
import {UpcomingEvents, calendarPath} from './UpcomingEvents'
import {RoleWorkspace, schoolModules} from './RoleWorkspace'

const metrics = [
  {label: 'students', caption: 'studentsCaption', key: 'estudiantes', icon: 'mortarboard', tone: 'violet'},
  {label: 'teachers', caption: 'teachersCaption', key: 'docentes', icon: 'person-video3', tone: 'blue'},
  {label: 'groups', caption: 'groupsCaption', key: 'grupos', icon: 'grid-1x2', tone: 'amber'},
] as const

export default function SchoolDashboard() {
  const intl = useIntl()
  const {currentUser} = useAuth()
  const auth = useAuthz()
  const {activeColegio} = useImpersonation()
  const t = (id: string) => intl.formatMessage({id})
  const summary = useSchoolDashboard()
  const isStudent = auth.hasRole('estudiante')
  const leadership = !isStudent && (auth.isSuperadminImpersonating || (auth.isPlatform && !!activeColegio)
    || ['rector', 'administrador', 'admin'].some(auth.hasRole))
  const priority = ['estudiante', 'coord_combinado', 'coord_academico', 'coord_convivencia', 'director_grupo', 'docente', 'secretaria']
  const profile = leadership ? 'rector' : priority.find(auth.hasRole) ?? 'personal_apoyo'
  const role = roleLabels(currentUser, intl)
    || t(leadership ? 'schoolDashboard.management' : 'schoolDashboard.workspace')
  const modules = schoolModules(auth, t)
  const shortcuts = [...modules.filter(item => item.path !== '/account/overview').slice(0, 2),
    {path: calendarPath, icon: 'calendar-event', label: t('schoolDashboard.shortcutCalendar')}]

  return <DashboardLayout context={activeColegio?.name ?? currentUser?.institution?.name ?? t('schoolDashboard.title')}
    role={role} intro={t('schoolDashboard.intro.' + profile)} shortcuts={shortcuts}>
    {summary.isPending ? <p role='status'>{t('schoolDashboard.loading')}</p>
      : summary.isError ? <div role='alert'><p>{t('schoolDashboard.loadError')}</p>
        <button type='button' className='btn btn-sm btn-light' onClick={() => void summary.refetch()}>{t('intake.settings.retry')}</button></div>
      : summary.data.cifras ? <InstitutionalOverview data={summary.data} figures={summary.data.cifras} />
      : <RoleWorkspace modules={modules} data={summary.data} />}
  </DashboardLayout>
}

function InstitutionalOverview({data, figures}: {data: SchoolSummary; figures: NonNullable<SchoolSummary['cifras']>}) {
  const intl = useIntl()
  const t = (key: string) => intl.formatMessage({id: 'schoolDashboard.' + key})
  const trend = data.asistencia
  const rate = trend ? attendanceRate(trend.semanas[0]) : null

  return <>
    <section aria-labelledby='school-dashboard-overview'>
      <h2 className='school-dashboard__section-title' id='school-dashboard-overview'>{t('overview')}</h2>
      <dl className='school-dashboard__metrics'>
        {metrics.map(({label, caption, key, icon, tone}) => (
          <div className='school-dashboard__metric' key={label}>
            <dt>{t(label)}<span className='school-dashboard__icon' data-tone={tone}><Icon name={icon} /></span></dt>
            <dd>
              <strong>{intl.formatNumber(figures[key])}</strong>
              <span>{t(caption)}</span>
            </dd>
          </div>
        ))}
        {trend?.ambito === 'colegio' && <div className='school-dashboard__metric'>
          <dt>{t('attendance')}<span className='school-dashboard__icon' data-tone='green'><Icon name='clipboard2-check' /></span></dt>
          <dd><strong>{rate === null ? '—' : intl.formatNumber(rate, {style: 'percent', maximumFractionDigits: 1})}</strong>
            <span>{t(rate === null ? 'attendanceEmpty' : 'attendanceCaption')}</span></dd>
        </div>}
      </dl>
    </section>
    <div className='school-dashboard__analysis'>
      {trend && <AttendanceTrend trend={trend} />}
      {data.matriculas && <EnrollmentStatus summary={data.matriculas} />}
      {data.pendientes && <PendingTasks tasks={data.pendientes} />}
    </div>
    <div className='school-dashboard__details'>
      <Panel id='school-dashboard-levels' title={t('studentLevels')} icon='bar-chart-line' tone='violet'>
        {!figures.niveles.length ? <p>{t('noLevels')}</p> : <ul className='school-dashboard__levels'>
          {figures.niveles.map(({nombre, cantidad}, index) => (
            <li key={nombre + index} data-tone={['green', 'violet', 'blue', 'amber'][index % 4]}>
              <div><span>{nombre}</span><strong>{intl.formatNumber(cantidad)}</strong></div>
              <span className='school-dashboard__level-track' aria-hidden='true'>
                <span style={{width: `${cantidad / (figures.estudiantes || 1) * 100}%`}} />
              </span>
            </li>
          ))}
        </ul>}
      </Panel>
      <UpcomingEvents events={data.eventos} />
      {data.avisos && <InstitutionalNotices notices={data.avisos} />}
    </div>
  </>
}
