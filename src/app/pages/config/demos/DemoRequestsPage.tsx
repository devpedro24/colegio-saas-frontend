import {Link, Navigate, useSearchParams} from 'react-router-dom'
import {useEffect, useState} from 'react'
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query'
import {useIntl} from 'react-intl'
import {Content} from '@/_metronic/layout/components/content'
import {PageTitle} from '@/_metronic/layout/core'
import {api} from '@/lib/api/client'
import {useToast} from '@/lib/ui/toast'

type DemoRequest = {
  url_token: string
  created_at: string
  colegio: string
  nombre: string
  cargo: string
  correo: string
  celular: string
  estudiantes: number
  reviewed_at: string | null
}
type Inbox = {data: DemoRequest[]; current_page: number; last_page: number}
const endpoint = '/platform/solicitudes-demo'
const inboxKey = ['platform-demo-requests']
const searchDelayMs = 350
const filters = ['pendientes', 'revisadas', 'todas'] as const
type InboxFilter = typeof filters[number]

function inboxSearch(filter: InboxFilter, term: string, page = 1) {
  const params = new URLSearchParams({estado: filter})
  if (term) params.set('buscar', term)
  if (page > 1) params.set('page', String(page))
  return '?' + params
}

export default function DemoRequestsPage() {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  const [params, setParams] = useSearchParams()
  const filter = filters.find(option => option === params.get('estado')) ?? 'todas'
  const term = (params.get('buscar') ?? '').trim()
  const [draft, setDraft] = useState(term)
  useEffect(() => {
    setDraft(current => current.trim() === term ? current : term)
  }, [term])
  useEffect(() => {
    const nextTerm = draft.trim()
    if (nextTerm === term) return
    const timer = window.setTimeout(() => {
      setParams(inboxSearch(filter, nextTerm), {replace: true})
    }, searchDelayMs)
    return () => window.clearTimeout(timer)
  }, [draft, filter, term, setParams])
  const requestedPage = Number(params.get('page'))
  const page = Number.isInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1_000_000 ? requestedPage : 1
  const client = useQueryClient()
  const toast = useToast()
  const inbox = useQuery({
    queryKey: [...inboxKey, filter, term, page],
    queryFn: () => api.get<Inbox>(endpoint + inboxSearch(filter, term, page)),
  })
  const review = useMutation({
    mutationFn: (token: string) => api.patch(`${endpoint}/${encodeURIComponent(token)}/revisada`, {}, {notifyLocalChange: false}),
    onSuccess: () => Promise.all([
      client.invalidateQueries({queryKey: inboxKey}),
      client.invalidateQueries({queryKey: ['platform-dashboard']}),
    ]),
    onError: error => toast.error(error.message),
  })
  const date = (value: string) => intl.formatDate(value, {dateStyle: 'short', timeStyle: 'short'})
  const title = t('demoRequests.title')
  if (inbox.isSuccess && !inbox.isFetching && page > inbox.data.last_page) {
    return <Navigate to={{search: inboxSearch(filter, term, inbox.data.last_page)}} replace />
  }

  return <>
    <PageTitle>{title}</PageTitle>
    <Content>
      <section className='card'>
        <div className='card-header align-items-center'>
          <h2 className='card-title'>{title}</h2>
          <button className='btn btn-sm btn-light-primary' disabled={inbox.isFetching} onClick={() => void inbox.refetch()}>
            {t('demoRequests.refresh')}
          </button>
        </div>
        <div className='card-body'>
          <div className='d-flex flex-wrap align-items-center justify-content-between gap-3 mb-5'>
            <nav className='d-flex flex-wrap gap-2' aria-label={t('demoRequests.filterLabel')}>
              {filters.map(option => <Link key={option} to={{search: inboxSearch(option, draft.trim())}}
                aria-current={filter === option ? 'page' : undefined}
                className={'btn btn-sm ' + (filter === option ? 'btn-primary' : 'btn-light')}>
                {t('demoRequests.filter.' + option)}
              </Link>)}
            </nav>
            <form role='search' className='d-flex flex-wrap align-items-center gap-2 mw-100' onSubmit={event => {
              event.preventDefault()
              if (draft.trim() !== term) setParams(inboxSearch(filter, draft.trim()), {replace: true})
            }}>
              <input type='search' size={36} className='form-control form-control-sm w-auto mw-100 flex-grow-1'
                aria-label={t('demoRequests.searchLabel')} placeholder={t('demoRequests.searchLabel')}
                maxLength={254} value={draft} onChange={event => setDraft(event.target.value)} />
              {(draft || term) && <button type='button' className='btn btn-sm btn-light' onClick={() => {
                setDraft('')
                setParams(inboxSearch(filter, ''), {replace: true})
              }}>{t('audit.clear')}</button>}
            </form>
          </div>
          {inbox.isLoading && <p role='status'>{intl.formatMessage({id: 'common.loading'}, {name: title})}</p>}
          {inbox.isError && <p role='alert' className='text-danger'>{inbox.error.message}</p>}
          {inbox.data && (inbox.data.data.length === 0
            ? <p className='text-muted mb-0' role='status'>{term ? t('demoRequests.noMatches') :
                t(filter === 'todas' ? 'demoRequests.empty' : 'demoRequests.empty.' + filter)}</p>
            : <div className='table-responsive'>
              <table className='table table-row-dashed align-middle gy-4'>
                <thead><tr className='text-muted'>
                  {['audit.date', 'demoRequests.school', 'demoRequests.contact', 'demoRequests.students', 'demoRequests.review'].map(id =>
                    <th key={id} scope='col'>{t(id)}</th>)}
                </tr></thead>
                <tbody>{inbox.data.data.map(item => <tr key={item.url_token}>
                  <td>{date(item.created_at)}</td>
                  <td><strong>{item.colegio}</strong></td>
                  <td className='text-break'>
                    <div>{item.nombre} · {item.cargo}</div>
                    <a href={`mailto:${encodeURIComponent(item.correo)}`}>{item.correo}</a>
                    <div><a href={`tel:${item.celular}`}>{item.celular}</a></div>
                  </td>
                  <td>{intl.formatNumber(item.estudiantes)}</td>
                  <td>{item.reviewed_at
                    ? <><span className='badge badge-light-success'>{t('demoRequests.reviewed')}</span>
                      <div className='text-muted fs-8 mt-1'>{date(item.reviewed_at)}</div></>
                    : <button className='btn btn-sm btn-light-primary' onClick={() => review.mutate(item.url_token)} disabled={review.isPending}>
                      {t('demoRequests.markReviewed')}
                    </button>}</td>
                </tr>)}</tbody>
              </table>
            </div>)}
        </div>
        {inbox.data && inbox.data.last_page > 1 && <nav className='card-footer d-flex align-items-center justify-content-end gap-3' aria-label={title}>
          <button className='btn btn-sm btn-light' disabled={page <= 1} onClick={() => setParams(inboxSearch(filter, term, page - 1))}>{t('audit.previous')}</button>
          <span>{page} / {inbox.data.last_page}</span>
          <button className='btn btn-sm btn-light' disabled={page >= inbox.data.last_page} onClick={() => setParams(inboxSearch(filter, term, page + 1))}>{t('audit.next')}</button>
        </nav>}
      </section>
    </Content>
  </>
}
