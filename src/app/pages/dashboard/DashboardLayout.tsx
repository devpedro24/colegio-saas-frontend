import type {ReactNode} from 'react'
import {useIntl} from 'react-intl'
import {Link} from 'react-router-dom'
import {Content} from '@/_metronic/layout/components/content'
import {PageTitle} from '@/_metronic/layout/core'
import {useAuth} from '@/app/modules/auth'
import './school-dashboard.css'

export function Icon({name}: {name: string}) {
  return <i className={'bi bi-' + name} aria-hidden='true' />
}

export function Panel({id, title, icon, tone, children, footer}: {
  id: string
  title: string
  icon: string
  tone: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <section className='school-dashboard__panel' aria-labelledby={id}>
      <header className='school-dashboard__panel-header'>
        <span className='school-dashboard__icon' data-tone={tone}><Icon name={icon} /></span>
        <h2 id={id}>{title}</h2>
      </header>
      {children}
      {footer && <div className='school-dashboard__panel-footer'>{footer}</div>}
    </section>
  )
}

export type DashboardLink = {label: string; path: string; icon: string}

export function DashboardLayout({context, role, intro, shortcuts, children}: {
  context: string; role: string; intro: string; shortcuts: DashboardLink[]; children: ReactNode
}) {
  const intl = useIntl()
  const {currentUser} = useAuth()
  const name = currentUser?.name.trim().split(/\s+/, 1)[0]
  return <Content>
    <PageTitle>{role}</PageTitle>
    <main className='school-dashboard' aria-labelledby='school-dashboard-title'>
      <header className='school-dashboard__hero'>
        <div className='school-dashboard__hero-content'>
          <div className='school-dashboard__context'>
            <span className='school-dashboard__hero-icon'><Icon name='buildings' /></span>{context}
          </div>
          <h1 id='school-dashboard-title'>{name ? intl.formatMessage({id: 'schoolDashboard.greeting'}, {name}) : role}</h1>
          <p>{intro}</p>
        </div>
        <div className='school-dashboard__hero-side'>
          <span className='school-dashboard__year'><Icon name='person-badge' />{role}</span>
          <nav className='school-dashboard__shortcuts' aria-label={intl.formatMessage({id: 'schoolDashboard.shortcuts'})}>
            {shortcuts.map(item => <Link key={item.path} to={item.path}><Icon name={item.icon} />{item.label}</Link>)}
          </nav>
        </div>
      </header>
      {children}
    </main>
  </Content>
}

export function ModuleLinks({items}: {items: DashboardLink[]}) {
  return <ul className='school-dashboard__modules'>
    {items.map(({path, label, icon}) => <li key={path}><Link to={path}>
      <Icon name={icon} /><span>{label}</span><Icon name='chevron-right' />
    </Link></li>)}
  </ul>
}
