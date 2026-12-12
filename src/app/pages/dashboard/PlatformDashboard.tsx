import {hosts} from '@/lib/subdomain'
import {usePlatformDashboard} from './dashboard.api'
import {PendingTasks} from './PendingTasks'
import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {DashboardLayout, Icon, ModuleLinks, Panel} from './DashboardLayout'

export default function PlatformDashboard() {
  const intl = useIntl()
  const t = (id: string) => intl.formatMessage({id})
  const summary = usePlatformDashboard()
  const data = summary.data
  const schoolDomain = hosts.publicHost
  const directory = '/configuracion/colegios'
  const modules = [
    {path: directory, label: t('colegios.title'), icon: 'buildings'},
    {path: '/configuracion/planes', label: t('common.plans'), icon: 'credit-card'},
    {path: '/configuracion/roles-permisos', label: t('rbac.title'), icon: 'shield-lock'},
    {path: '/configuracion/auditoria', label: t('audit.title'), icon: 'journal-text'},
  ]
  const metrics = [
    {label: 'colegios.title', value: data?.total, icon: 'buildings', tone: 'violet', path: directory},
    {label: 'schoolDashboard.activeSchools', value: data?.activos, icon: 'building-check', tone: 'green', path: directory},
    {label: 'schoolDashboard.configuringSchools', value: data?.configurando, icon: 'gear', tone: 'amber', path: directory},
    {label: 'schoolDashboard.activePlans', value: data?.planes_activos, icon: 'credit-card', tone: 'blue', path: '/configuracion/planes'},
  ]
  return <DashboardLayout context={t('schoolDashboard.platform')} role={t('account.role.superadmin')}
    intro={t('schoolDashboard.intro.platform')} shortcuts={modules.slice(0, 2)}>
    <h2 className='school-dashboard__section-title'>{t('schoolDashboard.platformOverview')}</h2>
    {summary.isError && <p role='alert'>{t('schoolDashboard.loadError')}{' '}
      <button type='button' className='btn btn-sm btn-light' onClick={() => void summary.refetch()}>{t('intake.settings.retry')}</button></p>}
    <dl className='school-dashboard__metrics'>
      {metrics.map(m => <div className='school-dashboard__metric' key={m.label}><dt>
        <Link to={m.path}>{t(m.label)}</Link><span className='school-dashboard__icon' data-tone={m.tone}><Icon name={m.icon} /></span>
      </dt><dd><strong>{m.value == null ? '—' : intl.formatNumber(m.value)}</strong></dd></div>)}
    </dl>
    <div className='school-dashboard__workspace'>
      {data && <PendingTasks tasks={data.pendientes ?? []} />}
      <Panel id='platform-schools' title={t('schoolDashboard.recentSchools')} icon='buildings' tone='blue'
        footer={<Link to={directory}>{t('colegios.title')} →</Link>}>
        {summary.isPending ? <p role='status'>{t('schoolDashboard.loading')}</p>
          : summary.isError ? <p>{t('schoolDashboard.loadError')}</p>
          : !data?.recientes.length ? <p>{t('schoolDashboard.noSchools')}</p> : <ul className='school-dashboard__list'>
            {data.recientes.map(s => <li key={s.slug}><div><h3>{s.nombre}</h3>
              <p>{s.slug}.{schoolDomain}</p></div></li>)}</ul>}
      </Panel>
      <Panel id='platform-plans' title={t('schoolDashboard.schoolsByPlan')} icon='bar-chart' tone='green'>
        {summary.isPending ? <p role='status'>{t('schoolDashboard.loading')}</p>
          : summary.isError ? <p>{t('schoolDashboard.loadError')}</p>
          : !data?.planes.length ? <p>{t('schoolDashboard.noPlans')}</p>
          : <ul className='school-dashboard__levels'>{data.planes.map(plan => {
            const count = plan.cantidad
            return <li key={plan.key} data-tone='green'><div><span>{plan.nombre}</span><strong>{count}</strong></div>
              <span className='school-dashboard__level-track' aria-hidden='true'><span style={{width: (100 * count / (data?.total || 1)) + '%'}} /></span>
            </li>
          })}</ul>}
      </Panel>
      <Panel id='platform-modules' title={t('schoolDashboard.platformManagement')} icon='sliders' tone='violet'><ModuleLinks items={modules} /></Panel>
    </div>
  </DashboardLayout>
}
