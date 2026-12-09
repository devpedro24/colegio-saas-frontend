import type {SchoolSummary} from './dashboard.api'
import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {useAuthz, type Authz} from '@/app/modules/auth/core/authz'
import {RecordList} from '@/_metronic/layout/components/header/NotificationRecords'
import {ModuleLinks, Panel, type DashboardLink} from './DashboardLayout'
import {PendingTasks} from './PendingTasks'
import {EnrollmentStatus} from './EnrollmentStatus'
import {AttendanceTrend} from './AttendanceTrend'
import {InstitutionalNotices} from './InstitutionalNotices'
import {UpcomingEvents} from './UpcomingEvents'

export function schoolModules(auth: Authz, t: (key: string) => string): DashboardLink[] {
  const {hasPermission: can, hasFeature, hasRole} = auth
  const student = hasRole('estudiante')
  const academic = hasFeature('academico')
  const teaching = hasRole('docente') || hasRole('director_grupo')
  const academicCoordinator = hasRole('rector') || hasRole('coord_academico') || hasRole('coord_combinado')
  const admissions = ['ingreso.ver', 'ingreso.configurar', 'ingreso.revisar', 'ingreso.decidir', 'ingreso.asignar'].some(can)
  const links: DashboardLink[] = []
  function add(visible: boolean, id: string, path: string, icon: string) {
    if (visible) links.push({label: t(id), path, icon})
  }
  add(student && can('notas.ver_propias'), 'account.results.title', '/account/overview#student-results-title', 'journal-check')
  add(!student && (admissions || can('academico.matriculas.gestionar')), 'schoolDashboard.shortcutEnrollment',
    admissions ? (can('ingreso.ver') ? '/admisiones/solicitudes' : '/admisiones/convocatorias') : '/admisiones/matriculas', 'person-check')
  add(!student && academic && ['notas.ver_consolidado_todos', 'notas.editar_no_dicta', 'notas.registrar_materia_asignada'].some(can),
    'grading.sheets', '/evaluacion/catalogo', 'journal-check')
  add(academic && hasFeature('aula') && ['aula.ver_todas', 'aula.ver_asignadas', 'aula.ver_propias'].some(can),
    'aula.title', '/evaluacion/aula', 'book')
  add(can('asistencia.registrar_clases') || (academicCoordinator && can('asistencia.consultar_grupo'))
    || (student && (can('asistencia.justificar_propia') || can('asistencia.consultar_propia')))
    || ((teaching || academicCoordinator) && can('asistencia.correccion.solicitar'))
    || ((academicCoordinator || hasRole('secretaria')) && can('asistencia.correccion.aprobar')),
    'attendance.title', '/academico/asistencia', 'clipboard2-check')
  add(['boletines.grupo.ver', 'boletines.emisiones.ver', 'notas.ver_propias'].some(can),
    'boletines.title', '/academico/boletines', 'file-earmark-text')
  add(!student && (can('indicadores.grupo.ver') || can('indicadores.base.gestionar')), 'indicators.title', '/academico/indicadores', 'graph-up')
  add(!student && hasFeature('preinformes') && (can('academico.preinformes.ver') || can('academico.preinformes.gestionar')),
    'preinformes.title', '/academico/preinformes', 'journal-text')
  add(!student && can('academico.plan_estudios.gestionar'), 'academico.planEstudios.title', '/academico/plan-estudios', 'book-half')
  add(!student && can('usuarios.gestionar'), 'header.menu.users', '/usuarios', 'people')
  add(true, 'header.menu.profile', '/account/overview', 'person-circle')
  return links
}

function Classrooms({classes}: {classes: NonNullable<SchoolSummary['clases']>}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  return <Panel id='dashboard-classes' icon='book' tone='green' title={t('schoolDashboard.myClasses')}
    footer={<Link to='/evaluacion/aula'>{t('aula.title')} →</Link>}>
    {classes.aulas.length ? <ul className='school-dashboard__list'>
        {classes.aulas.map(item => <li key={item.aula_token}><div>
          <h3><Link to={'/evaluacion/aula/' + item.aula_token}>{item.materia}</Link></h3>
          <p>{item.grupo}</p></div></li>)}</ul>
      : <p className='school-dashboard__empty'>{t(classes.elegir_grupo
        ? 'schoolDashboard.chooseGroup' : 'schoolDashboard.noClasses')}</p>}
  </Panel>
}

function DirectedGroups({rows}: {rows: NonNullable<SchoolSummary['grupos_dirigidos']>}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  const {hasRole} = useAuthz()
  if (!hasRole('director_grupo') && !rows.length) return null
  return <Panel id='dashboard-directed' title={t('schoolDashboard.directedGroups')} icon='people' tone='violet'>
    {rows.length ? <ul className='school-dashboard__list'>{rows.map(g => <li key={g.grupo_token}>
          <div><h3>{g.grado}</h3><p>{g.grupo}</p></div></li>)}</ul> : <p>{t('schoolDashboard.noGroups')}</p>}
  </Panel>
}

function CurrentSchoolYear({year}: {year: SchoolSummary['ano']}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  const date = (iso: string) => intl.formatDate(new Date(iso + 'T00:00:00Z'), {dateStyle: 'medium', timeZone: 'UTC'})
  return <Panel id='dashboard-current-year' title={t('schoolDashboard.currentYear')} icon='journal-bookmark' tone='green'
    footer={<Link to='/academico/anos-lectivos'>{t('academico.anos.title')} →</Link>}>
    {year ? <div><h3>{year.nombre}</h3><p>{date(year.inicio)} – {date(year.fin)}</p></div>
      : <p>{t('schoolDashboard.noCurrentYear')}</p>}
  </Panel>
}

export function RoleWorkspace({modules, data}: {modules: DashboardLink[]; data: SchoolSummary}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  const {hasPermission} = useAuthz()
  const schoolwideNotes = hasPermission('observador.anotacion_cualquiera')
  const studentAffairs = [
    ...(schoolwideNotes ? ['schoolNotes'] : hasPermission('observador.anotacion_grupo') ? ['groupNotes'] : []),
    ...(hasPermission('convivencia.definir_sanciones') ? ['disciplinaryDecisions'] : []),
    ...(hasPermission('convivencia.reportes') ? ['conductReports'] : []),
  ]
  return <div className='school-dashboard__workspace'>
    <UpcomingEvents events={data.eventos} />
    {data.asistencia && <AttendanceTrend trend={data.asistencia} />}
    {data.avisos && <InstitutionalNotices notices={data.avisos} />}
    {data.matriculas && <EnrollmentStatus summary={data.matriculas} />}
    {data.pendientes && <PendingTasks tasks={data.pendientes} />}
    <Panel id='dashboard-modules' title={t('schoolDashboard.myModules')} icon='grid' tone='violet'>
      <ModuleLinks items={modules} />
    </Panel>
    {data.clases && <Classrooms classes={data.clases} />}
    {data.grupos_dirigidos && <DirectedGroups rows={data.grupos_dirigidos} />}
    {'ano' in data && <CurrentSchoolYear year={data.ano} />}
    {data.actividad && studentAffairs.length > 0 && <Panel id='dashboard-student-affairs' title={t('schoolDashboard.studentAffairs')}
      icon='people' tone='green'>
      <ul className='school-dashboard__list'>{studentAffairs.map(key => <li key={key}>
        <span aria-hidden='true' className='bi bi-check2-circle' />{t('schoolDashboard.' + key)}
      </li>)}</ul>
    </Panel>}
    {data.actividad && <Panel id='dashboard-activity' title={t('schoolDashboard.myActivity')} icon='clock-history' tone='amber'>
      <RecordList rows={data.actividad} />
    </Panel>}
  </div>
}
