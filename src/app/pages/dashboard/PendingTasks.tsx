import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {Icon, Panel} from './DashboardLayout'

const destinations = {
  revisar_demo: ['taskDemo', 'taskDemoDescription', 'amber', '/configuracion/solicitudes-demo?estado=pendientes'],
  asignar_grupo: ['taskGroup', 'taskGroupDescription', 'violet', '/admisiones/solicitudes?pendientes=1&estado=aprobada'],
  revisar_expediente: ['taskReview', 'taskReviewDescription', 'amber', '/admisiones/solicitudes?pendientes=1&estado=por_revisar'],
  decidir_admision: ['taskDecision', 'taskDecisionDescription', 'blue', '/admisiones/solicitudes?pendientes=1&estado=validada'],
  entregar_pin: ['taskPin', 'taskPinDescription', 'green', '/admisiones/pines?pendientes=1'],
  revisar_asistencia: ['taskAttendanceReview', 'taskAttendanceReviewDescription', 'amber', '/academico/asistencia?pendientes=docente'],
  resolver_asistencia: ['taskAttendanceApproval', 'taskAttendanceApprovalDescription', 'green', '/academico/asistencia?pendientes=aprobacion'],
} as const

export type Task = {tipo: keyof typeof destinations; cantidad: number}
  | {tipo: 'cerrar_periodo'; cantidad: number; detalle: string; ano_token: string; periodo_token: string}

export function PendingTasks({tasks}: {tasks: Task[]}) {
  const intl = useIntl()
  const t = (key: string) => intl.formatMessage({id: 'schoolDashboard.' + key})
  return <Panel id='school-dashboard-tasks' title={t('tasks')} icon='list-task' tone='amber'>
    {!tasks.length ? <p className='school-dashboard__empty'>{t('tasksEmpty')}</p>
      : <ul className='school-dashboard__tasks'>{tasks.map(task => {
        const [label, description, tone, path] = task.tipo === 'cerrar_periodo'
          ? ['taskPeriod', '', 'blue', '/academico/anos-lectivos?' + new URLSearchParams({periodos: task.ano_token, periodo: task.periodo_token})]
          : destinations[task.tipo]
        return <li key={path}><Link to={path} className='school-dashboard__task'>
          <strong className='school-dashboard__task-count' data-tone={tone}>{intl.formatNumber(task.cantidad)}</strong>
          <div><h3>{t(label)}</h3><p>{task.tipo === 'cerrar_periodo' ? task.detalle : t(description)}</p></div>
          <Icon name='chevron-right' />
        </Link></li>
      })}</ul>}
  </Panel>
}
