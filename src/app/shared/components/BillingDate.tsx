import {FormattedDate, FormattedMessage} from 'react-intl'

export function BillingDate({date}: {date: string | null | undefined}) {
  return date ? (
    <time dateTime={date}><FormattedDate value={date} dateStyle='medium' timeZone='UTC' /></time>
  ) : <FormattedMessage id='billing.unscheduled' />
}
