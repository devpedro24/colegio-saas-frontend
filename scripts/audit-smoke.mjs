import assert from 'node:assert/strict'

export async function runAuditSmoke({fixtures, navigate, until, evaluate, command, screenshot, detailedReads, errors}) {
  const auditPath = '/api/platform/auditoria'
  const entry = (id, facts) => ({id: id.repeat(24), actor_email: 'admin@example.test', actor_rol: 'superadmin',
    created_at: '2026-12-10T15:03:14Z', recurso_id: null, ip: '127.0.0.1', motivo: null,
    valor_previo: null, ...facts})
  const platformLog = entry('a', {accion: 'READ', recurso: 'http',
    valor_nuevo: {method: 'GET', route: 'api/platform/auditoria/colegios', status: 200}})
  const membershipChange = entry('b', {accion: 'UPDATE', recurso: 'colegio.membresia',
    valor_previo: {status: 'pending', billing_date: null}, valor_nuevo: {status: 'active', billing_date: '2026-12-15'}})
  const denied = entry('c', {accion: 'REQUEST_DENIED', recurso: 'http',
    valor_nuevo: {method: 'GET', route: 'api/asistencias', status: 403}})
  const schoolLog = entry('d', {accion: 'UPDATE', recurso: 'usuario', actor_email: 'rector@example.test', actor_rol: 'rector',
    valor_previo: {name: 'Nombre inicial'}, valor_nuevo: {name: 'Nombre corregido'}})
  const results = data => ({data, current_page: 1, last_page: 1, total: data.length})
  fixtures[auditPath] = results([platformLog, membershipChange, denied])
  for (const [name, slug] of [['Colegio Norte', 'norte'], ['Colegio Sur', 'sur'], ['Colegio Central', 'central']]) {
    fixtures['/api/colegios'].data.push({name, slug})
  }

  await command('Page.addScriptToEvaluateOnNewDocument', {source: `localStorage.setItem('kt_theme_mode_value', 'dark');`})
  await navigate('/configuracion/auditoria', 'Consultó la lista de colegios de Auditoría')
  await command('Emulation.setDeviceMetricsOverride', {width: 1440, height: 730, deviceScaleFactor: 1, mobile: false})
  await until('innerWidth >= 1200')
  await until(`document.documentElement.getAttribute('data-bs-theme') === 'dark' && document.querySelector('#kt_app_sidebar button[aria-label="Colegio de prueba"] img')?.naturalWidth > 0`)
  const rail = await evaluate(`(() => {
    const navbar = document.querySelector('#kt_app_sidebar .app-navbar');
    const box = navbar.getBoundingClientRect();
    const logo = navbar.querySelector('img');
    const scroller = document.getElementById('kt_app_sidebar_primary_navbar');
    const active = navbar.querySelector('button[aria-current="true"] .symbol');
    const circle = active.getBoundingClientRect();
    const label = active.querySelector('.symbol-label').getBoundingClientRect();
    return {
      offsets: [...navbar.querySelectorAll('button, a.btn, .separator')].map(el => {
        const rect = el.getBoundingClientRect();
        return Math.abs((rect.left + rect.width / 2) - (box.left + box.width / 2));
      }),
      scrollMode: getComputedStyle(scroller).overflowY,
      logoFit: getComputedStyle(logo).objectFit,
      ring: getComputedStyle(active).boxShadow,
      radius: getComputedStyle(active).borderRadius,
      circle: [circle.x, circle.y, circle.width, circle.height],
      label: [label.x, label.y, label.width, label.height],
    };
  })()`)
  assert.ok(rail.offsets.length >= 8 && rail.offsets.every(offset => offset <= 1), JSON.stringify(rail))
  assert.equal(rail.scrollMode, 'auto')
  assert.equal(rail.logoFit, 'contain')
  assert.equal(rail.radius, '50%')
  assert.match(rail.ring, /0px 0px 0px 3px/)
  assert.deepEqual(rail.circle, rail.label)
  assert.equal(rail.circle[2], rail.circle[3])
  await screenshot('audit-dark-desktop')

  const rows = `document.querySelector('table tbody').innerText`
  assert.match(await evaluate(rows), /No pudo consultar la asistencia/)
  assert.match(await evaluate(rows), /10:03:14/)
  assert.doesNotMatch(await evaluate(rows), /\bGET\b|REQUEST_DENIED/)
  await evaluate(`document.querySelector('table tbody tr button').click()`)
  await until(`document.querySelector('#audit-detail-title')?.textContent.includes('Consultó la lista de colegios de Auditoría')`)
  const body = `document.querySelector('.modal-body')`
  assert.match(await evaluate(`${body}.innerText`), /10:03:14/)
  assert.match(await evaluate(`${body}.innerText`), /Completada/)
  assert.doesNotMatch(await evaluate(`${body}.innerText`), /\bGET\b|\bnull\b|api\/platform/)
  await until(`Number(getComputedStyle(document.querySelector('.modal')).opacity) >= 0.99`)
  await screenshot('audit-detail-dark-desktop')
  await evaluate(`${body}.querySelector('summary').click()`)
  await until(`${body}.querySelector('details').open`)
  assert.match(await evaluate(`${body}.innerText`), /GET[\s\S]*api\/platform\/auditoria\/colegios/)
  await evaluate(`document.querySelector('.modal-footer button').click()`)
  await until(`!document.querySelector('#audit-detail-title')`)

  await command('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true})
  await evaluate(`document.querySelectorAll('table tbody tr button')[1].click()`)
  await until(`!!document.querySelector('#audit-changes-title')`)
  assert.match(await evaluate(`${body}.innerText`), /Pendiente|En espera/)
  assert.match(await evaluate(`${body}.innerText`), /Fecha de cobro mensual/)
  assert.match(await evaluate(`${body}.innerText`), /15 dic 2026/)
  assert.ok(await evaluate(`document.querySelector('.modal-dialog').getBoundingClientRect().right <= innerWidth`))
  assert.ok(await evaluate(`document.documentElement.scrollWidth <= innerWidth + 1`))
  await until(`Number(getComputedStyle(document.querySelector('.modal')).opacity) >= 0.99`)
  await screenshot('audit-changes-dark-mobile')
  await evaluate(`document.querySelector('.modal-footer button').click()`)
  await until(`!document.querySelector('#audit-detail-title')`)

  fixtures[auditPath] = results([schoolLog])
  await evaluate(`(() => {
    for (const [id, value] of [['audit-tenant','colegio-prueba'], ['audit-accion','UPDATE']]) {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', {bubbles: true}));
    }
    document.getElementById('audit-tenant').closest('form').requestSubmit();
  })()`)
  await until(`${rows}.includes('Actualizó los usuarios')`)
  const request = new URL(detailedReads.filter(path => path.startsWith(auditPath + '?')).at(-1), 'http://localhost')
  assert.equal(request.searchParams.get('colegio_slug'), 'colegio-prueba')
  assert.equal(request.searchParams.get('accion'), 'UPDATE')
  assert.equal(request.searchParams.get('timezone'), 'America/Bogota')
  assert.deepEqual(errors, [])
  console.log('PASS: centered dark sidebar, readable audit activity and timestamps, expandable request details and school filters.')
}
