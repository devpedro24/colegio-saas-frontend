import {useImpersonation} from '@/app/modules/impersonation/impersonation.store'
import {useAuthz} from './authz'

// On the platform domain /me is the platform account. School requests use
// the rector session established for the active school and checked by the API.
export function useSchoolAuthz() {
  const auth = useAuthz()
  const {activeColegio} = useImpersonation()
  if (!auth.isPlatform || !activeColegio) return auth
  return {...auth, hasPermission: () => true, hasRole: (role: string) => role === 'rector'}
}
