import {useMemo} from 'react'
import {useAccountInstitutionContext} from '../../accounts/useAccountInstitution'
import {useAuth} from './Auth'

/** Superficie de autorizacion derivada del usuario autenticado. */
export interface Authz {
  /** true si es usuario de PLATAFORMA (superadministrador). */
  isPlatform: boolean
  /** true si es el superadministrador con una suplantación de colegio válida. */
  isSuperadminImpersonating: boolean
  /** Roles (slugs) del usuario, ej: ['rector']. */
  roles: string[]
  /** Permisos efectivos del usuario. */
  permissions: string[]
  /** ¿El usuario tiene el rol indicado? */
  hasRole: (role: string) => boolean
  /** ¿El usuario tiene el permiso indicado? */
  hasPermission: (permission: string) => boolean
  /** La capacidad está incluida en el plan actual del colegio. */
  hasFeature: (feature: string) => boolean
}

export function useAuthz(): Authz {
  const {currentUser} = useAuth()
  const {institution, platformInSchool} = useAccountInstitutionContext()

  return useMemo<Authz>(() => {
    // /me conserva la cuenta de plataforma. El colegio valida las peticiones
    // con la sesión del rector creada al iniciar la suplantación.
    const roles = platformInSchool ? ['rector'] : currentUser?.roles ?? []
    const permissions = currentUser?.permissions ?? []
    const isPlatform = currentUser?.is_platform === true
    const isSuperadminImpersonating = platformInSchool || currentUser?.is_superadmin === true
    const planFeatures = institution?.plan?.features ?? []

    return {
      isPlatform,
      isSuperadminImpersonating,
      roles,
      permissions,
      hasRole: (role: string) => roles.includes(role),
      // El backend concede todos los gates al superadministrador suplantando
      // un colegio; la interfaz debe mostrar esas mismas acciones.
      hasPermission: (permission: string) => isSuperadminImpersonating || permissions.includes(permission),
      hasFeature: (feature: string) => planFeatures.includes(feature),
    }
  }, [currentUser, institution, platformInSchool])
}
