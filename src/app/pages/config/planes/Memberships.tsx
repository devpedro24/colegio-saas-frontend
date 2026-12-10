import {useEffect, useState} from 'react'
import {Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {BillingDate} from '@/app/shared/components/BillingDate'
import {PaginationBar} from '@/app/shared/components/PaginationBar'
import {useToast} from '@/lib/ui/toast'
import {usePagedColegios, useUpdateMembership} from '../colegios/colegios.api'
import type {Colegio, MembershipStatus} from '../colegios/colegios.types'
import type {Plan} from './planes.types'
import {useCommercialText} from './useCommercialText'

const statusColors: Record<MembershipStatus, string> = {active: 'success', suspended: 'danger', pending: 'warning'}
const statuses = Object.keys(statusColors) as MembershipStatus[]

export function Memberships({plans}: {plans: Plan[]}) {
  const intl = useIntl()
  const t = useCommercialText()
  const toast = useToast()
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(20)
  const [editing, setEditing] = useState<Colegio | null>(null)
  const [status, setStatus] = useState<MembershipStatus>('pending')
  const [billingDate, setBillingDate] = useState('')
  const update = useUpdateMembership()
  const {data, isLoading, isError, refetch} = usePagedColegios(page, perPage)
  const lastPage = data?.meta.last_page

  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) setPage(lastPage)
  }, [page, lastPage])

  const planNames = new Map(plans.map(plan => [plan.key, plan.name]))
  const statusChanged = status !== editing?.membership_status
  const billingDateChanged = billingDate !== (editing?.billing_date ?? '')
  const hasChanges = statusChanged || billingDateChanged
  const startEditing = (colegio: Colegio) => {
    update.reset()
    setStatus(colegio.membership_status)
    setBillingDate(colegio.billing_date ?? '')
    setEditing(colegio)
  }

  return (
    <section className='card mb-8' aria-labelledby='school-memberships-title'>
      <div className='card-body p-6 p-xl-9'>
        <h2 className='fw-bold text-gray-900 mb-5' id='school-memberships-title'>{t('commercial.schoolMemberships')}</h2>
        {isLoading && <p className='text-muted mb-0' role='status'>{t('common.pleaseWait')}</p>}
        {isError && <div className='alert alert-danger d-flex flex-wrap align-items-center gap-3 mb-0' role='alert'>
          <span>{t('commercial.membershipsError')}</span>
          <button type='button' className='btn btn-sm btn-light-danger' onClick={() => void refetch()}>{t('commercial.retry')}</button>
        </div>}
        {data?.meta.total === 0 && <p className='text-muted mb-0'>{t('commercial.noMemberships')}</p>}
        {data && data.data.length > 0 && <>
          <div className='table-responsive'>
            <table className='table align-middle table-row-bordered gy-4 mb-0' aria-labelledby='school-memberships-title'>
              <thead className='fw-semibold text-gray-600'>
                <tr>
                  <th scope='col'>{t('commercial.schoolName')}</th>
                  <th scope='col'>{t('colegios.field.plan')}</th>
                  <th scope='col'>{t('common.status')}</th>
                  <th className='text-end' scope='col'>{t('commercial.monthlyTotal')}</th>
                  <th scope='col'>{t('billing.nextDate')}</th>
                  <th scope='col' className='text-end'>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map(colegio => {
                  const quote = colegio.subscription?.quote
                  const planName = colegio.subscription?.customized ? t('commercial.customTitle') : planNames.get(colegio.plan) ?? colegio.plan
                  return <tr key={colegio.slug}>
                    <th className='fw-semibold text-gray-900' scope='row'>{colegio.name}</th>
                    <td>{planName}</td>
                    <td><span className={`badge badge-light-${statusColors[colegio.membership_status]}`}>{t(`commercial.membership.${colegio.membership_status}`)}</span></td>
                    <td className='text-end text-nowrap'>{quote?.monthly_total == null
                      ? t('commercial.noRecordedPrice')
                      : intl.formatNumber(quote.monthly_total, {style: 'currency', currency: quote.currency, maximumFractionDigits: 0})}</td>
                    <td className='text-nowrap'><BillingDate date={colegio.next_billing_date} /></td>
                    <td className='text-end'>
                      <button type='button' className='btn btn-sm btn-light-primary' aria-label={t('commercial.editSchoolMembership', {school: colegio.name})} onClick={() => startEditing(colegio)}>
                        {t('commercial.editMembership')}
                      </button>
                    </td>
                  </tr>
                })}
              </tbody>
            </table>
          </div>
          {data.meta.total > 5 && <PaginationBar
            currentPage={data.meta.current_page}
            totalPages={data.meta.last_page}
            total={data.meta.total}
            perPage={data.meta.per_page}
            onPageChange={setPage}
            onPerPageChange={value => {setPerPage(value); setPage(1)}}
          />}
        </>}
      </div>
      {editing && <Modal show centered aria-labelledby='edit-membership-title'
        onHide={() => {if (!update.isPending) setEditing(null)}}>
        <form onSubmit={event => {
          event.preventDefault()
          if (update.isPending || !hasChanges) return
          const input = {
            ...(statusChanged ? {status} : {}),
            ...(billingDateChanged ? {billing_date: billingDate || null} : {}),
          }
          update.mutate({slug: editing.slug, input}, {onSuccess: () => {
            toast.success(t('commercial.membershipSaved'))
            setEditing(null)
          }})
        }}>
          <Modal.Header closeButton={!update.isPending} closeLabel={t('common.close')}>
            <Modal.Title id='edit-membership-title'>{t('commercial.editSchoolMembership', {school: editing.name})}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <label className='form-label' htmlFor='membership-status'>{t('common.status')}</label>
            <select className='form-select' id='membership-status' value={status} disabled={update.isPending}
              onChange={event => setStatus(event.target.value as MembershipStatus)}>
              {statuses.map(value => <option key={value} value={value}>{t(`commercial.membership.${value}`)}</option>)}
            </select>
            <label className='form-label mt-5' htmlFor='membership-billing-date'>{t('commercial.billingDate')}</label>
            <input className='form-control' type='date' id='membership-billing-date' value={billingDate}
              min='0001-01-01' max='9999-12-31' aria-describedby='membership-billing-help' disabled={update.isPending}
              onChange={event => setBillingDate(event.target.value)} />
            <p id='membership-billing-help' className='text-muted fs-7 mt-2 mb-0'>{t('commercial.billingDateHelp')}</p>
            {update.isError && <p className='text-danger mt-3 mb-0' role='alert'>{t('commercial.membershipSaveError')}</p>}
          </Modal.Body>
          <Modal.Footer>
            <button type='button' className='btn btn-light' disabled={update.isPending} onClick={() => setEditing(null)}>{t('common.cancel')}</button>
            <button type='submit' className='btn btn-primary' disabled={update.isPending || !hasChanges}>
              {update.isPending ? t('common.pleaseWait') : t('common.saveChanges')}
            </button>
          </Modal.Footer>
        </form>
      </Modal>}
    </section>
  )
}
