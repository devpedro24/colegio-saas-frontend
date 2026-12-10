import assert from 'node:assert/strict'

export function commercialFixture() {
  const rates = {asistencia: 200, preinformes: 200, boletines_personalizables: 300, aula: 300, soporte_prioritario: 100}
  const base = ['nucleo', 'academico', 'comunicacion_basica', 'boletines_predefinidos']
  const data = ['estandar','premium'].map(key => ({key, name: key === 'premium' ? 'Premium' : 'Estándar', is_active: true,
    storage_gb: key === 'premium' ? 5 : 2, max_sedes: key === 'premium' ? 3 : 1, max_estudiantes: null,
    max_roles_personalizados: null, features: key === 'premium' ? [...base, ...Object.keys(rates)] : base,
    pricing: {currency: 'COP', student_monthly: key === 'premium' ? 2500 : 1500, minimum_students: 30,
      included_sites: key === 'premium' ? 3 : 1, additional_site_monthly: 15000, addons: rates}}))
  const catalog = {features: [...base,...Object.keys(rates)].map(key => ({key, label: `plan.f.${({nucleo:'nucleo',academico:'academico',comunicacion_basica:'comunicacionBasica',boletines_predefinidos:'presets',asistencia:'asistencia',preinformes:'preinformes',boletines_personalizables:'boletines',aula:'aula',soporte_prioritario:'soportePrioritario'})[key] ?? 'academico'}`, description:'plan.f.academico.desc', available: true})), limits: []}
  catalog.features = catalog.features.map(feature=>({...feature,description:feature.label+'.desc'}))
  catalog.features.push({key:'simat',label:'plan.f.simat',description:'plan.f.simat.desc',available:false})
  const memberships = Array.from({length: 21}, (_, i) => ({slug: `colegio-${i + 1}`, name: `Institución ${i + 1}`,
    plan: 'estandar', membership_status: 'active', billing_date: null, next_billing_date: null,
    subscription: {quote: {currency: 'COP', monthly_total: 91000}}}))
  const requests = []
  return {requests, middleware(req,res,next) {
    const url = new URL(req.url,'http://localhost')
    if (req.method === 'GET' && /^\/api\/colegios\/[^/]+\/logo$/.test(url.pathname)) {
      if (url.pathname === '/api/colegios/colegio-prueba/logo') {
        res.setHeader('Content-Type', 'image/png')
        res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'))
      } else {
        res.statusCode = 204
        res.end()
      }
      return
    }
    const membershipPath = url.pathname.match(/^\/api\/colegios\/([^/]+)\/membership-status$/)
    if (req.method === 'PATCH' && membershipPath) {
      const school = memberships.find(row => row.slug === membershipPath[1])
      let raw = ''
      req.on('data', chunk => {raw += chunk})
      req.on('end', () => {
        const input = JSON.parse(raw)
        requests.push({method: req.method, path: url.pathname, body: input})
        if ('status' in input) school.membership_status = input.status
        if ('billing_date' in input) {
          school.billing_date = input.billing_date
          school.next_billing_date = input.billing_date
        }
        res.setHeader('Content-Type','application/json')
        res.end(JSON.stringify({colegio: school}))
      })
      return
    }
    if (url.pathname === '/api/colegios' && url.searchParams.has('page')) {
      const page = Number(url.searchParams.get('page'))
      const perPage = Number(url.searchParams.get('per_page'))
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify({data: memberships.slice((page - 1) * perPage, page * perPage),
        meta: {current_page: page, per_page: perPage, total: memberships.length, last_page: Math.ceil(memberships.length / perPage)}}))
      return
    }
    if (!url.pathname.startsWith('/api/plans') && url.pathname !== '/api/subscription/offers') return next()
    requests.push({method:req.method,path:url.pathname})
    res.setHeader('Content-Type','application/json')
    if (url.pathname === '/api/plans/offers' || url.pathname === '/api/subscription/offers') {
      res.end(JSON.stringify({data:data.map(plan=>{const students=Number(url.searchParams.get('students')??30),sites=Number(url.searchParams.get('sites')??1),extra=Math.max(0,sites-plan.pricing.included_sites);return {...plan,quote:{students,sites,student_monthly:plan.pricing.student_monthly,students_total:students*plan.pricing.student_monthly,addon_lines:[],additional_sites:extra,sites_total:extra*15000,monthly_total:students*plan.pricing.student_monthly+extra*15000}}}),catalog,current:null}));return
    }
    if (req.method === 'GET') {res.end(JSON.stringify({data,catalog})); return}
    let raw = ''; req.on('data',chunk => {raw += chunk}); req.on('end',() => {
      const input = JSON.parse(raw)
      if (req.method === 'PUT') {
        const plan = data.find(row=>url.pathname === '/api/plans/'+row.key)
        Object.assign(plan,input); res.end(JSON.stringify({plan}));return
      }
      if (url.pathname === '/api/plans/quote') {
        const contract = input.subscription, rule = {...data.find(row => row.key === input.plan).pricing,...(contract.customized?contract.pricing_override??{}:{})}
        const students = Math.max(30,contract.students), extra = Math.max(0,contract.sites-rule.included_sites)
        const addon_lines = contract.addons.map(key => ({key,unit:rates[key],quantity:students,total:rates[key]*students}))
        const total = students*rule.student_monthly + addon_lines.reduce((sum,line)=>sum+line.total,0)+extra*rule.additional_site_monthly
        const discount_total = Math.round(total*(contract.discount_percent ?? 0)/100)
        setTimeout(() => res.end(JSON.stringify({quote:{subtotal:total,discount_percent:contract.discount_percent ?? 0,discount_total,annual_reference:12*(total-discount_total),students,sites:contract.sites,base_student_monthly:rule.student_monthly,
          students_total:students*rule.student_monthly, addon_lines, additional_sites:extra, sites_total:extra*rule.additional_site_monthly, monthly_total:total-discount_total}})), 200)
      } else res.end('{}')
    })
  }}
}

export async function runCommercialSmoke({navigate,evaluate,until,screenshot,command,errors,requests,sleep,switchToSchool}) {
  await navigate('/configuracion/colegios','Colegio de prueba')
  const schoolAccessSwitch = 'table tbody tr input[role="switch"][aria-label="Habilitar acceso a Colegio de prueba"]'
  const accessCell = `document.querySelector(${JSON.stringify(schoolAccessSwitch)}).closest('td')`
  await until(`!!document.querySelector(${JSON.stringify(schoolAccessSwitch)})`)
  assert.equal(await evaluate(`document.querySelectorAll('table thead th')[${accessCell}.cellIndex].textContent.trim()`), 'Habilitar')
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(schoolAccessSwitch)}).checked`), true)
  await evaluate(`document.querySelector(${JSON.stringify(schoolAccessSwitch)}).click()`)
  const cancelDisable = `document.querySelector('#kt_modal_disable_colegio .modal-footer .btn-light')`
  await until(`!!${cancelDisable}`)
  await evaluate(`${cancelDisable}.click()`)
  await until(`!${cancelDisable}`)
  assert.equal(await evaluate(`document.title`), 'GirGit Software')
  assert.match(await evaluate(`document.querySelector('#kt_app_footer').textContent`), /GirGit Software/)
  assert.ok(await evaluate(`document.querySelector('#kt_app_header img[alt="GirGit Software"]').src === document.querySelector('link[rel=icon]').href`))
  await evaluate(`document.querySelector('#kt_header_user_menu_toggle button').click()`)
  await until(`document.querySelector('#kt_header_user_menu_toggle .menu-sub-dropdown').classList.contains('show')`)
  assert.equal(await evaluate(`document.querySelector('#kt_header_user_menu_toggle [data-kt-nav="/configuracion/planes"]')`),null)
  assert.ok(await evaluate(`['Mi suscripción', 'Mis proyectos', 'Mis estados de cuenta'].every(label => !document.querySelector('.account-user-menu').innerText.includes(label))`))
  assert.equal(await evaluate(`!!document.querySelector('[data-bs-target="#kt_modal_upgrade_plan"], #kt_header_search, #kt_app_header .app-navbar .ki-calendar')`),false)
  assert.equal(await evaluate(`document.querySelector('#kt_app_header_menu').innerText.includes('Aplicaciones')`),false)
  const membershipsNav = '#kt_app_header_menu [data-kt-nav="/configuracion/planes"]'
  assert.equal(await evaluate(`document.querySelector(${JSON.stringify(membershipsNav)}).innerText.trim()`),'Membresías')
  await evaluate(`document.querySelector(${JSON.stringify(membershipsNav)}).click()`)
  await until(`location.pathname === '/configuracion/planes' && document.body.innerText.includes('Institución 1')`)
  await until(`(()=>{const logo=document.querySelector('#kt_app_sidebar button[aria-label="Colegio de prueba"] img');return logo?.naturalWidth > 0 && getComputedStyle(logo).visibility === 'visible'})()`)
  assert.ok(await evaluate(`(()=>{const school=document.querySelector('#kt_app_sidebar button[aria-label="Escuela sin logo"]');return school.querySelector('.symbol-label').innerText === 'E' && getComputedStyle(school.querySelector('img')).visibility === 'hidden'})()`))
  await until(`document.querySelector('table').innerText.includes('91.000')`)
  for (const [status, label] of [['pending','En espera'], ['suspended','Suspendida'], ['active','Activa']]) {
    await evaluate(`document.querySelector('table tbody tr button').click()`)
    await until(`!!document.querySelector('#membership-status')`)
    await evaluate(`(()=>{const select=document.querySelector('#membership-status');select.value=${JSON.stringify(status)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`)
    await evaluate(`document.querySelector('[aria-labelledby="edit-membership-title"] button[type="submit"]').click()`)
    await until(`!document.querySelector('#membership-status') && document.querySelector('table tbody tr .badge')?.textContent === ${JSON.stringify(label)}`)
  }
  const billingDate = '2028-01-31'
  const editBillingDate = async value => {
    await evaluate(`document.querySelector('table tbody tr button').click()`)
    await until(`!!document.querySelector('#membership-billing-date')`)
    await evaluate(`(() => {
      const input = document.querySelector('#membership-billing-date');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', {bubbles: true}));
    })()`)
    await until(`!document.querySelector('[aria-labelledby="edit-membership-title"] button[type="submit"]').disabled`)
    await evaluate(`document.querySelector('[aria-labelledby="edit-membership-title"] button[type="submit"]').click()`)
    await until(`!document.querySelector('#membership-billing-date')`)
  }
  await editBillingDate(billingDate)
  await until(`document.querySelector('table tbody tr time')?.dateTime === ${JSON.stringify(billingDate)}`)
  assert.equal(await evaluate(`document.querySelector('table tbody tr .badge').textContent`), 'Activa')
  const membershipWrites = () => requests.filter(item => item.path.endsWith('/membership-status'))
  assert.deepEqual(membershipWrites().at(-1).body, {billing_date: billingDate})
  await editBillingDate('')
  await until(`!document.querySelector('table tbody tr time') && document.querySelector('table tbody tr').textContent.includes('Sin programar')`)
  assert.deepEqual(membershipWrites().at(-1).body, {billing_date: null})
  await evaluate(`[...document.querySelectorAll('.pagination button')].find(button => button.innerText === '2').click()`)
  await until(`document.querySelector('table tbody').innerText.includes('Institución 21')`)
  await until(`/1[.,]?500/.test(document.body.innerText)`)
  assert.equal(await evaluate(`document.body.innerText.includes('Esencial')`),false)
  await evaluate(`[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Editar plan')).click()`)
  await until(`!!document.querySelector('#kt_modal_plan_form')`)
  const coming = `([...document.querySelectorAll('#kt_modal_plan_form label')].find(label=>label.textContent.includes('SIMAT')).querySelector('input'))`
  assert.equal(await evaluate(`${coming}.disabled`),false,'Upcoming features can be selected for display.')
  await evaluate(`${coming}.click()`)
  await evaluate(`document.querySelector('#kt_modal_plan_form button[type=submit]').click()`)
  await until(`!document.querySelector('#kt_modal_plan_form')`)
  await until(`document.body.innerText.includes('Próximamente')`)
  await screenshot('commercial-plans-desktop',true)
  assert.ok(await evaluate(`getComputedStyle(document.querySelector('.plans-management > .card')).backgroundColor === 'rgb(255, 255, 255)'`),'Plans heading uses the same white card as other administration pages.')
  for (const width of [768,390,320]) {
    await command('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true})
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth+1'),'Plan cards fit narrow screens.')
    if(width===390) await screenshot('commercial-plans-mobile',true)
  }
  await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
  await evaluate(`document.querySelector('#kt_app_sidebar a[aria-label="Nuevo colegio"]').click()`)
  await until(`location.pathname === '/configuracion/colegios' && !!document.querySelector('#kt_modal_create_colegio select')`)
  assert.equal(await evaluate(`new URLSearchParams(location.search).get('crear')`),'1')
  await evaluate(`document.querySelector('#kt_modal_create_colegio .modal-header .btn').click()`)
  await until(`!document.querySelector('#kt_modal_create_colegio.show') && !new URLSearchParams(location.search).has('crear')`)
  assert.ok(await evaluate(`[...document.querySelectorAll('[placeholder],[title]')].every(e=>!/[{}]/.test((e.getAttribute('placeholder')??'')+(e.getAttribute('title')??'')))`),'School search and tooltips interpolate their translated parameters.')
  assert.ok(await evaluate(`!!document.querySelector('[aria-label="Notificaciones"] .ki-notification-bing')`),'Notifications use a labelled bell icon.')
  await evaluate(`[...document.querySelectorAll('button')].find(button=>button.textContent.includes('Nuevo colegio')).click()`)
  await until(`!!document.querySelector('#kt_modal_create_colegio select')`)
  await evaluate(`(()=>{const e=document.querySelector('#kt_modal_create_colegio select');e.value='estandar';e.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  await until(`document.body.innerText.includes('45.000')`)
  const quoteCount = () => requests.filter(item => item.method === 'POST' && item.path === '/api/plans/quote').length
  await sleep(1200)
  assert.equal(quoteCount(), 1, 'Choosing a plan must calculate once, without invalidating its own quote.')

  const changeNumber = async (index,value) => evaluate(`(()=>{const e=document.querySelectorAll('#kt_modal_create_colegio input[type=number]')[${index}];e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(String(value))});e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await changeNumber(0,'')
  await sleep(350)
  assert.equal(await evaluate(`document.querySelector('#kt_modal_create_colegio input[type=number]').value`),'','Empty numeric fields must stay empty while editing.')
  await command('Input.insertText',{text:'45'})
  assert.equal(await evaluate(`document.querySelector('#kt_modal_create_colegio input[type=number]').value`),'45','Typing must not prepend zero.')
  await until(`document.body.innerText.includes('67.500')`)
  await changeNumber(0,30)
  await until(`document.body.innerText.includes('45.000')`)
  for (const invalid of [0,1,29]) {
    await changeNumber(0,invalid)
    await evaluate(`document.querySelector('#kt_modal_create_colegio input[type=number]').blur()`)
    await until(`document.querySelector('#kt_modal_create_colegio input[type=number]').value === '30'`)
  }
  await changeNumber(0,31)
  await evaluate(`document.querySelector('#kt_modal_create_colegio input[type=number]').blur()`)
  assert.equal(await evaluate(`document.querySelector('#kt_modal_create_colegio input[type=number]').value`),'31')
  await changeNumber(0,30)
  await changeNumber(1,0)
  await evaluate(`document.querySelectorAll('#kt_modal_create_colegio input[type=number]')[1].blur()`)
  await until(`document.querySelectorAll('#kt_modal_create_colegio input[type=number]')[1].value === '1'`)
  const modalHeight = await evaluate(`document.querySelector('#kt_modal_create_colegio .modal-content').getBoundingClientRect().height`)
  await changeNumber(0,45); await changeNumber(1,3)
  await until(`document.querySelector('#kt_modal_create_colegio [aria-live=polite]')?.getAttribute('aria-busy') === 'true'`)
  assert.ok(await evaluate(`document.querySelector('#kt_modal_create_colegio [aria-live=polite]').innerText.includes('45.000')`),
    'The existing price summary remains visible while the next quote is calculated.')
  assert.equal(await evaluate(`document.querySelector('#kt_modal_create_colegio .modal-content').getBoundingClientRect().height`), modalHeight,
    'A quote refresh must not resize the modal.')
  await until(`document.body.innerText.includes('97.500')`)
  await evaluate(`document.querySelector('#kt_modal_create_colegio input[type=checkbox]').click()`)
  await until(`document.body.innerText.includes('106.500')`)
  const settledCount = quoteCount()
  await sleep(1000)
  assert.equal(quoteCount(), settledCount, 'Updating an add-on must settle without repeated requests.')
  await changeNumber(2,10)
  await until(`document.body.innerText.includes('95.850')`)
  assert.ok(await evaluate(`document.body.innerText.includes('1.150.200')`),'Annual quote must equal twelve discounted monthly payments.')
  await screenshot('commercial-school-contract-desktop',true)
  await changeNumber(2,0)
  await until(`document.body.innerText.includes('106.500')`)
  await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await until('innerWidth === 390')
  assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'))
  await screenshot('commercial-school-contract-mobile',true)
  await command('Emulation.clearDeviceMetricsOverride')
  await evaluate(`(()=>{const e=document.querySelector('#kt_modal_create_colegio select');e.value='premium';e.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  await until(`document.body.innerText.includes('112.500')`)
  const premiumCount = quoteCount()
  await sleep(1000)
  assert.equal(quoteCount(), premiumCount, 'Changing plans also calculates only once.')
  await evaluate(`(()=>{const e=document.querySelector('#kt_modal_create_colegio select');e.value='estandar';e.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  await until(`document.body.innerText.includes('97.500')`)
  await sleep(600)
  assert.equal(quoteCount(), premiumCount, 'Returning to the same configuration reuses the cached quote.')
  await evaluate(`(()=>{const e=document.querySelector('#kt_modal_create_colegio select');e.value='personalizado';e.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  await until(`document.body.innerText.includes('Personalizado · Base Estándar')`)
  await changeNumber(0,1400)
  await until(`document.body.innerText.includes('93.000')`)
  assert.ok(await evaluate(`document.querySelector('#kt_modal_create_colegio .modal-content').getBoundingClientRect().height <= innerHeight`),'School modal stays within viewport.')
  await screenshot('commercial-school-custom-contract',true)
  await evaluate(`document.querySelector('#kt_modal_create_colegio .modal-header .btn').click()`)
  await until(`!document.querySelector('#kt_modal_create_colegio.show')`)
  switchToSchool()
  await navigate('/configuracion/planes','Panel escolar')
  assert.equal(await evaluate(`location.pathname === '/dashboard' && !document.querySelector('#kt_app_header_menu [data-kt-nav="/configuracion/planes"]')`),true)
  assert.ok(await evaluate(`!!document.querySelector('.account-user-menu [data-kt-nav="/account/subscription"]') && !document.querySelector('#kt_app_sidebar a[href*="?crear=1"]')`))
  await evaluate(`document.querySelector('[data-bs-target="#kt_modal_upgrade_plan"]').click()`)
  await until(`document.querySelector('#kt_modal_upgrade_plan')?.classList.contains('show')`)
  await until(`document.querySelectorAll('#kt_modal_upgrade_plan [data-upgrade-select]').length === 3`)
  assert.ok(await evaluate(`!document.querySelector('#kt_modal_upgrade_plan').innerText.includes('Startup')`))
  await until(`document.querySelector('#kt_modal_upgrade_plan').innerText.includes('45.000')`)
  const height = await evaluate(`document.querySelector('#kt_modal_upgrade_plan .modal-content').getBoundingClientRect().height`)
  await evaluate(`document.querySelector('[data-upgrade-select=premium]').click()`)
  assert.equal(await evaluate(`document.querySelector('#kt_modal_upgrade_plan .modal-content').getBoundingClientRect().height`),height,'Feature list scrolls without enlarging the modal.')
  await evaluate(`(()=>{const e=document.querySelector('#upgrade-students');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'60');e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await until(`document.querySelector('[data-upgrade-total=estandar]').innerText.includes('90.000')`)
  await evaluate(`(()=>{const e=document.querySelector('#upgrade-sites');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'2');e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await until(`document.querySelector('[data-upgrade-total=estandar]').innerText.includes('105.000')`)
  assert.ok(await evaluate(`document.querySelector('[data-upgrade-select=premium]').innerText.includes('Recomendado')`),'Multiple sites recommend Premium.')
  await evaluate(`(()=>{const e=document.querySelector('#upgrade-students');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'30');e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await evaluate(`(()=>{const e=document.querySelector('#upgrade-sites');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'1');e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await until(`document.querySelector('[data-upgrade-total=estandar]').innerText.includes('45.000')`)
  await evaluate(`document.querySelector('[data-upgrade-cycle=annual]').click()`)
  await until(`document.querySelector('#kt_modal_upgrade_plan').innerText.includes('540.000')`)
  assert.ok(await evaluate(`document.querySelector('#kt_modal_upgrade_plan').innerText.includes('900.000')`))
  const capacity = async (field,value) => evaluate(`(()=>{const e=document.querySelector('#upgrade-'+${JSON.stringify(field)});e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(String(value))});e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false})
  await capacity('students',400)
  await until(`document.querySelector('[data-upgrade-total=estandar]').innerText.includes('7.200.000')`)
  assert.ok(await evaluate(`document.querySelector('[data-upgrade-select=estandar] .upgrade-recommendation') !== null`))
  await capacity('students',401)
  await until(`document.querySelector('[data-upgrade-select=premium] .upgrade-recommendation') !== null`)
  await capacity('students',30)
  await until(`document.querySelector('[data-upgrade-total=estandar]').innerText.includes('540.000')`)
  await evaluate(`document.querySelector('[data-upgrade-select=estandar]').click()`)
  await sleep(350)
  await screenshot('commercial-upgrade-real-pricing',true)
  await evaluate(`document.querySelector('[data-upgrade-select=custom]').scrollIntoView({block:'center'})`)
  await sleep(300)
  const card = await evaluate(`(()=>{const r=document.querySelector('[data-upgrade-select=custom]').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+10}})()`)
  assert.ok(await evaluate(`!!document.elementFromPoint(${card.x},${card.y})?.closest('[data-upgrade-select=custom]')`),'The empty upper surface belongs to the custom button.')
  await command('Input.dispatchMouseEvent',{type:'mouseMoved',...card})
  await command('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...card})
  await command('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...card})
  await until(`document.querySelector('[data-upgrade-select=custom]').getAttribute('aria-selected') === 'true'`)
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-upgrade-select=custom] .upgrade-plan-name')).color`),'rgb(255, 255, 255)')
  assert.equal(await evaluate(`document.querySelector('[data-upgrade-select=custom] button')`),null,'The entire custom card is a single button.')
  await sleep(400)
  await screenshot('commercial-upgrade-custom-colorful',true)
  await capacity('students',1000); await capacity('sites',5)
  await until(`document.querySelector('[data-upgrade-total=estandar]')?.innerText.includes('18.720.000')`)
  assert.equal(await evaluate(`!!document.querySelector('[data-upgrade-proposal]')`),false)
  await capacity('students',1001)
  await until(`!!document.querySelector('[data-upgrade-proposal]')`)
  assert.equal(await evaluate(`document.querySelectorAll('[data-upgrade-total]').length`),0)
  await sleep(600)
  await screenshot('commercial-upgrade-proposal-desktop',true)
  await capacity('students',30); await capacity('sites',6)
  await until(`!!document.querySelector('[data-upgrade-proposal]')`)
  assert.equal(await evaluate(`document.querySelectorAll('[data-upgrade-total]').length`),0)
  await sleep(600)
  await command('Emulation.setDeviceMetricsOverride',{width:768,height:1024,deviceScaleFactor:1,mobile:true})
  await screenshot('commercial-upgrade-proposal-tablet',true)
  await command('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await screenshot('commercial-upgrade-proposal-mobile',true)
  assert.ok(await evaluate(`document.querySelector('#kt_modal_upgrade_plan .modal-content').getBoundingClientRect().right <= innerWidth`),'Upgrade modal fits mobile width.')
  await capacity('sites',1)
  await until(`!!document.querySelector('[data-upgrade-select=custom]')`)
  await until(`document.querySelector('[data-upgrade-total=estandar]')?.innerText.includes('540.000')`)
  await evaluate(`document.querySelector('[data-upgrade-select=custom]').click()`)
  await sleep(400)
  await screenshot('commercial-upgrade-mobile',true)
  await evaluate(`document.querySelector('.upgrade-custom-panel').scrollIntoView({block:'center'})`)
  await sleep(300)
  await screenshot('commercial-upgrade-custom-mobile',true)
  await evaluate(`document.querySelector('[data-upgrade-contact]').click()`)
  await until(`document.querySelector('#kt_modal_upgrade_plan [role=status]').innerText.includes('Contacta')`)
  assert.deepEqual(errors,[])
  console.log('PASS: numeric editing, minimums, custom contracts, clickable cards, proposal thresholds, recommendations and responsive modals.')
}
