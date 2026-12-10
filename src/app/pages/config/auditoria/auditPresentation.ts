import type {IntlShape} from 'react-intl'

export type AuditEntry = {
  id: string
  actor_email: string | null
  actor_rol: string | null
  impersonated_by?: string | null
  accion: string
  recurso: string
  recurso_id: string | null
  created_at: string
  ip: string | null
  valor_previo: unknown
  valor_nuevo: unknown
  motivo: string | null
}

export const AUDIT_TIME_ZONE = 'America/Bogota'

export const auditActions = [
  'READ', 'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'IMPERSONATE_START',
  'IMPERSONATE_STOP', 'REQUEST', 'REQUEST_DENIED', 'PUBLISH', 'APPROVE', 'REJECT', 'RESTORE',
  'PREPARE', 'RELOCATE', 'ENABLE', 'SUSPEND', 'PROFILE_UPDATE', 'PASSWORD_UPDATE',
  'EGRESO_MANUAL', 'REINCORPORACION',
] as const

const routes: Record<string, string> = {
  'platform/auditoria/colegios': 'auditSchools', 'platform/auditoria': 'audit',
  'platform/dashboard': 'platformDashboard', 'platform/impersonar/estado': 'session',
  'platform/correo-solicitudes': 'mailRequests', 'platform/login-appearance': 'loginAppearance',
  'platform/work-drafts': 'drafts', 'platform/support': 'support',
  'colegios/{slug}/membership-status': 'membership', 'colegios/{slug}/logo': 'schoolLogo',
  'colegios/{slug}': 'school', colegios: 'schoolList', plans: 'plans',
  rbac: 'roles', 'school-rbac': 'roles', usuarios: 'users',
  'estructura/sedes': 'campuses', 'estructura/niveles': 'levels', 'estructura/grados': 'grades',
  'estructura/jornadas': 'shifts', estructura: 'structure', 'anos-lectivos': 'academicYears',
  'plan-estudios': 'curriculum', horarios: 'schedule', 'evaluacion/plantillas': 'grading',
  'evaluacion/planillas': 'gradeSheets', 'evaluacion/boletines': 'reportCards', evaluacion: 'grading',
  boletines: 'reportCards', indicadores: 'indicators', asistencias: 'attendance', aula: 'classroom',
  preinformes: 'progressReports', eventos: 'events', ingreso: 'admissions', matriculas: 'enrollments',
  dashboard: 'schoolDashboard', 'institution-context': 'school', onboarding: 'schoolSetup',
  'school-branding': 'schoolLogo', subscription: 'subscription', config: 'settings',
  'correo-institucional': 'schoolMail', 'notification-records': 'notifications',
  'notification-updates': 'notifications', account: 'profile', me: 'session', user: 'session',
  'work-drafts': 'drafts', 'login-appearance': 'loginAppearance', support: 'support',
}

const resources: Record<string, string> = {
  auditoria: 'audit', colegio: 'school', 'colegio.sede': 'campuses', sede: 'campuses',
  'colegio.membresia': 'membership', 'colegio.contrato': 'subscription', plan: 'plans',
  auth: 'session', sesion: 'session', account: 'profile', 'account.photo': 'photo',
  'config.logo': 'schoolLogo', 'config.login_appearance': 'loginAppearance',
  'config.zona_horaria': 'timezone', 'correo-institucional': 'schoolMail', 'correo-solicitud': 'mailRequests',
  usuario: 'users', rol_permiso: 'roles', rol_adicional: 'extraRole', usuario_roles_adicionales: 'roles',
  evento: 'events', configuracion_eventos: 'events', ano_lectivo: 'academicYears', periodo: 'period',
  nivel: 'levels', grado: 'grades', materia: 'subjects', materia_curricular: 'subjects',
  sesion_horario: 'schedule', asignacion_docente: 'assignments', siee: 'schoolEvaluation',
  matricula: 'enrollments', matricula_trayectoria: 'academicHistory', 'ingreso-solicitud': 'admissions',
  calificacion: 'grade', actividad_evaluacion: 'grading', componente_evaluacion: 'grading',
  boletin_preliminar: 'reportCards', boletin_emision: 'reportCards', boletin_plantilla: 'reportTemplate',
  observacion_boletin: 'reportNote', indicador_contenido_grupo: 'indicators', indicador_base: 'indicators',
  indicador_vinculo: 'indicators', asistencia_marca: 'attendance', asistencia_solicitud: 'attendance',
  asistencia_clase: 'attendance', preinforme: 'progressReports', constancia_estudio: 'studyCertificate',
  constancia_promocion: 'promotionCertificate', certificado_final_notas: 'gradeCertificate',
  promocion_anticipada: 'earlyPromotion', aula_recurso: 'classroom', aula_seccion: 'classroom',
  aula_adjunto: 'classroom',
}

function readableKey(key: string) {
  return key.replace(/[._-]+/g, ' ').trim()
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function auditRequest(entry: AuditEntry) {
  if (entry.recurso !== 'http') return undefined
  const {route, method, status} = asRecord(entry.valor_nuevo)
  return {
    route: typeof route === 'string' ? route : undefined,
    method: typeof method === 'string' ? method.toUpperCase() : undefined,
    status: typeof status === 'number' || typeof status === 'string' ? Number(status) : undefined,
  }
}

function routeTarget(path?: string) {
  const segments = path?.replace(/^\/?api\//, '').split('/').filter(Boolean) ?? []
  while (segments.length > 0) {
    const target = routes[segments.join('/')]
    if (typeof target === 'string') return target
    segments.pop()
  }
  return 'system'
}

export function auditActivity(entry: AuditEntry, intl: IntlShape) {
  const request = auditRequest(entry)
  const target = request ? routeTarget(request.route) : resources[entry.recurso]
  const resource = typeof target === 'string'
    ? intl.formatMessage({id: `audit.target.${target}`})
    : readableKey(entry.recurso)
  let action = entry.accion

  if (request) {
    const failed = entry.accion === 'REQUEST_DENIED' || (request.status ?? 0) >= 400
    const read = request.method === 'GET' || request.method === 'HEAD' || entry.accion === 'READ'
    const path = request.route?.replace(/^\/?api\//, '')

    if (path === 'login') action = failed ? 'LOGIN_FAILED' : 'LOGIN'
    else if (path === 'logout' && !failed) action = 'LOGOUT'
    else if (failed) action = read ? 'READ_FAILED' : 'REQUEST_DENIED'
    else if (read) action = 'READ'
    else if (request.method === 'PUT' || request.method === 'PATCH') action = 'UPDATE'
    else if (request.method === 'DELETE') action = 'DELETE'
    else action = 'REQUEST'
  }

  const id = `audit.summary.${action}`
  return intl.formatMessage({id: intl.messages[id] ? id : 'audit.summary.OTHER'}, {resource})
}

function auditRole(role: string | null, intl: IntlShape) {
  if (!role) return '—'
  const id = `account.role.${role}`
  return intl.messages[id] ? intl.formatMessage({id}) : readableKey(role)
}

export function auditActor(entry: AuditEntry, intl: IntlShape) {
  const role = auditRole(entry.actor_rol, intl)
  return {
    name: entry.impersonated_by || entry.actor_email || intl.formatMessage({id: 'audit.system'}),
    role: entry.impersonated_by ? intl.formatMessage({id: 'audit.supportRole'}, {role}) : role,
  }
}

export function auditTimestamp(timestamp: string, intl: IntlShape) {
  const date = new Date(timestamp)
  if (Number.isNaN(date.valueOf())) return {date: '—', time: ''}
  return {
    date: intl.formatDate(date, {dateStyle: 'medium', timeZone: AUDIT_TIME_ZONE}),
    time: intl.formatTime(date, {timeStyle: 'medium', timeZone: AUDIT_TIME_ZONE}),
  }
}

export function auditChanges(entry: AuditEntry) {
  if (entry.recurso === 'http' || ['READ', 'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'IMPERSONATE_START', 'IMPERSONATE_STOP'].includes(entry.accion)) return []
  const previous = asRecord(entry.valor_previo)
  const current = asRecord(entry.valor_nuevo)
  const keys = new Set([...Object.keys(previous), ...Object.keys(current)])

  return [...keys]
    .filter(key => !/^(?:id|ids)$|(?:^|_)(?:ids?|token)(?:_|$)|_at$/i.test(key))
    .filter(key => JSON.stringify(previous[key]) !== JSON.stringify(current[key]))
    .map(key => ({key, previous: previous[key], current: current[key]}))
}

export function auditField(key: string, intl: IntlShape) {
  const id = `audit.field.${key}`
  const label = readableKey(key)
  return intl.messages[id] ? intl.formatMessage({id}) : label.charAt(0).toLocaleUpperCase(intl.locale) + label.slice(1)
}

export function auditValue(value: unknown, intl: IntlShape): string {
  if (value === null || value === undefined || value === '') return '—'
  if (value === '[REDACTED]') return intl.formatMessage({id: 'audit.protectedValue'})
  if (typeof value === 'boolean') return intl.formatMessage({id: value ? 'common.yes' : 'common.no'})
  if (typeof value === 'number') return intl.formatNumber(value)
  if (typeof value === 'string') {
    const id = `audit.value.${value}`
    if (intl.messages[id]) return intl.formatMessage({id})
    return /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? intl.formatDate(value, {dateStyle: 'medium', timeZone: 'UTC'}) : value
  }
  if (Array.isArray(value) && value.every(item => typeof item === 'string' || typeof item === 'number')) {
    return value.map(item => auditValue(item, intl)).join(', ') || '—'
  }
  return intl.formatMessage({id: 'audit.structuredValue'})
}
