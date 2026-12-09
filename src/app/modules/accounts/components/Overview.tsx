import {Link, useSearchParams} from 'react-router-dom'
import {FormattedMessage, useIntl} from 'react-intl'
import {roleLabels} from '../accountPresentation'
import {useAuth} from '../../auth'
import {StudentEnrollmentStatus} from '@/app/pages/admisiones/StudentEnrollmentStatus'
import {StudentAcademicResults} from './StudentAcademicResults'
import {StudentGroupMovement} from './StudentGroupMovement'

// Account Overview (demo46 account/overview.html): card "Profile Details" con
// los DATOS REALES del usuario autenticado (sin widgets decorativos ni datos
// hardcodeados). El botón "Editar perfil" lleva a /account/settings.
export function Overview() {
  const {currentUser} = useAuth()

  const user = currentUser
  const [params] = useSearchParams()
  const movement = params.get('movimiento')

  const intl = useIntl()
  const roleLabel = roleLabels(user, intl)

  return (
    <>
    {movement && user?.roles.includes('estudiante') &&
      <StudentGroupMovement key={movement} token={movement} student={user.id} tenant={user.tenant_channel} />}
    <div className='card mb-5 mb-xl-10' id='kt_profile_details_view'>
      {/* begin::Card header */}
      <div className='card-header cursor-pointer'>
        <div className='card-title m-0'>
          <h3 className='fw-bold m-0'>
            <FormattedMessage id='account.profileDetails' />
          </h3>
        </div>

        <Link to='/account/settings' className='btn btn-sm btn-primary align-self-center'>
          <FormattedMessage id='account.overview.editProfile' />
        </Link>
      </div>
      {/* end::Card header */}

      {/* begin::Card body */}
      <div className='card-body p-6 p-md-9'>
        <div className='row mb-7'>
          <label className='col-lg-4 fw-semibold text-muted'>
            <FormattedMessage id='common.name' />
          </label>
          <div className='col-lg-8'>
            <span className='fw-bold fs-6 text-gray-800 text-break'>{user?.name ?? '—'}</span>
          </div>
        </div>

        <div className='row mb-7'>
          <label className='col-lg-4 fw-semibold text-muted'>
            <FormattedMessage id='common.field.rol' />
          </label>
          <div className='col-lg-8'>
            <span className='fw-semibold fs-6 text-gray-800'>{roleLabel || '—'}</span>
          </div>
        </div>

        <div className='row mb-7'>
          <label className='col-lg-4 fw-semibold text-muted'>
            <FormattedMessage id='common.email' />
          </label>
          <div className='col-lg-8'>
            <span className='fw-bold fs-6 text-gray-800'>{user?.email ?? '—'}</span>
          </div>
        </div>

        <div className='row mb-7'>
          <label className='col-lg-4 fw-semibold text-muted'>
            <FormattedMessage id='account.field.contactPhone' />
          </label>
          <div className='col-lg-8'>
            <span className='fw-bold fs-6 text-gray-800'>{user?.phone || '—'}</span>
          </div>
        </div>

        <div className='row mb-0'>
          <label className='col-lg-4 fw-semibold text-muted'>
            <FormattedMessage id='account.overview.googleAccount' />
          </label>
          <div className='col-lg-8'>
            <span className='fw-bold fs-6 text-gray-800'>
              {user?.google_email ? user.google_email : '—'}
            </span>
          </div>
        </div>
      </div>
      {/* end::Card body */}
    </div>
    {user?.roles.includes('estudiante') && <StudentEnrollmentStatus />}
    {user?.roles.includes('estudiante') && user.permissions.includes('notas.ver_propias') &&
      <StudentAcademicResults key={user.id} student={user.id} tenant={user.tenant_channel} />}
    </>
  )
}
