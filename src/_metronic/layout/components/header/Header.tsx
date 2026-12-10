import {FC, useEffect} from 'react'
import {useIntl} from 'react-intl'
import {ILayout, useLayout} from '../../core'
import {reInitMenu, withBase} from '../../../helpers'
import {getAuthorizedHeaderMenuHtml} from './_HeaderMenuContent'
import {useAuth} from '../../../../app/modules/auth'
import {useAuthz} from '../../../../app/modules/auth/core/authz'
import {useImpersonation} from '../../../../app/modules/impersonation/impersonation.store'

// KTMenu controla los desplegables del menú principal.
// i18n: el HTML se genera con intl (labels traducidos) antes de inyectarse.
// El nav se arma por modo: plataforma (superadmin sin colegio activo) o colegio (tenant o
// superadmin con un colegio activo). Al cambiar de modo se re-genera y se recablea KTMenu.
const Header: FC = () => {
  const {config} = useLayout()
  const intl = useIntl()
  const {currentUser} = useAuth()
  const auth = useAuthz()
  const {activeColegio} = useImpersonation()
  const menuHtml = withBase(getAuthorizedHeaderMenuHtml(intl, auth, {
    isTenantUser: !!currentUser && !auth.isPlatform,
    activeColegio: !!activeColegio,
  }))

  useEffect(() => {
    updateDOM(config)
  }, [config])

  // Actualiza KTMenu cuando cambian las opciones disponibles.
  useEffect(() => {
    reInitMenu()
  }, [menuHtml])

  return (
    <div
      className='menu menu-rounded menu-active-bg menu-state-primary menu-column menu-lg-row menu-title-gray-700 menu-icon-gray-500 menu-arrow-gray-500 menu-bullet-gray-500 my-5 my-lg-0 align-items-stretch fw-semibold px-2 px-lg-0'
      id='kt_app_header_menu'
      data-kt-menu='true'
      dangerouslySetInnerHTML={{__html: menuHtml}}
    />
  )
}

const updateDOM = (config: ILayout) => {
  if (config.app?.header?.default?.fixed?.desktop) {
    document.body.setAttribute('data-kt-app-header-fixed', 'true')
  }

  if (config.app?.header?.default?.fixed?.mobile) {
    document.body.setAttribute('data-kt-app-header-fixed-mobile', 'true')
  }

  if (config.app?.header?.default?.stacked) {
    document.body.setAttribute('data-kt-app-header-stacked', 'true')
  }
}

export {Header}
