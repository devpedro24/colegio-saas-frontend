/**
 * High level router.
 *
 * Note: It's recommended to compose related routes in internal router
 * components (e.g: `src/app/modules/Auth/pages/AuthPage`, `src/app/BasePage`).
 */

import {FC, lazy, Suspense} from 'react'
import {Routes, Route, BrowserRouter, Navigate} from 'react-router-dom'
import {PrivateRoutes} from './PrivateRoutes'
import {EventLoginRedirect} from './EventLoginRedirect'
import {ErrorsPage} from '../modules/errors/ErrorsPage'
import {Logout, useAuth} from '../modules/auth'
import {App} from '../App'
import {useImpersonation} from '../modules/impersonation/impersonation.store'
import {TenantOnboardingGate} from '../modules/onboarding/TenantOnboardingGate'

/**
 * Base URL of the website.
 *
 * @see https://facebook.github.io/create-react-app/docs/using-the-public-folder
 */
const {BASE_URL} = import.meta.env
const PublicEnrollmentPage = lazy(() => import('../pages/admisiones/PublicEnrollmentPage'))
const AuthPage = lazy(() => import('../modules/auth/AuthPage').then(module => ({default: module.AuthPage})))
const VerifyCertificate = lazy(() => import('../pages/admisiones/VerifyCertificate'))

const AppRoutes: FC = () => {
  const {currentUser} = useAuth()
  const {activeColegio} = useImpersonation()
  return (
    <BrowserRouter basename={BASE_URL}>
      <Routes>
        <Route path='/verificar-constancia' element={<Suspense fallback={<p>Cargando verificación…</p>}><VerifyCertificate /></Suspense>} />
        <Route element={<App />}>
          <Route path='error/*' element={<ErrorsPage />} />
          <Route path='logout' element={<Logout />} />
          <Route path='ingreso/:campaign?' element={<Suspense fallback={<p>Cargando portal…</p>}><PublicEnrollmentPage /></Suspense>} />
          {currentUser ? (
            <>
              {currentUser.roles?.includes('estudiante') && <Route path='mi-renovacion/:renewalToken'
                element={<Suspense fallback={<p>Cargando tu trámite…</p>}><PublicEnrollmentPage /></Suspense>} />}
              <Route path='/*' element={currentUser.is_platform
                ? <PrivateRoutes key={`${currentUser.id}:${activeColegio?.slug ?? 'account'}`} />
                : <TenantOnboardingGate />} />
              <Route index element={<Navigate to='/dashboard' />} />
            </>
          ) : (
            <>
              <Route path='auth/*' element={<Suspense fallback={null}><AuthPage /></Suspense>} />
              <Route path='*' element={<EventLoginRedirect />} />
            </>
          )}
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export {AppRoutes}
