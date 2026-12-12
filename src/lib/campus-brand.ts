import {useAuth} from '@/app/modules/auth/core/Auth'
import {useOnboarding} from '@/app/modules/onboarding/onboarding.api'
import {isPlatform} from './subdomain'

export const campusLogo = '/media/campus-girgit.webp'

export function useNavigationLogo() {
  const {currentUser} = useAuth()
  const branding = useOnboarding(currentUser?.tenant_channel, !currentUser?.is_platform)
  return currentUser?.is_platform && isPlatform()
    ? {src: campusLogo, alt: 'GirCampus'}
    : {src: branding.data?.logo_url ?? '/media/logo-colegio-transparent.png', alt: 'Logo del colegio'}
}
