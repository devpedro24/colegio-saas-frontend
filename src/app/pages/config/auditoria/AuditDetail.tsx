import {useIntl} from 'react-intl'
import {Modal} from 'react-bootstrap'
import {
  auditActivity, auditActor, auditChanges, auditField, auditRequest, auditTimestamp, auditValue,
  type AuditEntry,
} from './auditPresentation'

export function AuditDetail({entry, school, onClose}: {entry: AuditEntry; school: string; onClose: () => void}) {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  const timestamp = auditTimestamp(entry.created_at, intl)
  const actor = auditActor(entry, intl)
  const request = auditRequest(entry)
  const status = request?.status
  const outcome = status && Number.isFinite(status)
    ? t(status >= 400 ? 'audit.notCompleted' : status >= 300 ? 'audit.redirected' : 'audit.completed')
    : null
  const changes = auditChanges(entry)
  const info = [
    ['audit.reference', entry.id],
    ['audit.resourceReference', entry.recurso_id],
    ['audit.ipAddress', entry.ip],
    ['audit.method', request?.method],
    ['audit.route', request?.route],
    ['audit.statusCode', Number.isFinite(status) ? status : undefined],
  ] as const

  return (
    <Modal show onHide={onClose} centered scrollable size='lg' aria-labelledby='audit-detail-title'>
      <Modal.Header closeButton closeLabel={t('common.close')}>
        <Modal.Title id='audit-detail-title'>{auditActivity(entry, intl)}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <dl className='row gx-5 gy-3 mb-5'>
          <div className='col-12 col-sm-6'>
            <dt>{t('audit.date')}</dt>
            <dd className='mb-0'>
              <time dateTime={entry.created_at}>{timestamp.date}{timestamp.time && ` · ${timestamp.time}`}</time>
              <small className='text-muted d-block'>{t('audit.timeZone')}</small>
            </dd>
          </div>
          <div className='col-12 col-sm-6'>
            <dt>{t('audit.actor')}</dt>
            <dd className='mb-0 text-break'>{actor.name}<small className='text-muted d-block'>{actor.role}</small></dd>
          </div>
          <div className='col-12 col-sm-6'>
            <dt>{t('audit.school')}</dt>
            <dd className='mb-0'>{school}</dd>
          </div>
          {outcome && <div className='col-12 col-sm-6'>
            <dt>{t('audit.outcome')}</dt>
            <dd className='mb-0'>{outcome}</dd>
          </div>}
          {entry.motivo && <div className='col-12'>
            <dt>{t('audit.reason')}</dt>
            <dd className='mb-0 text-break'>{entry.motivo}</dd>
          </div>}
        </dl>

        {changes.length > 0 && <section aria-labelledby='audit-changes-title' className='mb-5'>
          <h3 id='audit-changes-title' className='fs-5'>{t('audit.changes')}</h3>
          <div className='table-responsive'>
            <table className='table table-row-dashed align-middle gy-3 mb-0'>
              <thead><tr>
                <th scope='col'>{t('audit.fieldName')}</th>
                <th scope='col'>{t('audit.valor_previo')}</th>
                <th scope='col'>{t('audit.valor_nuevo')}</th>
              </tr></thead>
              <tbody>
                {changes.map(change => <tr key={change.key}>
                  <th scope='row'>{auditField(change.key, intl)}</th>
                  <td className='text-break'>{auditValue(change.previous, intl)}</td>
                  <td className='text-break'>{auditValue(change.current, intl)}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </section>}

        <details className='border-top pt-4'>
          <summary className='fw-semibold text-gray-700'>{t('audit.technical')}</summary>
          <dl className='row gx-5 gy-2 my-2'>
            {info.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([key, value]) => (
              <div className='col-12 col-sm-6' key={key}>
                <dt>{t(key)}</dt>
                <dd className='mb-0 text-break'>{value}</dd>
              </div>
            ))}
          </dl>
          {(['valor_previo', 'valor_nuevo'] as const).filter(key => !request && entry[key] != null).map(key => (
            <div key={key} className='mt-3'>
              <h4 className='fs-6'>{t(`audit.${key}`)}</h4>
              <pre className='bg-light rounded p-3 mb-0 text-wrap text-break' style={{maxHeight: 200}}>
                {JSON.stringify(entry[key], null, 2)}
              </pre>
            </div>
          ))}
        </details>
      </Modal.Body>
      <Modal.Footer>
        <button type='button' className='btn btn-light' onClick={onClose}>{t('common.close')}</button>
      </Modal.Footer>
    </Modal>
  )
}
