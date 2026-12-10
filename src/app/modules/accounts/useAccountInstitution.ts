import {useQuery} from '@tanstack/react-query'
import {api} from '@/lib/api/client'
import {useAuth} from '../auth/core/Auth'
import {useImpersonation} from '../impersonation/impersonation.store'
import type {UserModel} from '../auth/core/_models'

export function useAccountInstitutionContext() {
  const {currentUser} = useAuth()
  const {activeColegio} = useImpersonation()
  const isPlatform = currentUser?.is_platform === true
  const platformInSchool = isPlatform && !!activeColegio
  const context = useQuery({
    queryKey: ['institution-context', activeColegio?.slug],
    queryFn: () => api.get<{data: UserModel['institution']}>('/institution-context'),
    enabled: platformInSchool,
  })

  return {
    institution: isPlatform ? (platformInSchool ? context.data?.data : null) : currentUser?.institution,
    isLoading: platformInSchool && context.isLoading,
    platformInSchool,
  }
}

export function useAccountInstitution() {
  return useAccountInstitutionContext().institution
}
