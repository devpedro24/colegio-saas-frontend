import {FC, useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {useIntl} from 'react-intl'
import {useAuthz} from '@/app/modules/auth/core/authz'
import {useImpersonation} from '@/app/modules/impersonation/impersonation.store'
import {PageLink, PageTitle} from '../../../../_metronic/layout/core'
import {Content} from '../../../../_metronic/layout/components/content'
import {Modal} from 'react-bootstrap'
import {useMutation, useQueryClient} from '@tanstack/react-query'
import {api, ApiError} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'
import {useAnosLectivos, useDeleteAnoLectivo, useIniciarAnoLectivo} from './anos-lectivos.api'
import type {AnoLectivo} from './anos-lectivos.types'
import {AnoLectivoFormDialog} from './components/AnoLectivoFormDialog'
import {CerrarAnoLectivoDialog} from './components/CerrarAnoLectivoDialog'
import {ReabrirAnoLectivoDialog} from './components/ReabrirAnoLectivoDialog'
import {PeriodosDialog} from './components/PeriodosDialog'
import {DeleteConfirmDialog} from '../estructura/components/DeleteConfirmDialog'
import {DuplicarAnoLectivoDialog} from './components/DuplicarAnoLectivoDialog'
import {CopiarConfiguracionDialog} from './components/CopiarConfiguracionDialog'
import {PromocionesDialog} from './components/PromocionesDialog'

// Estado del ano lectivo -> clase de badge (etiqueta por i18n).
const STATUS_CLASS: Record<string, string> = {
  planificado: 'badge badge-light-secondary',
  en_curso: 'badge badge-light-success',
  cerrado: 'badge badge-light-dark',
  archivado: 'badge badge-light',
}

const toDate = (value: string): string => (value ? value.slice(0, 10) : '')

const AnosLectivosPage: FC = () => {
  const intl = useIntl()

  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({id}, values)

  const breadcrumbs: Array<PageLink> = [
    {
      title: t('academico.title'),
      path: '/academico/anos-lectivos',
      isSeparator: false,
      isActive: false,
    },
  ]

  const [formAno, setFormAno] = useState<AnoLectivo | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [cerrando, setCerrando] = useState<AnoLectivo | null>(null)
  const [reabriendo, setReabriendo] = useState<AnoLectivo | null>(null)
  const [params, setParams] = useSearchParams()
  const setPeriodosAno = (year: AnoLectivo | null) => setParams(current => {
    const next = new URLSearchParams(current)
    next.delete('periodo')
    if (year) next.set('periodos', year.url_token)
    else next.delete('periodos')
    return next
  })
  const [eliminando, setEliminando] = useState<AnoLectivo | null>(null)
  const [duplicando, setDuplicando] = useState<AnoLectivo | null>(null)
  const [copiando, setCopiando] = useState<AnoLectivo | null>(null)
  const [promocionesAno, setPromocionesAno] = useState<AnoLectivo | null>(null)

  const toast = useToast()
  const {data, isLoading, isError} = useAnosLectivos()
  const client = useQueryClient()
  const spanish = intl.locale.startsWith('es')
  const [accessYear, setAccessYear] = useState<AnoLectivo | null>(null)
  const [reason, setReason] = useState('')
  const accessTitle = (enabled: boolean) => enabled ? (spanish ? 'Suspender acceso a clases' : 'Suspend class access')
    : (spanish ? 'Habilitar clases' : 'Enable classes')
  const access = useMutation({
    mutationFn: (year: AnoLectivo) => api.put(`/anos-lectivos/${year.url_token}/acceso-estudiantil?opaque=1`,
      {habilitado: !year.acceso_estudiantil, motivo: reason.trim()}),
    onSuccess: () => {
      for (const key of ['anos-lectivos', 'aula', 'ingreso']) void client.invalidateQueries({queryKey: [key]})
      setAccessYear(null)
      toast.success(spanish ? 'Acceso a clases actualizado.' : 'Class access updated.')
    },
    onError: (error: Error) => toast.error(error.message),
  })
  const iniciar = useIniciarAnoLectivo()
  const eliminar = useDeleteAnoLectivo()
  const {isPlatform, isSuperadminImpersonating, hasRole, hasPermission} = useAuthz()
  const {activeColegio} = useImpersonation()
  const canTransitionYear =
    (hasRole('rector') && hasPermission('academico.anos.transicionar')) ||
    isSuperadminImpersonating ||
    (isPlatform && !!activeColegio)

  const list = data?.data ?? []
  const periodosAno = list.find(year => year.url_token === params.get('periodos')) ?? null

  const statusBadge = (estado: string) => ({
    className: STATUS_CLASS[estado] ?? 'badge badge-light-secondary',
    label: intl.formatMessage({id: `academico.anos.estado.${estado}`}),
  })

  const onIniciar = (ano: AnoLectivo) => {
    iniciar.mutate(ano.id, {
      onSuccess: () => toast.success(t('academico.anos.toast.iniciado', {name: ano.nombre})),
      onError: (err) => {
        const message =
          err instanceof ApiError ? err.message : t('common.toast.genericError')
        toast.error(message)
      },
    })
  }

  const openEdit = (ano: AnoLectivo) => {
    setFormAno(ano)
    setShowCreate(true)
  }
  const openCreate = () => {
    setFormAno(null)
    setShowCreate(true)
  }
  const closeForm = () => {
    setShowCreate(false)
    setFormAno(null)
  }

  const onEliminar = () => {
    if (!eliminando) return

    eliminar.mutate(eliminando.id, {
      onSuccess: () => {
        toast.success(t('common.toast.deleted'), 'deleted')
        setEliminando(null)
      },
      onError: (err) => {
        const message = err instanceof ApiError ? err.message : t('common.toast.deleteError')
        toast.error(message)
      },
    })
  }

  return (
    <>
      <PageTitle breadcrumbs={breadcrumbs}>{t('academico.anos.title')}</PageTitle>
      <Content>
        <div className='card'>
          <div className='card-header border-0 pt-6'>
            <div className='card-title flex-column align-items-start'>
              <h3 className='fw-bold mb-1'>{t('academico.anos.title')}</h3>
              <span className='text-muted fs-7'>{t('academico.anos.subtitle')}</span>
            </div>
            <div className='card-toolbar'>
              <button type='button' className='btn btn-primary' onClick={openCreate}>
                <i className='ki-duotone ki-plus fs-2'></i>
                {t('academico.anos.new')}
              </button>
            </div>
          </div>

          <div className='card-body py-4'>
            {isLoading && (
              <div className='d-flex justify-content-center align-items-center py-15'>
                <span className='spinner-border text-primary me-3' role='status'></span>
                <span className='text-muted fs-6'>{intl.formatMessage({id: 'common.loading'}, {name: intl.formatMessage({id: 'entity.anoLectivo'})})}</span>
              </div>
            )}

            {isError && !isLoading && (
              <div className='alert alert-danger d-flex align-items-center my-5'>
                <i className='ki-duotone ki-information fs-2 text-danger me-3'>
                  <span className='path1'></span>
                  <span className='path2'></span>
                  <span className='path3'></span>
                </i>
                <span>{intl.formatMessage({id: 'common.loadError'}, {name: intl.formatMessage({id: 'entity.anoLectivo'})})}</span>
              </div>
            )}

            {!isLoading && !isError && (
              <div className='table-responsive'>
                <table className='table table-row-dashed align-middle gs-0 gy-4'>
                  <thead>
                    <tr className='text-start text-muted fw-bold fs-7 text-uppercase gs-0'>
                      <th className='min-w-150px'>{t('common.name')}</th>
                      <th className='min-w-150px'>{t('academico.anos.col.calendario')}</th>
                      <th className='min-w-200px'>{t('academico.anos.col.fechas')}</th>
                      <th className='min-w-100px'>{t('academico.anos.col.periodos')}</th>
                      <th className='min-w-125px'>{t('common.status')}</th>
                      <th className='min-w-250px text-end'>{t('common.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className='text-gray-600 fw-semibold'>
                    {list.map((a) => {
                      const status = statusBadge(a.estado)
                      const rowIniciando = iniciar.isPending && iniciar.variables === a.id
                      return (
                        <tr key={a.id}>
                          <td>
                            <span className='text-gray-800 fw-bold'>{a.nombre}</span>
                          </td>
                          <td>
                            <span className='text-gray-700'>
                              {t(`academico.anos.calendario.${a.tipo_calendario}`)}
                            </span>
                          </td>
                          <td>
                            <span className='text-gray-700'>
                              {toDate(a.fecha_inicio)} &rarr; {toDate(a.fecha_fin)}
                            </span>
                          </td>
                          <td>
                            <span className='text-gray-700'>
                              {t('academico.anos.periodosCount', {count: a.num_periodos})}
                            </span>
                            {a.periodo_sumatorio && (
                              <span className='badge badge-light-info ms-2'>{t('academico.anos.sumatorio')}</span>
                            )}
                          </td>
                          <td>
                            <span className={status.className}>{status.label}</span>
                          </td>
                          <td>
                            <div className='d-flex align-items-center justify-content-end flex-shrink-0 gap-2'>
                              <button type='button' className='btn btn-light-primary btn-sm' onClick={() => setDuplicando(a)}>
                                {t('academico.anos.duplicate.action')}
                              </button>
                              {!['cerrado', 'archivado'].includes(a.estado) && list.length > 1 && (
                                <button type='button' className='btn btn-light-info btn-sm' onClick={() => setCopiando(a)}>
                                  {t('academico.anos.copyLater.action')}
                                </button>
                              )}
                              <button
                                type='button'
                                className='btn btn-light btn-sm'
                                onClick={() => setPeriodosAno(a)}
                              >
                                <i className='ki-duotone ki-calendar-8 fs-6 me-1'>
                                  <span className='path1'></span>
                                  <span className='path2'></span>
                                  <span className='path3'></span>
                                  <span className='path4'></span>
                                  <span className='path5'></span>
                                  <span className='path6'></span>
                                </i>
                                {t('academico.anos.periodosBtn')}
                              </button>
                              {!['cerrado', 'archivado'].includes(a.estado) && (
                                <button
                                  type='button'
                                  className='btn btn-icon btn-light-primary btn-sm'
                                  title={intl.formatMessage({id: 'common.edit'}, {name: intl.formatMessage({id: 'entity.anoLectivo'})})}
                                  onClick={() => openEdit(a)}
                                >
                                  <i className='ki-duotone ki-pencil fs-5'>
                                    <span className='path1'></span>
                                    <span className='path2'></span>
                                  </i>
                                </button>
                              )}
                              {(isSuperadminImpersonating || (isPlatform && !!activeColegio)) && (
                                <button
                                  type='button'
                                  className='btn btn-icon btn-light-danger btn-sm'
                                  title={t('common.delete', {name: t('entity.anoLectivo')})}
                                  onClick={() => setEliminando(a)}
                                >
                                  <i className='ki-duotone ki-trash fs-5'>
                                    <span className='path1'></span>
                                    <span className='path2'></span>
                                    <span className='path3'></span>
                                    <span className='path4'></span>
                                    <span className='path5'></span>
                                  </i>
                                </button>
                              )}
                              {canTransitionYear && a.estado === 'planificado' && (
                                <button
                                  type='button'
                                  className='btn btn-light-success btn-sm'
                                  disabled={rowIniciando}
                                  onClick={() => onIniciar(a)}
                                >
                                  {rowIniciando ? (
                                    <span className='spinner-border spinner-border-sm align-middle'></span>
                                  ) : (
                                    t('academico.anos.iniciar')
                                  )}
                                </button>
                              )}
                              {(hasPermission('academico.anos.gestionar') || isSuperadminImpersonating || (isPlatform && activeColegio)) && ['planificado', 'en_curso'].includes(a.estado) && (
                                <button type='button' className='btn btn-light-info btn-sm' onClick={() => {setReason(''); setAccessYear(a)}}>
                                  {accessTitle(a.acceso_estudiantil)}
                                </button>
                              )}
                              {canTransitionYear && a.estado === 'en_curso' && (
                                <button type='button' className='btn btn-light-primary btn-sm'
                                  onClick={() => setPromocionesAno(a)}>
                                  {t('academico.promocion.action')}
                                </button>
                              )}
                              {canTransitionYear && a.estado === 'en_curso' && (
                                <button
                                  type='button'
                                  className='btn btn-light-danger btn-sm'
                                  onClick={() => setCerrando(a)}
                                >
                                  {t('common.close')}
                                </button>
                              )}
                              {(isSuperadminImpersonating || (isPlatform && !!activeColegio)) && a.estado === 'cerrado' && (
                                <button
                                  type='button'
                                  className='btn btn-light-primary btn-sm'
                                  onClick={() => setReabriendo(a)}
                                >
                                  <i className='ki-duotone ki-arrows-circle fs-5 me-1'>
                                    <span className='path1'></span>
                                    <span className='path2'></span>
                                  </i>
                                  {t('academico.anos.reabrir.confirm')}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {list.length === 0 && (
                      <tr>
                        <td colSpan={6} className='text-center text-muted py-10'>
                          {intl.formatMessage({id: 'common.empty'}, {name: intl.formatMessage({id: 'entity.anoLectivo'})})}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Content>

      <Modal show={!!accessYear} onHide={() => {if (!access.isPending) setAccessYear(null)}} centered aria-labelledby='year-access-title'>
        <form onSubmit={event => {event.preventDefault(); if (accessYear && reason.trim().length >= 5) access.mutate(accessYear)}}>
          <Modal.Header closeButton><Modal.Title id='year-access-title'>{accessTitle(!!accessYear?.acceso_estudiantil)} · {accessYear?.nombre}</Modal.Title></Modal.Header>
          <Modal.Body>
            <p>{spanish ? 'Este cambio afecta el acceso de estudiantes con grupo confirmado en este año lectivo.' : 'This affects access for students with a confirmed group in this school year.'}</p>
            <label htmlFor='class-access-reason' className='form-label'>{spanish ? 'Motivo' : 'Reason'}</label>
            <textarea id='class-access-reason' className='form-control' required minLength={5} maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} />
          </Modal.Body>
          <Modal.Footer><button type='button' className='btn btn-light' disabled={access.isPending} onClick={() => setAccessYear(null)}>{t('common.cancel')}</button>
            <button className='btn btn-primary' disabled={access.isPending || reason.trim().length < 5}>{t('common.save')}</button>
          </Modal.Footer>
        </form>
      </Modal>
      <AnoLectivoFormDialog show={showCreate} ano={formAno} onClose={closeForm} />
      <DuplicarAnoLectivoDialog source={duplicando} onClose={() => setDuplicando(null)} />
      <CopiarConfiguracionDialog target={copiando} years={list} onClose={() => setCopiando(null)} />
      <PromocionesDialog ano={promocionesAno} onClose={() => setPromocionesAno(null)} />
      <CerrarAnoLectivoDialog
        show={cerrando !== null}
        ano={cerrando}
        onClose={() => setCerrando(null)}
      />
      <PeriodosDialog
        show={periodosAno !== null}
        ano={periodosAno}
        target={params.get('periodo')}
        onClose={() => setPeriodosAno(null)}
      />
      <ReabrirAnoLectivoDialog
        show={reabriendo !== null}
        ano={reabriendo}
        onClose={() => setReabriendo(null)}
      />
      <DeleteConfirmDialog
        show={eliminando !== null}
        title={t('common.delete', {name: t('entity.anoLectivo')})}
        text={eliminando ? t('academico.anos.deleteConfirm', {name: eliminando.nombre}) : ''}
        pending={eliminar.isPending}
        onConfirm={onEliminar}
        onClose={() => setEliminando(null)}
      />
    </>
  )
}

export default AnosLectivosPage
