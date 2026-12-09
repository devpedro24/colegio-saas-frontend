import {NumberInput} from '@/app/shared/components/NumberInput'
import {FC, useState, type FormEvent} from 'react'
import {createPortal} from 'react-dom'
import {Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {ApiError} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'
import {useAuthz} from '@/app/modules/auth/core/authz'
import {useImpersonation} from '@/app/modules/impersonation/impersonation.store'
import {
  useAbrirPeriodo,
  useCerrarPeriodo,
  useCreatePeriodo,
  useDeletePeriodo,
  usePeriodos,
  useReabrirPeriodo,
  useUpdatePeriodo,
} from '../anos-lectivos.api'
import type {AnoLectivo, CreatePeriodoInput, Periodo} from '../anos-lectivos.types'

const modalsRoot = document.getElementById('root-modals') || document.body

// Estado del periodo -> clase de badge (etiqueta por i18n).
const PERIODO_STATUS_CLASS: Record<string, string> = {
  planificado: 'badge badge-light-secondary',
  abierto: 'badge badge-light-success',
  cerrado: 'badge badge-light-dark',
}

const toDateInput = (value: string): string => (value ? value.slice(0, 10) : '')

interface PeriodoFormState {
  nombre: string
  orden: string
  fecha_inicio: string
  fecha_fin: string
  peso: string
}

const emptyPeriodoForm = (orden: number): PeriodoFormState => ({
  nombre: `P${orden}`,
  orden: String(orden),
  fecha_inicio: '',
  fecha_fin: '',
  peso: '',
})

const fromPeriodo = (p: Periodo): PeriodoFormState => ({
  nombre: p.nombre,
  orden: String(p.orden),
  fecha_inicio: toDateInput(p.fecha_inicio),
  fecha_fin: toDateInput(p.fecha_fin),
  peso: p.peso === null ? '' : String(p.peso),
})

type Props = {
  target?: string | null
  show: boolean
  ano: AnoLectivo | null
  onClose: () => void
}

type PeriodoTransition = 'abrir' | 'cerrar' | 'reabrir'

// Contenido interno del modal (se remonta por ano lectivo). Lista los periodos y
// permite crear/editar/eliminar uno a la vez con un formulario en linea.
const PeriodosContent: FC<{ano: AnoLectivo; target?: string | null}> = ({ano, target}) => {
  const intl = useIntl()
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({id}, values)
  const toast = useToast()

  const {data, isLoading, isError} = usePeriodos(ano.id)
  const create = useCreatePeriodo(ano.id)
  const update = useUpdatePeriodo(ano.id)
  const del = useDeletePeriodo(ano.id)
  const abrir = useAbrirPeriodo(ano.id)
  const cerrar = useCerrarPeriodo(ano.id)
  const reabrir = useReabrirPeriodo(ano.id)
  const {isPlatform, isSuperadminImpersonating, hasRole, hasPermission} = useAuthz()
  const {activeColegio} = useImpersonation()
  const canTransition =
    (hasRole('rector') && hasPermission('academico.periodos.transicionar')) ||
    isSuperadminImpersonating ||
    (isPlatform && !!activeColegio)

  const periodos = data?.data ?? []
  const periodoActual = periodos.find((periodo) => periodo.es_actual)
  const maxPeriodos = ano.num_periodos
  const opcionesPeriodo = Array.from({length: maxPeriodos}, (_, index) => ({orden: index + 1, nombre: `P${index + 1}`}))
  const siguienteOrden = opcionesPeriodo.find((p) => !periodos.some((existente) => existente.orden === p.orden))?.orden ?? 1
  const mostrarPeso = true

  const [editing, setEditing] = useState<Periodo | null>(null)
  const [form, setForm] = useState<PeriodoFormState>(emptyPeriodoForm(siguienteOrden))
  const [error, setError] = useState<ApiError | null>(null)
  const [transition, setTransition] = useState<{periodo: Periodo; action: PeriodoTransition} | null>(null)

  const fe = (field: string): string | undefined => error?.fieldError(field)
  const set = (patch: Partial<PeriodoFormState>) => setForm((prev) => ({...prev, ...patch}))
  const pending = create.isPending || update.isPending
  const transitionPending = abrir.isPending || cerrar.isPending || reabrir.isPending

  const startCreate = () => {
    setEditing(null)
    setForm(emptyPeriodoForm(siguienteOrden))
    setError(null)
  }
  const startEdit = (p: Periodo) => {
    setEditing(p)
    setForm(fromPeriodo(p))
    setError(null)
  }

  const badge = (estado: string) => ({
    className: PERIODO_STATUS_CLASS[estado] ?? 'badge badge-light-secondary',
    label: intl.formatMessage({id: `academico.periodos.estado.${estado}`}),
  })

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const input: CreatePeriodoInput = {
      nombre: form.nombre.trim() || `P${form.orden}`,
      orden: Number(form.orden) || 0,
      fecha_inicio: form.fecha_inicio,
      fecha_fin: form.fecha_fin,
      peso: mostrarPeso && form.peso.trim() !== '' ? Number(form.peso) : null,
    }

    const onError = (err: unknown) => {
      if (err instanceof ApiError) {
        setError(err)
        toast.error(Object.values(err.errors ?? {}).flat()[0] ?? err.message)
      } else {
        toast.error(t('common.toast.saveError'))
      }
    }

    if (editing) {
      update.mutate(
        {id: editing.id, input},
        {
          onSuccess: () => {
            toast.success(t('common.toast.updated'), 'updated')
            startCreate()
          },
          onError,
        }
      )
    } else {
      create.mutate(input, {
        onSuccess: () => {
          toast.success(t('common.toast.created'))
          startCreate()
        },
        onError,
      })
    }
  }

  const handleDelete = (p: Periodo) => {
    del.mutate(p.id, {
      onSuccess: () => {
        toast.success(t('common.toast.deleted'), 'deleted')
        if (editing?.id === p.id) startCreate()
      },
      onError: (err) => {
        const message =
          err instanceof ApiError ? err.message : t('common.toast.deleteError')
        toast.error(message)
      },
    })
  }

  const confirmTransition = () => {
    if (!transition || !canTransition) return
    const {periodo, action} = transition
    const mutation = action === 'abrir' ? abrir : action === 'cerrar' ? cerrar : reabrir
    mutation.mutate(periodo.id, {
      onSuccess: () => {
        toast.success(t(`academico.periodos.transition.success.${action}`, {name: periodo.nombre}))
        if (editing?.id === periodo.id) startCreate()
        setTransition(null)
      },
      onError: (err) => {
        toast.error(err instanceof ApiError ? err.message : t('common.toast.genericError'))
      },
    })
  }

  return (
    <div className='modal-body py-lg-8 px-lg-8'>
      <div className='alert alert-light-primary mb-6' role='status'>
        {periodoActual && (
          <div className='fw-bold fs-6 mb-1'>
            {t('academico.periodos.currentPeriod', {name: periodoActual.nombre})}
          </div>
        )}
        <div className='fs-7'>{t('academico.periodos.lifecycleHelp')}</div>
      </div>
      {/* Lista de periodos */}
      {isLoading && (
        <div className='d-flex justify-content-center align-items-center py-10'>
          <span className='spinner-border text-primary me-3' role='status'></span>
          <span className='text-muted fs-6'>{intl.formatMessage({id: 'common.loading'}, {name: intl.formatMessage({id: 'entity.periodo'})})}</span>
        </div>
      )}

      {isError && !isLoading && (
        <div className='alert alert-danger d-flex align-items-center my-3'>
          <i className='ki-duotone ki-information fs-2 text-danger me-3'>
            <span className='path1'></span>
            <span className='path2'></span>
            <span className='path3'></span>
          </i>
          <span>{intl.formatMessage({id: 'common.loadError'}, {name: intl.formatMessage({id: 'entity.periodo'})})}</span>
        </div>
      )}

      {!isLoading && !isError && (
        <div className='table-responsive mb-8'>
          <table className='table table-row-dashed align-middle gs-0 gy-3'>
            <thead>
              <tr className='text-start text-muted fw-bold fs-7 text-uppercase gs-0'>
                <th className='w-40px'>{t('academico.periodos.col.orden')}</th>
                <th className='min-w-150px'>{t('common.name')}</th>
                <th className='min-w-175px'>{t('academico.periodos.col.fechas')}</th>
                {mostrarPeso && <th className='min-w-75px'>{t('academico.periodos.col.peso')}</th>}
                <th className='min-w-100px'>{t('common.status')}</th>
                <th className='min-w-100px text-end'>{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className='text-gray-600 fw-semibold'>
              {periodos.map((p) => {
                const b = badge(p.estado)
                return (
                  <tr key={p.id} className={target === p.url_token ? 'table-active' : undefined}>
                    <td>{p.orden}</td>
                    <td className='text-gray-800 fw-bold'>{p.nombre}</td>
                    <td>
                      {toDateInput(p.fecha_inicio)} &rarr; {toDateInput(p.fecha_fin)}
                    </td>
                    {mostrarPeso && <td>{p.peso === null ? '—' : `${p.peso}%`}</td>}
                    <td>
                      <div className='d-flex flex-wrap gap-1'>
                        <span className={b.className}>{b.label}</span>
                        {p.es_actual && <span className='badge badge-light-primary'>{t('academico.periodos.inUse')}</span>}
                        {p.reapertura_manual && <span className='badge badge-light-warning'>{t('academico.periodos.manualReopened')}</span>}
                      </div>
                    </td>
                    <td>
                      <div className='d-flex align-items-center justify-content-end flex-wrap gap-2'>
                        {canTransition && ano.estado === 'en_curso' && (
                          p.estado === 'planificado' || p.estado === 'abierto' || p.estado === 'cerrado'
                        ) && (
                          <button
                            type='button'
                            className={`btn btn-sm ${p.estado === 'abierto' ? 'btn-light-danger' : 'btn-light-success'}`}
                            disabled={transitionPending}
                            autoFocus={target === p.url_token}
                            onClick={() => setTransition({periodo: p, action: p.estado === 'planificado' ? 'abrir' : p.estado === 'abierto' ? 'cerrar' : 'reabrir'})}
                          >
                            {t(`academico.periodos.transition.${p.estado === 'planificado' ? 'abrir' : p.estado === 'abierto' ? 'cerrar' : 'reabrir'}`)}
                          </button>
                        )}
                        <button
                          type='button'
                          className='btn btn-icon btn-light-primary btn-sm me-2'
                          title={intl.formatMessage({id: 'common.edit'}, {name: intl.formatMessage({id: 'entity.periodo'})})}
                          disabled={p.estado === 'cerrado' || ['cerrado', 'archivado'].includes(ano.estado)}
                          onClick={() => startEdit(p)}
                        >
                          <i className='ki-duotone ki-pencil fs-6'>
                            <span className='path1'></span>
                            <span className='path2'></span>
                          </i>
                        </button>
                        <button
                          type='button'
                          className='btn btn-icon btn-light-danger btn-sm'
                          title={intl.formatMessage({id: 'common.delete'}, {name: intl.formatMessage({id: 'entity.periodo'})})}
                          disabled={del.isPending || p.estado === 'cerrado' || ['cerrado', 'archivado'].includes(ano.estado)}
                          onClick={() => handleDelete(p)}
                        >
                          <i className='ki-duotone ki-trash fs-6'>
                            <span className='path1'></span>
                            <span className='path2'></span>
                            <span className='path3'></span>
                            <span className='path4'></span>
                            <span className='path5'></span>
                          </i>
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {periodos.length === 0 && (
                <tr>
                <td colSpan={mostrarPeso ? 6 : 5} className='text-center text-muted py-8'>
                    {intl.formatMessage({id: 'common.empty'}, {name: intl.formatMessage({id: 'entity.periodo'})})}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {transition && canTransition && (
        <div className={`alert ${transition.action === 'cerrar' ? 'alert-warning' : 'alert-primary'} d-flex flex-column gap-3 mb-8`} role='alert'>
          <div className='fw-bold fs-5'>{t(`academico.periodos.transition.${transition.action}`)}: {transition.periodo.nombre}</div>
          <div>{t(`academico.periodos.transition.confirm.${transition.action}`, {name: transition.periodo.nombre})}</div>
          <div className='d-flex flex-wrap gap-2 justify-content-end'>
            <button type='button' className='btn btn-sm btn-light' onClick={() => setTransition(null)} disabled={transitionPending}>
              {t('common.cancel')}
            </button>
            <button type='button' className={`btn btn-sm ${transition.action === 'cerrar' ? 'btn-danger' : 'btn-primary'}`} onClick={confirmTransition} disabled={transitionPending}>
              {transitionPending && <span className='spinner-border spinner-border-sm me-2' role='status' />}
              {t(`academico.periodos.transition.${transition.action}`)}
            </button>
          </div>
        </div>
      )}

      {/* Formulario en linea: crear / editar periodo */}
      {!['cerrado', 'archivado'].includes(ano.estado) && <>
      <div className='separator separator-dashed mb-6'></div>
      <h4 className='fw-bold mb-4'>
        {editing ? t('academico.periodos.formTitleEdit') : t('academico.periodos.new')}
      </h4>
      <form onSubmit={handleSubmit}>
        <div className='row'>
          <div className={mostrarPeso ? 'col-md-6 fv-row mb-5' : 'col-md-12 fv-row mb-5'}>
            <label className='required fs-7 fw-semibold mb-2'>
              {t('academico.periodos.field.nombre')}
            </label>
            <select
              className={`form-select form-select-solid ${fe('nombre') ? 'is-invalid' : ''}`}
              style={{cursor: 'pointer'}}
              value={form.orden}
              onChange={(e) => {
                const orden = Number(e.target.value)
                set({orden: e.target.value, nombre: `P${orden}`})
              }}
            >
              {opcionesPeriodo.map((opcion) => {
                const ocupada = periodos.some((p) => p.orden === opcion.orden && p.id !== editing?.id)
                return (
                  <option
                    key={opcion.orden}
                    value={opcion.orden}
                    disabled={ocupada}
                    style={{cursor: ocupada ? 'not-allowed' : 'pointer'}}
                  >
                    {ocupada
                      ? t('academico.periodos.option.created', {name: opcion.nombre})
                      : opcion.nombre}
                  </option>
                )
              })}
            </select>
            <input aria-label={t('academico.periodos.field.nombre')} className='form-control mt-3' maxLength={120} required value={form.nombre} onChange={e => set({nombre: e.target.value})} />
            <div className='form-text'>{t('academico.periodos.option.help')}</div>
            {fe('nombre') && <div className='invalid-feedback'>{fe('nombre')}</div>}
          </div>
          {mostrarPeso && <div className='col-md-6 fv-row mb-5'>
            <label className='fs-7 fw-semibold mb-2'>{t('academico.periodos.field.peso')}</label>
            <NumberInput
              type='number'
              min={0}
              max={100}
              step='0.01'
              className={`form-control form-control-solid ${fe('peso') ? 'is-invalid' : ''}`}
              value={form.peso}
              onChange={(e) => set({peso: e.target.value})}
            />
            {fe('peso') && <div className='invalid-feedback'>{fe('peso')}</div>}
          </div>}
          <div className='col-md-6 fv-row mb-5'>
            <label className='required fs-7 fw-semibold mb-2'>
              {t('academico.periodos.field.fechaInicio')}
            </label>
            <input
              type='date'
              className={`form-control form-control-solid ${fe('fecha_inicio') ? 'is-invalid' : ''}`}
              min={toDateInput(ano.fecha_inicio)}
              max={toDateInput(ano.fecha_fin)}
              value={form.fecha_inicio}
              onChange={(e) => set({fecha_inicio: e.target.value})}
            />
            {fe('fecha_inicio') && <div className='invalid-feedback'>{fe('fecha_inicio')}</div>}
          </div>
          <div className='col-md-6 fv-row mb-5'>
            <label className='required fs-7 fw-semibold mb-2'>
              {t('academico.periodos.field.fechaFin')}
            </label>
            <input
              type='date'
              className={`form-control form-control-solid ${fe('fecha_fin') ? 'is-invalid' : ''}`}
              min={toDateInput(ano.fecha_inicio)}
              max={toDateInput(ano.fecha_fin)}
              value={form.fecha_fin}
              onChange={(e) => set({fecha_fin: e.target.value})}
            />
            {fe('fecha_fin') && <div className='invalid-feedback'>{fe('fecha_fin')}</div>}
          </div>
        </div>
        <div className='d-flex justify-content-end gap-3'>
          {editing && (
            <button type='button' className='btn btn-light' onClick={startCreate}>
              {t('common.cancel')}
            </button>
          )}
          <button type='submit' className='btn btn-primary' disabled={pending}>
            {pending ? (
              <span className='indicator-progress d-block'>
                {t('common.pleaseWait')}
                <span className='spinner-border spinner-border-sm align-middle ms-2'></span>
              </span>
            ) : (
              editing
                ? t('common.save', {name: t('entity.periodo')})
                : t('academico.periodos.create')
            )}
          </button>
        </div>
      </form>
      </>}
    </div>
  )
}

// Modal "Periodos" del ano lectivo seleccionado.
const PeriodosDialog: FC<Props> = ({show, ano, target, onClose}) => {
  const intl = useIntl()
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({id}, values)
  return createPortal(
    <Modal
      id='kt_modal_periodos'
      tabIndex={-1}
      aria-hidden='true'
      dialogClassName='modal-dialog modal-dialog-centered mw-750px'
      show={show}
      onHide={onClose}
      backdrop={true}
    >
      <div className='modal-header'>
        <div className='d-flex flex-column'>
          <h2 className='fw-bold'>{t('academico.periodos.title')}</h2>
          {ano && (
            <span className='text-muted fs-7'>
              {t('academico.periodos.subtitle', {name: ano.nombre})}
            </span>
          )}
        </div>
        <div className='btn btn-sm btn-icon btn-active-color-primary' onClick={onClose}>
          <i className='ki-duotone ki-cross fs-1'>
            <span className='path1'></span>
            <span className='path2'></span>
          </i>
        </div>
      </div>

      {ano && show && <PeriodosContent key={ano.id} ano={ano} target={target} />}
    </Modal>,
    modalsRoot
  )
}

export {PeriodosDialog}
