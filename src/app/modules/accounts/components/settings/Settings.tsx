import {PlatformOutgoingMail} from './cards/PlatformOutgoingMail'
import {DemoContact} from './cards/DemoContact'
import {useEffect} from 'react'
import {useSearchParams} from 'react-router-dom'
import {PlatformContact} from './cards/PlatformContact'
import {ProfileDetails} from './cards/ProfileDetails'
import {SignInMethod} from './cards/SignInMethod'
import {TwoFactorAuth} from './cards/TwoFactorAuth'
import {ConnectedAccounts} from './cards/ConnectedAccounts'
import {useAuth} from '../../../auth'
import {getCurrentUser} from '../../../auth/core/_requests'
import {useToast} from '@/lib/ui/toast'

// Sin <Content> propio: AccountPage ya envuelve header + child en un solo Content.
// Al volver de la vinculación de Google (callback del backend redirige a
// /account/settings?google=linked|error) se refresca el usuario de la sesión
// para mostrar el correo vinculado y se avisa con un toast.
export function Settings() {
  const toast = useToast()
  const {setCurrentUser, currentUser} = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  useEffect(() => {
    const status = searchParams.get('google')

    if (!status) {
      return
    }

    setSearchParams({}, {replace: true})

    if (status === 'linked') {
      toast.success('Cuenta de Google vinculada correctamente.')
    } else if (status === 'error') {
      toast.error('No se pudo vincular la cuenta de Google.')
    }

    getCurrentUser()
      .then(({data}) => setCurrentUser(data))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  return (
    <>
      <ProfileDetails />
      {currentUser?.is_platform && currentUser.roles?.includes('superadmin') && <><PlatformContact /><PlatformOutgoingMail /><DemoContact /></>}
      <SignInMethod />
      <TwoFactorAuth />
      {(currentUser?.profile_capabilities?.google_link || currentUser?.google_email) && <ConnectedAccounts />}
    </>
  )
}
