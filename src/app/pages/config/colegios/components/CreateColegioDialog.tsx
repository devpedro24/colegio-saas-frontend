import {hosts} from '@/lib/subdomain'
import '../../planes/commercial.scss'
import SubscriptionConfigurator from '../../planes/components/SubscriptionConfigurator'
import type {SubscriptionInput} from '../../planes/planes.types'
import {FC, useState, type FormEvent} from 'react'
import {createPortal} from 'react-dom'
import {Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {ApiError} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'
import {useCreateColegio, useSchoolGeography, useSubdomainAvailability} from '../colegios.api'
import type {CreateColegioResponse, SchoolLocation} from '../colegios.types'
import {SchoolLocationFields} from './SchoolLocationFields'
import {usePlanes} from '../../planes/planes.api'

// Los modales se montan en #root-modals (fallback a body). Portal => quedan fuera del
// arbol del card y sobre el backdrop.
const modalsRoot = document.getElementById('root-modals') || document.body

type Props = {
  show: boolean
  onClose: () => void
}

interface FormState {
  name: string
  legal_name: string
  nit: string
  rector_name: string
  rector_email: string
  plan: string
}

const EMPTY: FormState = {
  name: '',
  legal_name: '',
  nit: '',
  rector_name: '',
  rector_email: '',
  plan: '',
}

/** Deriva un subdominio (slug) a partir del nombre. */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
}

function withLocation(base: string, suffix: string) {
  const ending = slugify(suffix).slice(0, 50).replace(/-+$/, '')
  if (!base || !ending) return ''
  return base.slice(0, 62 - ending.length).replace(/-+$/, '') + '-' + ending
}

// Modal "Nuevo colegio". Submit real: POST /colegios -> muestra la contrasena
// temporal del rector (una sola vez) e invalida la lista.
const CreateColegioDialog: FC<Props> = ({show, onClose}) => {
  const intl = useIntl()
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({id}, values)
  const toast = useToast()
  const create = useCreateColegio()
  // Planes reales de la BD (el backend valida plan con exists:plans,key).
  const {data: planesData} = usePlanes()
  const planOptions = (planesData?.data ?? []).filter((p) => p.is_active)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [location, setLocation] = useState<SchoolLocation>({})
  const [mode, setMode] = useState<'name' | 'city' | 'department' | 'both' | 'custom'>('name')
  const [custom, setCustom] = useState('')
  const geography = useSchoolGeography(show)
  const departments = geography.data?.data ?? []
  const department = departments.find(d => d.codigo === location.departamento)
  const city = department?.municipios.find(m => m.codigo === location.municipio)
  const base = slugify(form.name).slice(0, 63).replace(/-+$/, '')
  const candidates = {
    name: base,
    city: withLocation(base, city?.nombre ?? ''),
    department: withLocation(base, department?.nombre ?? ''),
    both: city && department ? withLocation(base, city.nombre + '-' + department.nombre) : '',
    custom: custom.replace(/-+$/, ''),
  }
  const slug = candidates[mode] || (mode === 'custom' ? '' : base)
  const {occupied, refresh} = useSubdomainAvailability(Object.values(candidates), show)
  const [subscription, setSubscription] = useState<SubscriptionInput>({students: 30, sites: 1, addons: []})
  const [error, setError] = useState<ApiError | null>(null)
  const [created, setCreated] = useState<{data: CreateColegioResponse; rectorEmail: string} | null>(
    null
  )

  const fe = (field: string): string | undefined => error?.fieldError(field)

  const reset = () => {
    setForm(EMPTY)
    setLocation({})
    setMode('name')
    setCustom('')
    setSubscription({students: 30, sites: 1, addons: []})
    setError(null)
    setCreated(null)
    create.reset()
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const set = (patch: Partial<FormState>) => setForm((prev) => ({...prev, ...patch}))

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!slug || occupied?.includes(slug) || create.isPending) return
    setError(null)
    create.mutate(
      {
        name: form.name,
        slug,
        ...location,
        rector_email: form.rector_email,
        rector_name: form.rector_name.trim() || undefined,
        legal_name: form.legal_name.trim() || null,
        nit: form.nit.trim() || null,
        plan: form.plan === 'personalizado' ? 'estandar' : form.plan,
        subscription,
      },
      {
        onSuccess: (data) => {
          setCreated({data, rectorEmail: form.rector_email})
          toast.success(t('common.toast.created', {name: data.colegio.name}))
        },
        onError: (err) => {
          void refresh()
          if (err instanceof ApiError) {
            setError(err)
            if (!err.errors) toast.error(err.message)
          } else {
            toast.error(t('common.toast.genericError'))
          }
        },
      }
    )
  }

  return createPortal(
    <Modal
      id='kt_modal_create_colegio'
      tabIndex={-1}
      aria-hidden='true'
      dialogClassName='modal-dialog modal-dialog-centered mw-650px school-contract-dialog'
      scrollable
      show={show}
      onHide={handleClose}
      backdrop={true}
    >
      <div className='modal-header'>
        <h2 className='fw-bold'>{created ? t('colegios.created.title') : t('colegios.new')}</h2>
        <div className='btn btn-sm btn-icon btn-active-color-primary' onClick={handleClose}>
          <i className='ki-duotone ki-cross fs-1'>
            <span className='path1'></span>
            <span className='path2'></span>
          </i>
        </div>
      </div>

      {created ? (
        // ----- Pantalla de exito: credenciales del rector (se muestran una vez) -----
        <>
          <div className='modal-body py-lg-10 px-lg-10'>
            <div className='text-muted fs-7 mb-5'>{t('colegios.create.credentialsHelp')}</div>
            <div className='mb-3'>
              <span className='text-muted'>{t('colegios.f.school')} </span>
              <span className='fw-bold text-gray-800'>{created.data.colegio.name}</span>
            </div>
            <div className='mb-3'>
              <span className='text-muted'>{t('colegios.f.access')} </span>
              <span className='fw-bold text-gray-800'>{created.data.colegio.subdomain}</span>
            </div>
            <div className='mb-3'>
              <span className='text-muted'>{t('colegios.f.rector')} </span>
              <span className='fw-bold text-gray-800'>{created.rectorEmail}</span>
            </div>
            <div>
              <span className='text-muted'>{t('colegios.f.tempPassword')}</span>
              <div className='mt-2 rounded bg-light-primary text-primary font-monospace fs-4 fw-bold px-4 py-3 text-center'>
                {created.data.rector_password}
              </div>
            </div>
          </div>
          <div className='modal-footer'>
            <button type='button' className='btn btn-light' onClick={reset}>
              {t('colegios.createAnother')}
            </button>
            <button type='button' className='btn btn-primary' onClick={handleClose}>
              {t('common.close')}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={handleSubmit} className='school-contract-form'>
          <div className='modal-body py-lg-10 px-lg-10'>
            {/* Nombre */}
            <div className='fv-row mb-7'>
              <label className='required fs-6 fw-semibold mb-2'>{t('colegios.field.name')}</label>
              <input
                type='text'
                className={`form-control form-control-solid ${fe('name') ? 'is-invalid' : ''}`}
                placeholder={t('colegios.field.namePh')}
                value={form.name}
                required
                onChange={(e) => set({name: e.target.value})}
              />
              {fe('name') && <div className='invalid-feedback'>{fe('name')}</div>}
            </div>

            {/* Subdominio */}
            <SchoolLocationFields departments={departments} value={location} onChange={setLocation} fieldError={fe} />
            <div className='fv-row mb-7'>
              <label className='required fs-6 fw-semibold mb-2'>{t('common.subdomain')}</label>
              <div className='input-group'>
                <input
                  type='text'
                  className={`form-control form-control-solid ${fe('slug') ? 'is-invalid' : ''}`}
                  placeholder={t('colegios.field.subdomainPh')}
                  aria-label={t('common.subdomain')}
                  value={mode === 'custom' ? custom : slug}
                  readOnly={mode !== 'custom'}
                  maxLength={63}
                  onChange={e => {setCustom(slugify(e.target.value).slice(0, 63)); setError(null)}}
                />
                <span className='input-group-text'>.{hosts.publicHost}</span>
              </div>
              {fe('slug') && <div className='text-danger fs-7 mt-1'>{fe('slug')}</div>}
              {occupied?.includes(slug) && <div className='text-danger mt-2' role='status'>{t('colegios.field.subdomainTaken')}</div>}
              <div className='d-flex flex-wrap gap-2 mt-3'>
                {(['name', 'city', 'department', 'both'] as const).map((option, index, options) => {
                  const alternative = candidates[option]
                  if (!alternative || alternative === slug || occupied?.includes(alternative)
                    || options.slice(0, index).some(key => candidates[key] === alternative)) return null
                  if (mode === 'name' && !occupied?.includes(base)) return null
                  return <button type='button' key={option} className='btn btn-sm btn-light-primary'
                    onClick={() => {setMode(option); setError(null)}}>{t('colegios.field.useSlug', {slug: alternative})}</button>
                })}
                {mode !== 'custom' && <button type='button' className='btn btn-sm btn-light'
                  onClick={() => {setCustom(slug); setMode('custom'); setError(null)}}>{t('colegios.field.customSlug')}</button>}
              </div>
            </div>

            {/* Razon social + NIT (opcionales) */}
            <div className='row'>
              <div className='col-md-6 fv-row mb-7'>
                <label className='fs-6 fw-semibold mb-2'>
                  {t('colegios.field.legalName')}{' '}
                  <span className='text-muted fw-normal'>({t('common.optional')})</span>
                </label>
                <input
                  type='text'
                  className={`form-control form-control-solid ${fe('legal_name') ? 'is-invalid' : ''}`}
                  placeholder={t('colegios.field.legalNamePh')}
                  value={form.legal_name}
                  onChange={(e) => set({legal_name: e.target.value})}
                />
                {fe('legal_name') && <div className='invalid-feedback'>{fe('legal_name')}</div>}
              </div>
              <div className='col-md-6 fv-row mb-7'>
                <label className='fs-6 fw-semibold mb-2'>
                  {t('common.field.nit')}{' '}
                  <span className='text-muted fw-normal'>({t('common.optional')})</span>
                </label>
                <input
                  type='text'
                  className={`form-control form-control-solid ${fe('nit') ? 'is-invalid' : ''}`}
                  placeholder={t('common.ph.nit')}
                  value={form.nit}
                  onChange={(e) => set({nit: e.target.value})}
                />
                {fe('nit') && <div className='invalid-feedback'>{fe('nit')}</div>}
              </div>
            </div>

            {/* Plan */}
            <div className='fv-row mb-7'>
              <label className='required fs-6 fw-semibold mb-2'>{t('colegios.field.plan')}</label>
              <select
                className={`form-select form-select-solid ${fe('plan') ? 'is-invalid' : ''}`}
                value={form.plan}
                onChange={(e) => {set({plan: e.target.value}); setSubscription({...subscription, addons: [], customized: e.target.value === 'personalizado', pricing_override: null})}}
              >
                <option value='' disabled>
                  {t('colegios.field.selectPlan')}
                </option>
                {planOptions.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name}
                  </option>
                ))}
              <option value='personalizado'>{t('header.upgrade.custom')}</option>
              </select>
              {fe('plan') && <div className='invalid-feedback'>{fe('plan')}</div>}
            </div>

            {form.plan && <SubscriptionConfigurator planKey={form.plan === 'personalizado' ? 'estandar' : form.plan} value={subscription} onChange={setSubscription} />}
            {/* Rector */}
            <div className='row'>
              <div className='col-md-6 fv-row mb-7'>
                <label className='required fs-6 fw-semibold mb-2'>{t('colegios.field.rectorName')}</label>
                <input
                  type='text'
                  className={`form-control form-control-solid ${fe('rector_name') ? 'is-invalid' : ''}`}
                  placeholder={t('colegios.field.rectorNamePh')}
                  value={form.rector_name}
                  onChange={(e) => set({rector_name: e.target.value})}
                />
                {fe('rector_name') && <div className='invalid-feedback'>{fe('rector_name')}</div>}
              </div>
              <div className='col-md-6 fv-row mb-7'>
                <label className='required fs-6 fw-semibold mb-2'>{t('colegios.field.rectorEmail')}</label>
                <input
                  type='email'
                  className={`form-control form-control-solid ${fe('rector_email') ? 'is-invalid' : ''}`}
                  placeholder={t('colegios.field.rectorEmailPh')}
                  value={form.rector_email}
                  onChange={(e) => set({rector_email: e.target.value})}
                />
                {fe('rector_email') && (
                  <div className='invalid-feedback'>{fe('rector_email')}</div>
                )}
              </div>
            </div>
          </div>

          <div className='modal-footer'>
            <button type='button' className='btn btn-light' onClick={handleClose}>
              {t('common.cancel')}
            </button>
            <button type='submit' className='btn btn-primary' disabled={create.isPending || !slug || occupied?.includes(slug)}>
              {create.isPending ? (
                <span className='indicator-progress d-block'>
                  {t('common.pleaseWait')}
                  <span className='spinner-border spinner-border-sm align-middle ms-2'></span>
                </span>
              ) : (
                intl.formatMessage({id: 'create.school'}, {name: intl.formatMessage({id: 'entity.colegio'})})
              )}
            </button>
          </div>
        </form>
      )}
    </Modal>,
    modalsRoot
  )
}

export {CreateColegioDialog}
