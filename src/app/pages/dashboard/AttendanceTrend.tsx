import {useEffect, useRef, useState} from 'react'
import {useIntl} from 'react-intl'
import {CategoryScale, Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip} from 'chart.js'
import {useThemeMode} from '@/_metronic/partials/layout/theme-mode/ThemeModeProvider'
import {Panel} from './DashboardLayout'
import {attendanceRate, useAttendanceOnDate, type AttendanceDay, type Trend} from './attendanceTrend.api'

Chart.register(CategoryScale, LinearScale, LineController, LineElement, PointElement, Filler, Tooltip)

function dateOf(day: AttendanceDay) {
  return new Date(day.fecha + 'T00:00:00Z')
}

function AttendancePlot({days}: {days: AttendanceDay[]}) {
  const intl = useIntl()
  const {mode} = useThemeMode()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const description = days.map(day => intl.formatDate(dateOf(day), {weekday: 'long', timeZone: 'UTC'}) + ' ' +
    (day.registradas ? intl.formatNumber(day.presentes / day.registradas, {style: 'percent', maximumFractionDigits: 1})
      : intl.formatMessage({id: 'schoolDashboard.noMarks'}))).join(', ')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const theme = getComputedStyle(canvas)
    const color = (variable: string) => theme.getPropertyValue(variable).trim()
    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: days.map(day => intl.formatDate(dateOf(day), {weekday: 'short', timeZone: 'UTC'})),
        datasets: [{
          data: days.map(day => day.registradas ? day.presentes / day.registradas : null),
          borderColor: color('--dash-chart-line'), backgroundColor: color('--dash-chart-fill'),
          borderWidth: 3, pointRadius: 3, pointHoverRadius: 5,
          pointBackgroundColor: color('--dash-surface'), pointBorderWidth: 2,
          spanGaps: false, tension: 0.32, fill: 'start',
        }],
      },
      options: {
        animation: false, maintainAspectRatio: false,
        interaction: {mode: 'index', intersect: false}, locale: intl.locale,
        layout: {padding: {right: 10}},
        plugins: {tooltip: {displayColors: false, callbacks: {
          label: ({parsed}) => parsed.y === null ? '' : intl.formatNumber(parsed.y, {style: 'percent', maximumFractionDigits: 1}),
        }}},
        scales: {
          x: {grid: {display: false}, ticks: {color: color('--dash-muted')}, border: {display: false}},
          y: {
            min: 0, max: 1, border: {display: false, dash: [4, 4]},
            grid: {color: color('--dash-line'), drawTicks: false},
            ticks: {color: color('--dash-muted'), stepSize: 0.25, padding: 8,
              callback: value => intl.formatNumber(Number(value), {style: 'percent'})},
          },
        },
      },
    })
    return () => chart.destroy()
  }, [days, intl, mode])

  return <div className='school-dashboard__plot'><canvas ref={canvasRef} role='img' aria-label={description} /></div>
}

export function AttendanceTrend({trend}: {trend: Trend}) {
  const intl = useIntl()
  const t = (key: string) => intl.formatMessage({id: 'schoolDashboard.' + key})
  const [selected, setSelected] = useState<0 | 1 | 'day'>(0)
  const [pickedDate, setPickedDate] = useState<string | null>(null)
  const date = pickedDate ?? trend.hoy
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '0001-01-01' && date <= trend.hoy
  const daily = useAttendanceOnDate(trend, selected === 'day' && validDate ? date : '')
  const days = selected === 'day' ? undefined : trend.semanas[selected]
  const day = daily.day
  const rate = selected === 'day' && day ? attendanceRate([day]) : days ? attendanceRate(days) : null
  const comparableDays = trend.semanas[0].filter(day => day.fecha <= trend.hoy).length
  const previous = attendanceRate(trend.semanas[1].slice(0, comparableDays))
  const delta = selected === 0 && rate !== null && previous !== null ? Math.round((rate - previous) * 1000) / 10 : null
  const title = trend.ambito === 'estudiante' ? 'myAttendanceTrend' : trend.ambito === 'asignaciones' ? 'classAttendanceTrend' : 'attendanceTrend'
  return <Panel id='school-dashboard-attendance' title={t(title)} icon='graph-up-arrow' tone='green'>
    <div className='school-dashboard__trend-summary'>
      <div className='school-dashboard__trend-value' aria-live='polite'>
        {rate !== null && <strong>{intl.formatNumber(rate, {style: 'percent', maximumFractionDigits: 1})}</strong>}
        {delta !== null && <span className='school-dashboard__completion' data-change={delta < 0 ? 'down' : delta > 0 ? 'up' : 'flat'}>
          <i aria-hidden='true' className={'bi bi-' + (delta < 0 ? 'arrow-down-right' : delta > 0 ? 'arrow-up-right' : 'dash')} />
          {intl.formatMessage({id: 'schoolDashboard.attendanceChange'}, {
            points: intl.formatNumber(delta || 0, {signDisplay: 'exceptZero', maximumFractionDigits: 1}),
          })}</span>}
      </div>
      <div className='school-dashboard__week-switch' role='group' aria-label={t('attendanceRange')}>
        {([0, 1] as const).map(i => <button key={i} type='button' aria-pressed={selected === i} onClick={() => setSelected(i)}>
          {t(i === 0 ? 'currentWeek' : 'previousWeek')}</button>)}
        <button type='button' aria-pressed={selected === 'day'} onClick={() => setSelected('day')}>{t('byDate')}</button>
      </div>
    </div>
    {selected === 'day' && <>
      <label className='school-dashboard__attendance-date'>{t('attendanceDate')}
        <input type='date' value={date} min='0001-01-01' max={trend.hoy} onChange={event => setPickedDate(event.target.value)} />
      </label>
      {!validDate ? <p role='status'>{t('chooseAttendanceDate')}</p>
        : day ? <div className='school-dashboard__day-result' aria-live='polite'>
          {day.registradas ? <>
            <span>{intl.formatMessage({id: 'schoolDashboard.attendanceDayCount'}, {
              present: day.presentes, total: day.registradas,
            })}</span>
            <progress aria-label={t('attendance')} value={day.presentes} max={day.registradas} />
          </> : <span>{t('attendanceDayEmpty')}</span>}
        </div>
        : daily.query.isError ? <div role='alert'><p>{t('attendanceError')}</p>
          <button type='button' className='btn btn-sm btn-light-primary' onClick={() => void daily.query.refetch()}>
            {intl.formatMessage({id: 'intake.settings.retry'})}</button></div>
        : <p role='status'>{t('loading')}</p>}
    </>}
    {days && <>
      <p className='school-dashboard__week-dates'>{intl.formatDateTimeRange(dateOf(days[0]), dateOf(days[6]), {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
      })}</p>
      {rate === null ? <p className='school-dashboard__empty' role='status'>{t('attendanceEmpty')}</p>
        : <AttendancePlot days={days} />}
    </>}
  </Panel>
}
