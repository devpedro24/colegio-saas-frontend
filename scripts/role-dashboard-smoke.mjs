import assert from 'node:assert/strict'

export async function runRoleDashboardSmoke({user, fixtures, event, navigate, until, evaluate, command, screenshot, errors, apiReads}) {
  const upcoming = '/api/eventos/proximos'
  const trend = '/api/asistencias/tendencia'
  const trendCard = "document.querySelector('#school-dashboard-attendance')?.closest('section')"
  const week = (start, values = {}) => Array.from({length: 7}, (_, i) => ({
    fecha: new Date(Date.UTC(2026, 10, start + i)).toISOString().slice(0, 10),
    presentes: values[i]?.[0] ?? 0, registradas: values[i]?.[1] ?? 0,
  }))
  const current = week(23, {0: [1, 1], 1: [1, 3]})
  const previous = week(16, {0: [2, 2], 4: [0, 6]})
  const setAttendanceDate = date => evaluate(`(() => {
    const input = ${trendCard}.querySelector('input[type=date]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(date)})
    input.dispatchEvent(new Event('input', {bubbles: true}))
  })()`)
  fixtures[trend + '?fecha=2026-09-10'] = {data: {ambito: 'colegio', hoy: '2026-11-25',
    dia: {fecha: '2026-09-10', presentes: 3, registradas: 4}}}
  fixtures[trend] = {data: {ambito: 'colegio', hoy: '2026-11-25', semanas: [current, previous]}}
  const notices = '/api/eventos/avisos-institucionales'
  const enrollment = '/api/ingreso/resumen'
  const enrollmentCard = "document.querySelector('#school-dashboard-enrollment')?.closest('section')"
  const emptyEnrollment = {total: 0, confirmadas: 0, pendientes_grupo: 0, por_revisar: 0, otros: {}}
  fixtures[enrollment] = {data: {total: 8, confirmadas: 3, pendientes_grupo: 2, por_revisar: 2, otros: {borrador: 1}}}
  const pending = '/api/dashboard/pendientes'
  const taskCard = "document.querySelector('#school-dashboard-tasks')?.closest('section')"
  const year = fixtures['/api/anos-lectivos'].data[0].url_token
  const period = fixtures['/api/anos-lectivos/1/periodos'].data[0].url_token
  fixtures[pending] = {data: [{tipo: 'revisar_expediente', cantidad: 2},
    {tipo: 'cerrar_periodo', cantidad: 1, ano_token: year, periodo_token: period, detalle: '2026 · Trimestre 1'}]}
  fixtures['/api/ingreso/catalogo'] = {campanas: [], grados: [], anos: [], correo_operativo: true}
  fixtures['/api/ingreso/solicitudes'] = {data: [], grupos: [], total: 0, page: 1, last_page: 1}
  const notice = {...event, url_token: 'v'.repeat(24), titulo: 'Circular de rectoría', categoria: 'aviso', descripcion: 'Cambio de horario el viernes.'}
  fixtures[notices] = {data: [{url_token: notice.url_token, titulo: notice.titulo, resumen: notice.descripcion}]}
  fixtures['/api/eventos/' + notice.url_token] = {data: {...notice, archivos: [], puede_editar: false}}
  const noticeCard = "document.querySelector('section[aria-labelledby=\"school-dashboard-announcements\"]')"
  fixtures[upcoming] = {data: [event]}
  fixtures['/api/notification-records'] = {data: [], meta: {last_page: 1, total: 0}}
  fixtures['/api/director-grupo/mis-grupos'] = {data: [{grupo_token: 'g'.repeat(24), grupo: 'B', grado: 'Primero'}]}
  fixtures['/api/aula/catalogo'] = {data: {aulas: [{aula_token: 'a'.repeat(24), materia: 'Biología', grupo: 'Primero B'}]}}
  user.institution = {name: 'Colegio de prueba', plan: {features: ['academico', 'aula', 'asistencia']}}
  user.permissions.push('ingreso.ver', 'notas.ver_consolidado_todos', 'portal.acceder', 'asistencia.consultar_grupo')
  const summary = '/api/dashboard/resumen'
  const cardRequests = [upcoming, notices, enrollment, trend, pending, '/api/anos-lectivos', '/api/aula/catalogo',
    '/api/director-grupo/mis-grupos', '/api/notification-records']
  const initialReads = apiReads.length
  await navigate('/dashboard', event.titulo)
  const firstLoad = apiReads.slice(initialReads)
  assert.equal(firstLoad.filter(path => path === summary).length, 1)
  assert.ok(!firstLoad.some(path => cardRequests.includes(path)))
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.school-dashboard__metrics strong')].slice(0,3).map(e=>e.textContent)"), ['7', '3', '2'])
  assert.match(await evaluate("document.querySelector('#school-dashboard-levels').closest('section').innerText"), /Nivel inicial/)
  await evaluate("document.querySelector('#school-dashboard-enrollment').closest('section').querySelector('footer a, a[href*=solicitudes]').click()")
  await until("location.pathname === '/admisiones/solicitudes'")
  await evaluate("history.back()")
  await until("!!document.querySelector('#school-dashboard-levels')")
  assert.equal(apiReads.slice(initialReads).filter(path => path === summary).length, 1)
  await until("!!document.querySelector('#school-dashboard-levels') && !!document.querySelector('#school-dashboard-announcements')")
  await until(noticeCard + '?.innerText.includes(' + JSON.stringify(notice.descripcion) + ')')
  assert.equal(await evaluate(noticeCard + ".innerText.includes('Datos de ejemplo')"), false)
  await until(enrollmentCard + "?.querySelector('.school-dashboard__enrollment-total strong')?.textContent === '8'")
  assert.match(await evaluate(enrollmentCard + ".querySelector('.school-dashboard__completion').textContent"), /37,5\s*%/)
  assert.equal(await evaluate(enrollmentCard + ".innerText.includes('Datos de ejemplo')"), false)
  assert.deepEqual(await evaluate("[..." + enrollmentCard + ".querySelectorAll('.school-dashboard__segments span')].map(el => el.style.flexGrow)"), ['3', '2', '2', '1'])
  await screenshot('dashboard-rector')
  await until(trendCard + "?.querySelector('.school-dashboard__trend-value strong')?.textContent.replace(/\\s/g,'') === '50%'")
  assert.equal(await evaluate("document.querySelector('.school-dashboard__metrics > div:last-child strong').textContent.replace(/\\s/g,'')"), '50%')
  assert.match(await evaluate(trendCard + ".querySelector('[data-change=down]').textContent"), /-50 pp/)
  assert.match(await evaluate(trendCard + ".querySelector('canvas').getAttribute('aria-label')"), /miércoles [Ss]in registro/i)
  await evaluate(trendCard + ".querySelectorAll('button')[1].click()")
  await until(trendCard + "?.querySelector('.school-dashboard__trend-value strong')?.textContent.replace(/\\s/g,'') === '25%'")
  assert.match(await evaluate(trendCard + ".querySelector('canvas').getAttribute('aria-label')"), /viernes 0\s*%/i)
  await evaluate(trendCard + ".querySelectorAll('button')[2].click()")
  await until(trendCard + "?.innerText.includes('No hay asistencia registrada para esta fecha')")
  assert.equal(await evaluate(trendCard + ".querySelector('input[type=date]').max"), '2026-11-25')
  await setAttendanceDate('2026-09-10')
  await until(trendCard + "?.innerText.includes('Asistencia en 3 de 4 registros')")
  assert.match(await evaluate(trendCard + ".querySelector('.school-dashboard__trend-value strong').textContent"), /75\s*%/)
  await setAttendanceDate('2026-11-20')
  await until(trendCard + "?.innerText.includes('Asistencia en 0 de 6 registros')")
  assert.match(await evaluate(trendCard + ".querySelector('.school-dashboard__trend-value strong').textContent"), /^0\s*%$/)
  await setAttendanceDate('')
  await until(trendCard + "?.innerText.includes('Elige hoy o una fecha anterior')")
  await evaluate(trendCard + ".querySelector('button').click()")
  await until("!!" + trendCard + "?.querySelector('canvas')")
  assert.equal(await evaluate("document.querySelector('.school-dashboard__metrics > div:last-child strong').textContent.replace(/\\s/g,'')"), '50%')
  await evaluate(enrollmentCard + ".querySelector('summary').click()")
  await command('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true})
  assert.ok(await evaluate(enrollmentCard + ".getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth"))
  await evaluate(enrollmentCard + ".querySelector('a[href*=borrador]').click()")
  await until("location.pathname === '/admisiones/solicitudes' && document.querySelector('#filter-state')?.value === 'borrador'")
  await command('Emulation.clearDeviceMetricsOverride')
  await navigate('/dashboard', 'Expedientes por revisar')
  await until(taskCard + "?.querySelector('.school-dashboard__task-count')?.textContent === '2'")
  await evaluate(taskCard + ".querySelector('a[href*=por_revisar]').click()")
  await until("location.pathname === '/admisiones/solicitudes' && document.querySelector('#filter-state')?.value === 'por_revisar'")
  await navigate('/dashboard', 'Expedientes por revisar')
  await evaluate(taskCard + ".querySelector('a[href*=periodos]').click()")
  await until("document.querySelector('.modal.show tr.table-active')?.innerText.includes('Trimestre 1')")
  await navigate('/dashboard', notice.titulo)
  await evaluate(noticeCard + ".querySelector('h3 a').click()")
  await until("location.search === '?evento=" + notice.url_token + "' && document.querySelector('.modal.show')?.innerText.includes(" + JSON.stringify(notice.titulo) + ")")
  for (const [roles, permissions] of [
    [['estudiante'], ['aula.ver_propias', 'notas.ver_propias', 'asistencia.consultar_propia']],
    [['docente'], ['aula.ver_asignadas', 'notas.registrar_materia_asignada', 'asistencia.correccion.solicitar', 'asistencia.registrar_clases']],
    [['docente', 'director_grupo'], ['aula.ver_asignadas', 'boletines.grupo.ver']],
    [['coord_academico'], ['academico.plan_estudios.gestionar', 'academico.anos.gestionar']],
    [['coord_convivencia'], ['convivencia.reportes']],
    [['coord_combinado'], ['convivencia.reportes', 'academico.plan_estudios.gestionar']],
    [['secretaria'], ['ingreso.ver']], [['personal_apoyo'], []], [['auxiliar'], []],
  ]) {
    user.roles = roles
    fixtures[trend] = {data: {ambito: roles.includes('estudiante') ? 'estudiante' : 'asignaciones',
      hoy: '2026-11-25', semanas: [week(23), previous]}}
    fixtures[enrollment] = {data: emptyEnrollment}
    const reviewAttendance = permissions.includes('asistencia.correccion.solicitar')
    fixtures[pending] = {data: reviewAttendance ? [{tipo: 'revisar_asistencia', cantidad: 1}] : []}
    user.permissions = roles.includes('auxiliar') ? permissions : [...permissions, 'portal.acceder']
    user.name = roles.includes('estudiante') ? 'Ana Pruebas' : 'María Pruebas'
    const readsBefore = apiReads.length
    await navigate('/dashboard', event.titulo)
    const roleReads = apiReads.slice(readsBefore)
    assert.equal(roleReads.filter(path => path === summary).length, 1)
    assert.ok(!roleReads.some(path => cardRequests.includes(path)))
    if (permissions.includes('asistencia.consultar_propia') || permissions.includes('asistencia.registrar_clases')) {
      await until(trendCard + "?.innerText.includes('No hay asistencia registrada esta semana')")
      assert.equal(await evaluate("!!" + trendCard + "?.querySelector('canvas')"), false)
      await evaluate(trendCard + ".querySelectorAll('button')[1].click()")
      await until("!!" + trendCard + "?.querySelector('canvas')")
      await evaluate(trendCard + ".querySelectorAll('button')[2].click()")
      await setAttendanceDate('2026-11-16')
      await until(trendCard + "?.innerText.includes('Asistencia en 2 de 2 registros')")
      assert.ok(await evaluate(trendCard + ".querySelector('input[type=date]').getBoundingClientRect().right <= innerWidth"))
    } else {
      assert.equal(await evaluate('!!' + trendCard), false)
      assert.ok(!apiReads.slice(readsBefore).includes(trend))
    }
    if (permissions.includes('ingreso.ver')) {
      await until(enrollmentCard + "?.innerText.includes('No hay solicitudes de matrícula')")
      assert.equal(await evaluate("!!" + enrollmentCard + ".querySelector('.school-dashboard__completion')"), false)
    } else {
      assert.equal(await evaluate('!!' + enrollmentCard), false)
      assert.ok(!apiReads.slice(readsBefore).includes(enrollment))
    }
    assert.equal(await evaluate("!!document.querySelector('#school-dashboard-levels, #my-enrollment')"), false)
    if (roles.includes('estudiante') || roles.includes('auxiliar')) {
      assert.equal(await evaluate('!!' + noticeCard), false)
      assert.ok(!apiReads.slice(readsBefore).includes(notices))
    } else {
      await until(noticeCard + '?.innerText.includes(' + JSON.stringify(notice.titulo) + ')')
    }
    if (roles.includes('estudiante')) {
      assert.equal(await evaluate('!!' + taskCard), false)
      assert.ok(!apiReads.slice(readsBefore).includes(pending))
      await until("document.querySelector('#dashboard-classes')?.closest('section').innerText.includes('Biología')")
      assert.equal(await evaluate("!!document.querySelector('#dashboard-activity')"), false)
      await command('Emulation.setDeviceMetricsOverride', {width: 390, height: 844, deviceScaleFactor: 1, mobile: true})
      await screenshot('dashboard-estudiante-movil')
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'))
      await evaluate("document.querySelector('#school-dashboard-events').closest('section').querySelector('h3 a').click()")
      await until("location.pathname === '/comunicacion/eventos' && document.querySelector('.modal.show')?.innerText.includes(" + JSON.stringify(event.titulo) + ")")
      await command('Emulation.setDeviceMetricsOverride', {width: 1440, height: 950, deviceScaleFactor: 1, mobile: false})
    } else {
      await until("!!document.querySelector('#dashboard-activity')")
      if (roles.includes('director_grupo')) await until("document.querySelector('#dashboard-directed')?.closest('section').innerText.includes('Primero')")
      assert.equal(await evaluate("!!document.querySelector('#dashboard-student-affairs')"), permissions.includes('convivencia.reportes'))
      if (permissions.includes('academico.anos.gestionar')) await until("document.querySelector('#dashboard-current-year')?.closest('section').innerText.includes('2026')")
      assert.equal(await evaluate(`!!document.querySelector('#dashboard-modules')?.closest('section').querySelector('a[href^="/admisiones/"]')`), permissions.includes('ingreso.ver'))
      if (reviewAttendance) {
        fixtures['/api/asistencias/solicitudes'] = {data: {solicitudes: [], pagination: {last_page: 1, total: 0}}}
        await until("!!" + taskCard + "?.querySelector('a[href*=docente]')")
        await evaluate(taskCard + ".querySelector('a[href*=docente]').click()")
        await until("location.search === '?pendientes=docente' && !!document.querySelector('section.card h2')")
      }
    }
  }
  fixtures[upcoming] = {data: []}
  user.permissions = ['portal.acceder']
  fixtures[notices] = {data: []}
  await navigate('/dashboard', 'No hay próximos eventos')
  await until(taskCard + "?.innerText.includes('No hay pendientes por atender')")
  await until(noticeCard + "?.innerText.includes('No hay avisos institucionales')")
  user.is_platform = true
  user.roles = ['superadmin']
  user.name = 'Pedro Pruebas'
  const schoolInstitution = {...user.institution, name: 'Sede de prueba'}
  user.institution = null
  fixtures['/api/plans'] = {data: [{key: 'premium', name: 'Premium', is_active: true}]}
  const reads = apiReads.length
  await navigate('/dashboard', 'Últimos colegios registrados')
  await until("document.querySelector('#platform-schools')?.closest('section').innerText.includes('Colegio de prueba')")
  assert.equal(apiReads.slice(reads).filter(path => path === '/api/platform/dashboard/resumen').length, 1)
  // The school switcher in the shell loads its own directory on a cold login.
  assert.ok(!apiReads.slice(reads).some(path => [summary, '/api/plans'].includes(path)))
  assert.match(await evaluate("document.querySelector('.school-dashboard__metrics strong').textContent"), /^42$/)
  assert.ok(!apiReads.slice(reads).includes(upcoming))
  assert.ok(!apiReads.slice(reads).includes(notices))
  assert.ok(!apiReads.slice(reads).includes(pending))
  assert.ok(!apiReads.slice(reads).includes(enrollment))
  assert.ok(!apiReads.slice(reads).includes(trend))
  assert.equal(await evaluate("!!document.querySelector('#school-dashboard-events')"), false)
  assert.ok(!apiReads.slice(reads).includes('/api/institution-context'))
  const headerMenu = '#kt_app_header_menu'
  const mobileMenu = '#kt_app_sidebar_menu'
  const menuPaths = menu => evaluate(`[...document.querySelectorAll('${menu} [data-kt-nav]')].map(link => link.getAttribute('data-kt-nav'))`)
  assert.ok((await menuPaths(headerMenu)).includes('/configuracion/planes'))
  await screenshot('dashboard-plataforma')
  fixtures['/api/platform/impersonar/estado'] = {data: {colegio: {name: 'Sede de prueba', slug: 'sede-prueba', channel_token: 's'.repeat(24)}}}
  fixtures[notices] = {data: [{url_token: notice.url_token, titulo: 'Circular de la sede', resumen: 'Horario de secretaría.'}]}
  fixtures[pending] = {data: [{tipo: 'asignar_grupo', cantidad: 1}]}
  fixtures['/api/institution-context'] = {data: schoolInstitution}
  fixtures[trend] = {data: {ambito: 'colegio', hoy: '2026-11-25', semanas: [current, week(16)]}}
  fixtures[enrollment] = {data: {...emptyEnrollment, total: 1, pendientes_grupo: 1}}
  user.permissions = []
  await navigate('/dashboard', 'Circular de la sede')
  for (const menu of [headerMenu, mobileMenu]) {
    const paths = await menuPaths(menu)
    for (const path of ['/academico/anos-lectivos', '/admisiones/solicitudes', '/evaluacion/catalogo',
      '/evaluacion/aula', '/academico/asistencia', '/comunicacion/eventos', '/usuarios', '/usuarios/roles-permisos']) {
      assert.ok(paths.includes(path), `${menu} includes ${path} for support in the school`)
    }
    for (const path of ['/configuracion/planes', '/academico/preinformes']) {
      assert.ok(!paths.includes(path), `${menu} omits ${path} in this school context`)
    }
  }
  await until(noticeCard + "?.innerText.includes('Horario de secretaría.')")
  await until("!!" + trendCard + "?.querySelector('canvas')")
  assert.equal(await evaluate("!!" + trendCard + "?.querySelector('[data-change]')"), false)
  await until(enrollmentCard + "?.querySelector('.school-dashboard__enrollment-total strong')?.textContent === '1'")
  await until("!!" + taskCard + "?.querySelector('a[href*=aprobada]')")
  await evaluate(taskCard + ".querySelector('a[href*=aprobada]').click()")
  await until("location.pathname === '/admisiones/solicitudes' && document.querySelector('#filter-state')?.value === 'aprobada'")

  fixtures['/api/aula/catalogo'].data.anos = []
  await navigate('/evaluacion/aula', 'Materiales, tareas y evaluaciones de tus asignaturas.')
  assert.equal(await evaluate('location.pathname'), '/evaluacion/aula')
  fixtures['/api/school-rbac/roles'] = {data: [], roles: [{key: 'rector', label: 'Rector', custom: false, locked_by_plan: false}]}
  await evaluate(`document.querySelector('${headerMenu} [data-kt-nav="/usuarios/roles-permisos"]').click()`)
  await until("location.pathname === '/usuarios/roles-permisos' && !!document.querySelector('.rbac-management .rbac-tabs')")
  assert.ok(apiReads.includes('/api/school-rbac/roles'))
  fixtures['/api/platform/impersonar/estado'] = {data: {colegio: {name: 'Colegio estándar', slug: 'colegio-estandar', channel_token: 'e'.repeat(24)}}}
  fixtures['/api/institution-context'] = {data: {name: 'Colegio estándar', plan: {features: ['nucleo', 'academico']}}}
  await navigate('/dashboard', 'Colegio estándar')
  await until(`!!document.querySelector('${headerMenu} [data-kt-nav="/evaluacion/catalogo"]')`)
  for (const menu of [headerMenu, mobileMenu]) {
    const paths = await menuPaths(menu)
    assert.ok(paths.includes('/evaluacion/catalogo'))
    assert.ok(!paths.includes('/evaluacion/aula'))
    assert.ok(!paths.includes('/academico/asistencia'))
  }
  assert.deepEqual(errors, [])
  console.log('PASS: school and platform dashboards, scoped modules, event detail, mobile layout and empty calendar.')
}
