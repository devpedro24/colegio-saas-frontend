export function campusHosts(base = 'localhost') {
  const publicHost = base.toLowerCase()
  return {
    publicHost,
    platformHost: `app.${publicHost}`,
    isPublic(host: string) {
      return host === publicHost || (publicHost === 'localhost' && ['127.0.0.1', '[::1]'].includes(host))
    },
  }
}
