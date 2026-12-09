import {PageTitle} from '@/_metronic/layout/core'
import {Content} from '@/_metronic/layout/components/content'
import {useSearchParams} from 'react-router-dom'
import {useIntl} from 'react-intl'
import {useSchoolAuthz} from '@/app/modules/auth/core/useSchoolAuthz'
import {AttendanceSheetView} from './AttendanceSheetView'
import {AttendanceRequestInbox, StudentJustifications} from './AttendanceRequests'

export default function AsistenciaPage() {
  const intl = useIntl()
  const {hasPermission, hasRole, isPlatform} = useSchoolAuthz()
  const [params] = useSearchParams()
  const pending = params.get('pendientes')
  const canRecord = hasPermission('asistencia.registrar_clases') ||
    (hasPermission('asistencia.consultar_grupo') &&
      (hasRole('rector') || hasRole('coord_academico') || hasRole('coord_combinado') || isPlatform))
  const canRequest = hasPermission('asistencia.correccion.solicitar') &&
    ['docente', 'director_grupo', 'rector', 'coord_academico', 'coord_combinado'].some(role => hasRole(role))
  const canApprove = hasPermission('asistencia.correccion.aprobar') &&
    ['rector', 'secretaria', 'coord_academico', 'coord_combinado'].some(role => hasRole(role))
  const canStudent = hasRole('estudiante') && hasPermission('asistencia.justificar_propia')
  const canReadStudent = hasRole('estudiante') && (hasPermission('asistencia.consultar_propia') || canStudent)
  const canConfigure = hasPermission('asistencia.configurar_politica') &&
    (hasRole('rector') || hasRole('coord_academico') || hasRole('coord_combinado') || isPlatform)

  if ((pending === 'docente' && canRequest) || (pending === 'aprobacion' && canApprove)) {
    return <><PageTitle>{intl.formatMessage({id: 'attendance.title'})}</PageTitle><Content>
      <AttendanceRequestInbox key={pending} scope={pending} pendingOnly />
    </Content></>
  }

  return <><PageTitle>{intl.formatMessage({id: 'attendance.title'})}</PageTitle><Content>
    {canRecord && <AttendanceSheetView canConfigure={canConfigure} canRequest={canRequest} />}
    {canReadStudent && <StudentJustifications canSubmit={canStudent} />}
    {canStudent && <AttendanceRequestInbox scope='propias' />}
    {canRequest && <AttendanceRequestInbox scope='docente' />}
    {canApprove && <AttendanceRequestInbox scope='aprobacion' />}
  </Content></>
}
