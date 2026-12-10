import {useEffect} from 'react'
import {FormattedMessage} from 'react-intl'
import {Outlet, useLocation} from 'react-router-dom'
import {useAccountInstitutionContext} from '@/app/modules/accounts/useAccountInstitution'
import {HeaderWrapper, UpgradePlanModal} from './components/header'
import {ScrollTop} from './components/scroll-top'
import {FooterWrapper} from './components/footer'
import {Sidebar} from './components/sidebar'
import {PageDataProvider} from './core'
import {reInitMenu} from '../helpers'
import {ImpersonationBanner} from '../../app/modules/impersonation/ImpersonationBanner'

const MasterLayout = () => {
  const location = useLocation()
  const {isLoading: loadingInstitution} = useAccountInstitutionContext()
  useEffect(() => {
    reInitMenu()
  }, [location.key])

  // Las rutas del colegio requieren las capacidades del plan al recargar un enlace directo.
  const outlet = loadingInstitution ? (
    <p className='text-muted p-5' role='status'><FormattedMessage id='common.pleaseWait' /></p>
  ) : <Outlet />

  if (/^\/academico\/boletines\/plantillas\/?$/.test(location.pathname)) {
    return <PageDataProvider>{outlet}<UpgradePlanModal /></PageDataProvider>
  }

  return (
    <PageDataProvider>
      {/* begin::App */}
      <div className='d-flex flex-column flex-root app-root min-vh-100' id='kt_app_root'>
        {/* begin::Page */}
        <div className='app-page d-flex flex-column flex-column-fluid' id='kt_app_page'>
          <HeaderWrapper />
          {/* begin::Wrapper */}
          <div className='app-wrapper d-flex flex-grow-1' id='kt_app_wrapper'>
            {/* begin::Wrapper container */}
            <div className='app-container container-fluid d-flex flex-grow-1'>
              <Sidebar />
              {/* begin::Main */}
              <div className='app-main d-flex flex-column flex-row-fluid' id='kt_app_main'>
                {/* Banner de suplantación: sólo visible cuando hay un colegio activo. Va ARRIBA
                    del contenido principal, dentro del área de contenido. */}
                <ImpersonationBanner />
                {/* begin::Content wrapper */}
                <div className='d-flex flex-column flex-column-fluid flex-grow-1'>
                  {outlet}
                </div>
                {/* end::Content wrapper */}
                <FooterWrapper />
              </div>
              {/* end::Main */}
            </div>
            {/* end::Wrapper container */}
          </div>
          {/* end::Wrapper */}
        </div>
        {/* end::Page */}
      </div>
      {/* end::App */}

      {/* begin:: Modals */}
      <UpgradePlanModal />
      {/* end:: Modals */}
      <ScrollTop />
    </PageDataProvider>
  )
}

export {MasterLayout}
