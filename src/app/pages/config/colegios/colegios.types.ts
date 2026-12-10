import type {SubscriptionInput, SubscriptionQuote} from '../planes/planes.types'
// Tipos del feature Colegios (tenants), alineados con el backend real
// (App\Http\Controllers\Api\Platform\ColegioController). Fase 2: datos reales.

/** Clave del plan del colegio (planes de la BD central). Dinamica. */
export type ColegioPlan = string

/**
 * Estado del colegio (maquina de estados del tenant). El backend solo alterna
 * active/suspended desde el panel, pero un tenant puede estar provisioning/
 * configuring; se deja abierto (| string) para no romper con estados nuevos.
 */
export type ColegioStatus = 'active' | 'configuring' | 'provisioning' | 'suspended' | string
export type MembershipStatus = 'active' | 'suspended' | 'pending'

/**
 * Un colegio / institucion tal como lo devuelve el backend (metodo present()).
 * Ojo: el backend NO incluye datos del rector en este objeto (el rector se
 * gestiona aparte, via reset de contrasena).
 */
export interface Colegio {
  subscription?: SubscriptionInput & {quote?: SubscriptionQuote}
  name: string
  slug: string
  legal_name: string | null
  nit: string | null
  plan: ColegioPlan
  status: ColegioStatus
  membership_status: MembershipStatus
  billing_date: string | null
  next_billing_date: string | null
  subdomain: string
  created_at: string | null
}

export interface UpdateMembershipInput {
  status?: MembershipStatus
  billing_date?: string | null
}

/** Body de POST /colegios (store). */
export interface CreateColegioInput {
  subscription?: SubscriptionInput
  name: string
  slug: string
  rector_email: string
  rector_name?: string
  legal_name?: string | null
  nit?: string | null
  plan: string
}

/** Respuesta de POST /colegios: el colegio + la contrasena temporal del rector. */
export interface CreateColegioResponse {
  colegio: Colegio
  /** Contrasena temporal del rector; se muestra una sola vez. */
  rector_password: string
}

/** Body de PUT /colegios/{slug} (update). */
export interface UpdateColegioInput {
  subscription?: SubscriptionInput
  name: string
  slug: string
  legal_name: string | null
  nit: string | null
  plan: string
}

/** Respuesta de POST /colegios/{slug}/reset-password. */
export interface ResetPasswordResponse {
  colegio: Colegio
  rector_email: string
  /** Nueva contrasena temporal del rector; se muestra una sola vez. */
  rector_password: string
}

/**
 * Respuesta de GET /colegios/{slug}/rector-password (NO invalida la clave):
 *  - 'temporal': el rector aun no la cambio -> rector_password es la vigente.
 *  - 'changed' : el rector ya cambio su clave -> la temporal ya no funciona.
 *  - 'none'    : no hay clave guardada/recuperable; hay que regenerar.
 */
export interface RectorPasswordInfo {
  status: 'temporal' | 'changed' | 'none'
  rector_email: string | null
  rector_password: string | null
}

/**
 * Sede de un colegio (vive en la BD del tenant; raiz de la jerarquia
 * Sede→Jornada→Nivel→Grado→Grupo). Endpoints del superadmin:
 * /colegios/{slug}/sedes.
 */
export interface ColegioSede {
  url_token: string
  nombre: string
  direccion: string | null
  telefono: string | null
  estado: 'activa' | 'inactiva'
  tenant_slug: string | null
  tenant_domain: string | null
  tenant_status: string | null
}

/** Body de POST/PUT /colegios/{slug}/sedes. */
export interface ColegioSedeInput {
  nombre: string
  direccion?: string | null
  telefono?: string | null
  estado?: 'activa' | 'inactiva'
}

// NOTA: los planes de los selects de Crear/Editar colegio se leen de la BD real
// via usePlanes() (fase Planes); ya no hay lista estatica aqui.
