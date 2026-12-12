import {campusHosts} from './campus-hosts'

export const hosts = campusHosts(import.meta.env.VITE_TENANT_BASE_DOMAIN)
export const isPlatform = () => window.location.hostname === hosts.platformHost

export function campusHostUrl(hostname: string): string {
  const url = new URL(import.meta.env.VITE_CAMPUS_ORIGIN || window.location.origin)
  url.hostname = hostname
  return url.origin
}

export function devDomain(slug: string): string {
  return campusHostUrl(`${slug}.${hosts.publicHost}`)
}

export function isDev(): boolean {
  return import.meta.env.DEV
}
