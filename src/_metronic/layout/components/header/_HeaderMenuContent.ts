// Menu #kt_app_header_menu (inner) portado literal de demo46/index.html.
// i18n: el HTML se inyecta via dangerouslySetInnerHTML, asi que las etiquetas visibles
// se resuelven con intl.formatMessage ANTES de inyectar (no se puede usar <FormattedMessage>
// dentro de un string HTML). Los textos viven en los catálogos de idiomas.
import type {IntlShape} from 'react-intl'
import type {Authz} from '@/app/modules/auth/core/authz'

export const renderHeaderDropdown = (title: string, items: {label: string; path: string; icon?: string}[]) => {
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const icon = (name?: string) => `<span class="menu-icon"><i class="ki-solid ki-${/^[a-z0-9-]+$/.test(name ?? '') ? name : 'element-11'} fs-3"></i></span>`
  return `<div data-kt-menu-trigger="{default: 'click', lg: 'hover'}" data-kt-menu-placement="bottom-start" class="menu-item menu-lg-down-accordion menu-sub-lg-down-indention me-0 me-lg-2">
    <span class="menu-link"><span class="menu-title">${escape(title)}</span><span class="menu-arrow d-lg-none"></span></span>
    <div class="menu-sub menu-sub-lg-down-accordion menu-sub-lg-dropdown px-lg-2 py-lg-4 w-lg-250px">
      ${items.map(item => `<div class="menu-item"><a class="menu-link" href="${escape(item.path)}" data-kt-nav="${escape(item.path)}">${icon(item.icon)}<span class="menu-title">${escape(item.label)}</span></a></div>`).join('')}
    </div>
  </div>`
}

export const getHeaderMenuHtml = (
  intl: IntlShape,
  opts?: {
    isPlatform?: boolean
    isTenantUser?: boolean
    activeColegio?: boolean
    canManageUsers?: boolean
    canManageRbac?: boolean
    canViewPreinformes?: boolean
    canViewIndicators?: boolean
    canManageYears?: boolean
    canManageStructure?: boolean
    canManageStudyPlan?: boolean
    canConfigureAcademics?: boolean
    canViewGradebook?: boolean
    canViewBulletins?: boolean
    canViewPlaceholders?: boolean
    canViewPayments?: boolean
    canViewFinancialReports?: boolean
    canManageIntake?: boolean
    canManageEnrollments?: boolean
    canViewAttendance?: boolean
    canViewAula?: boolean
  }
) => {
  const t = (id: string) => intl.formatMessage({id})
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  // Modo del panel (suplantación):
  //  - MODO COLEGIO: usuario de colegio (tenant) O superadmin con un colegio activo -> secciones
  //    del colegio (Académico). El gating "Académico" ya sirve al superadmin suplantando.
  //  - MODO PLATAFORMA: superadmin SIN colegio activo -> secciones de plataforma (Configuración).
  const colegioMode = opts?.isTenantUser === true || (opts?.isPlatform === true && opts?.activeColegio === true)
  const platformMode = opts?.isPlatform === true && opts?.activeColegio !== true

  // Una misma estructura Metronic para todos los desplegables del colegio.
  const dropdown = (titleId: string, items: [string, string, string][]) => renderHeaderDropdown(
    t(titleId), items.map(([id, path, icon]) => ({label: t(id), path, icon})),
  )
  const academicoItems: [string, string, string][] = [
    ...(opts?.canManageYears ? [['academico.anos.title', '/academico/anos-lectivos', 'calendar-8'] as [string, string, string]] : []),
    ...(opts?.canManageStructure ? [['academico.estructura.title', '/academico/estructura', 'abstract-26'] as [string, string, string]] : []),
    ...(opts?.canManageStudyPlan ? [['academico.planEstudios.title', '/academico/plan-estudios', 'book-open'] as [string, string, string]] : []),
    ...(opts?.canConfigureAcademics ? [
      ['academico.parameters.title', '/academico/parametros-academicos', 'setting-2'] as [string, string, string],
      ['siee.title', '/academico/siee', 'notepad'] as [string, string, string],
    ] : []),
    ...(opts?.canViewPreinformes ? [['preinformes.title', '/academico/preinformes', 'calendar-8'] as [string, string, string]] : []),
    ...(opts?.canViewIndicators ? [['indicators.title', '/academico/indicadores', 'check-circle'] as [string, string, string]] : []),
  ]
  const academicoBlock = colegioMode && academicoItems.length ? dropdown('academico.title', academicoItems) : ''

  const moduleLink = (id: string, path: string) => `<div class="menu-item me-0 me-lg-2"><a class="menu-link" href="${esc(path)}" data-kt-nav="${esc(path)}"><span class="menu-title">${esc(t(id))}</span></a></div>`
  const modulosBlock = colegioMode ? [
    ...(opts?.canManageIntake || opts?.canManageEnrollments ? [moduleLink('intake.flow.managementTitle', opts?.canManageIntake ? '/admisiones/solicitudes' : '/admisiones/matriculas')] : []),
    ...(opts?.canViewGradebook || opts?.canViewBulletins || opts?.canViewAula || opts?.canViewAttendance ? [dropdown('grading.menu', [
      ...(opts?.canViewGradebook ? [['grading.sheets', '/evaluacion/catalogo', 'notepad'] as [string, string, string]] : []),
      ...(opts?.canViewBulletins ? [['boletines.title', '/academico/boletines', 'document'] as [string, string, string]] : []),
      ...(opts?.canViewAula ? [['aula.title', '/evaluacion/aula', 'book-open'] as [string, string, string]] : []),
      ...(opts?.canViewAttendance ? [['attendance.title', '/academico/asistencia', 'calendar-tick'] as [string, string, string]] : []),
    ])] : []),
    dropdown('comunicacion.title', [['events.calendar', '/comunicacion/eventos', 'calendar-8']]),
    ...(opts?.canViewPayments ? [moduleLink('pagos.title', '/pagos')] : []),
    ...(opts?.canViewFinancialReports ? [moduleLink('reportes.title', '/reportes')] : []),
  ].join('') : ''

  // Bloque 'Gestion de usuarios' (usuarios del colegio / roles): visible en MODO COLEGIO
  // SOLO si el rol tiene el permiso 'usuarios.gestionar'.
  const usersBlock = colegioMode && (opts?.canManageUsers === true || opts?.canManageRbac === true)
    ? dropdown('header.menu.userManagement', [
      ...(opts?.canManageUsers ? [['header.menu.users', '/usuarios', 'people'] as [string, string, string]] : []),
      ...(opts?.canManageRbac ? [['rbac.title', '/usuarios/roles-permisos', 'security-user'] as [string, string, string]] : []),
    ])
    : ''

  // Bloque 'Configuración' (colegios / roles-permisos): visible en MODO PLATAFORMA
  // (superadmin sin colegio activo). Al entrar a un colegio, se oculta y aparece 'Académico'.
  const configBlock = platformMode
    ? dropdown('header.menu.config', [
      ['colegios.title', '/configuracion/colegios', 'abstract-26'],
      ['rbac.title', '/configuracion/roles-permisos', 'security-user'],
      ['loginAppearance.title', '/configuracion/imagen-acceso', 'picture'],
      ['support.title', '/soporte', 'message-question'],
    ])
    : ''

  const auditBlock = platformMode ? `<div class="menu-item"><a class="menu-link" href="/configuracion/auditoria" data-kt-nav="/configuracion/auditoria"><span class="menu-icon"><i class="ki-solid ki-notepad fs-3"></i></span><span class="menu-title">${esc(t('audit.title'))}</span></a></div>` : ''
  const membershipBlock = platformMode ? moduleLink('header.menu.memberships', '/configuracion/planes') : ''
  return `${academicoBlock}${modulosBlock}${usersBlock}${configBlock}${auditBlock}${membershipBlock}`
}

export function getAuthorizedHeaderMenuHtml(
  intl: IntlShape,
  {isPlatform, isSuperadminImpersonating, hasPermission, hasRole, hasFeature}: Authz,
  session: {isTenantUser: boolean; activeColegio: boolean},
) {
  // Los permisos de un usuario del colegio ya están filtrados por su plan.
  // Durante la suplantación, el menú verifica las capacidades del plan explícitamente.
  const canAccessAcademics = !isSuperadminImpersonating || hasFeature('academico')
  const canAccessAttendance = !isSuperadminImpersonating || hasFeature('asistencia')

  return getHeaderMenuHtml(intl, {
    ...session,
    isPlatform,
    canManageUsers: hasPermission('usuarios.gestionar') || hasPermission('estudiantes.egreso.gestionar') || hasPermission('estudiantes.reincorporacion.autorizar'),
    canManageRbac: hasRole('rector') && hasPermission('usuarios.ajustar_permisos'),
    canViewPreinformes: hasFeature('preinformes') && (hasPermission('academico.preinformes.ver') || hasPermission('academico.preinformes.gestionar')),
    canViewIndicators: canAccessAcademics && (hasPermission('indicadores.base.gestionar') || hasPermission('indicadores.grupo.ver')),
    canManageYears: canAccessAcademics && hasPermission('academico.anos.gestionar'),
    canManageStructure: canAccessAcademics && hasPermission('academico.estructura.gestionar'),
    canManageStudyPlan: canAccessAcademics && hasPermission('academico.plan_estudios.gestionar'),
    canConfigureAcademics: canAccessAcademics && hasPermission('academico.configurar'),
    canViewGradebook: canAccessAcademics && (hasPermission('notas.ver_consolidado_todos') || hasPermission('notas.editar_no_dicta') || hasPermission('notas.registrar_materia_asignada')),
    canViewBulletins: canAccessAcademics && (hasPermission('boletines.grupo.ver') || hasPermission('boletines.emisiones.ver') || hasPermission('notas.ver_propias')),
    canViewPayments: hasFeature('pagos_pension') && hasPermission('pagos.ver'),
    canViewFinancialReports: hasFeature('reportes_financieros') && hasPermission('reportes.financieros'),
    canManageIntake: canAccessAcademics && ['ingreso.ver', 'ingreso.configurar', 'ingreso.revisar', 'ingreso.decidir', 'ingreso.asignar'].some(hasPermission),
    canManageEnrollments: canAccessAcademics && hasPermission('academico.matriculas.gestionar'),
    canViewAula: canAccessAcademics && hasFeature('aula') && (hasPermission('aula.ver_todas') || hasPermission('aula.ver_asignadas') || hasPermission('aula.ver_propias')),
    canViewAttendance: canAccessAttendance && (hasPermission('asistencia.registrar_clases') ||
      hasPermission('asistencia.justificar_propia') || hasPermission('asistencia.correccion.aprobar') ||
      hasPermission('asistencia.correccion.solicitar') ||
      (hasPermission('asistencia.consultar_grupo') &&
        (hasRole('rector') || hasRole('coord_academico') || hasRole('coord_combinado') || isPlatform))),
  })
}
