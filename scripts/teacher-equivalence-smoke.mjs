import assert from 'node:assert/strict'

export function teacherEquivalenceFixture(form, tokens, user) {
  const record = '/api/matriculas/' + tokens.enrollment
  const teacherPath = record + '/docencia/' + tokens.assignment + '/definitivas-externas'
  const staffPath = record + '/definitivas-externas'
  const result = {token: 'R'.repeat(24), materia_origen: 'Matemáticas', periodo_origen: 'Primero', valor_original: '80',
    desde: '2026-01-01', hasta: '2026-03-31', propuestas: [], decision: null, rectificaciones: [], version: 0}
  const certificate = {archivo_token: 'C'.repeat(24), archivo_nombre: 'certificado.pdf', colegio_origen: 'Colegio A', grado_origen: 'Primero',
    escala_origen: '0 a 100', fecha_ingreso: '2026-07-10', periodo_ingreso: 'Tercero', registrado_por: 'Registro', registrado_en: '2026-07-10', resultados: [result]}
  const proposalToken = 'P'.repeat(24)
  const alternativeToken = 'T'.repeat(24)
  const sciences = {...result, token: 'S'.repeat(24), materia_origen: 'Ciencias Naturales', propuestas: []}
  const subjects = [{token: 'B'.repeat(24), nombre: 'Biología'}, {token: 'Q'.repeat(24), nombre: 'Química'}]
  let scienceResults = [sciences]
  return async (req, res, next) => {
    const path = new URL(req.url, 'http://localhost').pathname
    if (![teacherPath, staffPath].some(base => path === base || path.startsWith(base + '/'))) return next()
    res.setHeader('Content-Type', 'application/json')
    if (req.method === 'GET') {
      const teacher = path === teacherPath
      const math = {...result, propuestas: result.propuestas.map(p => ({...p, propia: p.docente === user.name}))}
      return res.end(JSON.stringify({...form, certificados: [{...certificate, resultados: teacher ? [math] : [math, ...scienceResults]}],
        materias: teacher ? [form.materias[0]] : [form.materias[0], ...subjects], puede_registrar: false,
        puede_aprobar: !teacher, puede_proponer: teacher}))
    }
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const data = JSON.parse(Buffer.concat(chunks).toString())
    if (path === teacherPath + '/' + result.token + '/proponer') {
      assert.equal(data.materia_token, form.materias[0].token)
      assert.equal(data.periodo_token, form.periodos[0].token)
      assert.equal(data.version_escala, form.escala.version)
      const replacement = user.name === 'Docente de reemplazo'
      assert.equal(data.valor, replacement ? '4.2' : '4')
      assert.equal(data.anterior_token, replacement ? proposalToken : undefined)
      if (replacement) result.propuestas[0].en_comparacion = true
      result.propuestas.push({token: replacement ? alternativeToken : proposalToken, estado: 'pendiente', docente: user.name, fecha: '2026-07-10',
        en_comparacion: replacement, materia_token: data.materia_token, periodo_token: data.periodo_token,
        materia: 'Matemáticas', periodo: 'Primero', valor: data.valor, criterio: data.criterio, escala: form.escala})
    } else if (path === staffPath + '/' + sciences.token + '/distribucion') {
      assert.deepEqual(data, {materias: subjects.map(s => s.token), periodo_token: form.periodos[0].token})
      scienceResults = subjects.map((s, i) => ({...sciences, token: i ? 'D'.repeat(24) : sciences.token, area_token: 'A'.repeat(24),
        materia_token: s.token, materia_destino: s.nombre, periodo_token: data.periodo_token}))
    } else if (path.endsWith('/aprobar')) {
      const branch = scienceResults.find(r => path === staffPath + '/' + r.token + '/aprobar')
      assert.ok(branch)
      assert.equal(data.materia_token, branch.materia_token)
      assert.equal(data.periodo_token, branch.periodo_token)
      assert.equal(data.version_escala, form.escala.version)
      assert.ok(data.criterio)
      branch.decision = {materia: branch.materia_destino, periodo: 'Primero', valor: data.valor, criterio: data.criterio, responsable: 'Rectoría', siee: form.escala}
      branch.aprobado_en = '2026-07-11'
    } else {
      assert.equal(path, staffPath + '/' + result.token + '/propuestas/' + alternativeToken)
      assert.deepEqual(data, {decision: 'aprobada', motivo: 'Se verificó la rúbrica del certificado.'})
      const [first, proposal] = result.propuestas
      const resolution = {responsable: user.name, resuelta_en: '2026-07-11', motivo: data.motivo}
      Object.assign(first, resolution, {estado: 'no_seleccionada'})
      Object.assign(proposal, resolution, {estado: 'aprobada'})
      result.decision = {...proposal, siee: form.escala}
      result.aprobado_en = proposal.resuelta_en
    }
    res.writeHead(204).end()
  }
}

export async function runTeacherEquivalenceSmoke({navigate, evaluate, until, urlTokens, user, errors}) {
  const click = async text => {
    const button = `[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)})`
    await until('Boolean(' + button + ')')
    await evaluate(`(${button}).click()`)
  }
  const fill = (name, value) => evaluate(`(() => {const e = document.querySelector('[name="${name}"]');
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set.call(e, ${JSON.stringify(value)});
    e.dispatchEvent(new Event(e.tagName === 'SELECT' ? 'change' : 'input', {bubbles:true}))})()`)
  const permissions = user.permissions
  const reviewer = user.name
  user.name = 'Docente titular'
  user.roles = ['docente']
  user.permissions = ['notas.registrar_materia_asignada', 'academico.matriculas.proponer_equivalencias']
  await navigate('/evaluacion/planillas/' + urlTokens.assignment + '/' + urlTokens.period, 'Equivalencias por certificado')
  await fill('estudiante_equivalencia', urlTokens.enrollment)
  await click('Proponer equivalencia')
  await fill('periodo_token', 'P0'.repeat(12))
  await fill('valor', '4')
  await fill('criterio', '80 de 100 en el primer periodo.')
  await click('Enviar propuesta')
  await until("document.body.innerText.includes('Propuesta docente · Pendiente de aprobación')")
  assert.ok(await evaluate("document.body.innerText.includes('Institucional (0–5)')"))
  assert.equal(await evaluate("document.body.innerText.includes('Aprobar propuesta')"), false)
  assert.equal(await evaluate("document.body.innerText.includes('Proponer alternativa')"), false)
  user.name = 'Docente de reemplazo'
  await navigate('/evaluacion/planillas/' + urlTokens.assignment + '/' + urlTokens.period, 'Equivalencias por certificado')
  await fill('estudiante_equivalencia', urlTokens.enrollment)
  await click('Proponer alternativa')
  assert.equal(await evaluate("document.querySelector('[name=periodo_token]').options.length"), 1)
  await fill('valor', '4.2')
  await fill('criterio', 'Equivalencia según la rúbrica de Matemáticas.')
  await click('Enviar propuesta')
  await until("document.querySelectorAll('strong').length && [...document.querySelectorAll('strong')].filter(e => e.textContent.includes('Pendiente de aprobación')).length === 2")
  user.name = reviewer
  user.roles = ['rector']
  user.permissions = permissions
  await navigate('/admisiones/matriculas', 'Estudiantes matriculados')
  await click('Ver ficha')
  await click('Definitivas de otro colegio')
  const alternative = "[...document.querySelectorAll('strong')].find(e => e.parentElement.innerText.includes('Docente de reemplazo') && e.textContent.startsWith('Propuesta docente')).parentElement"
  await until("document.body.innerText.includes('Elegir esta propuesta')")
  await evaluate(`(${alternative}).querySelector('button').click()`)
  assert.ok(await evaluate(`(${alternative}).querySelector('form button:not([type=button])').disabled`))
  await evaluate(`(() => {const e = (${alternative}).querySelector('textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(e,'Se verificó la rúbrica del certificado.'); e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await click('Confirmar elección')
  await until("document.body.innerText.includes('Equivalencia aprobada · Matemáticas · Primero · 4.2')")
  assert.ok(await evaluate("document.body.innerText.includes('Propuesta docente · No seleccionada')"))
  const area = "[...document.querySelectorAll('article b')].find(b => b.textContent.startsWith('Ciencias Naturales')).parentElement"
  await evaluate(`(${area}).querySelector('button').click()`)
  const selectTerm = `(${area}).querySelector('select')`
  await evaluate(`(() => {const e = ${selectTerm}; e.value = 'P0'.repeat(12); e.dispatchEvent(new Event('change', {bubbles:true}))})()`)
  for (const name of ['Biología', 'Química']) {
    await evaluate(`[...(${area}).querySelectorAll('label')].find(l => l.textContent === '${name}').querySelector('input').click()`)
  }
  await click('Vincular materias')
  await until(`(${area}).querySelectorAll('h5').length === 2`)
  const branch = name => `[...(${area}).querySelectorAll('h5')].find(e => e.textContent.startsWith('${name}')).parentElement`
  for (const [name, value] of [['Biología', '4'], ['Química', '3.8']]) {
    await evaluate(`(${branch(name)}).querySelector('button').click()`)
    await fill('valor', value)
    await fill('criterio', 'Revisión del certificado para ' + name)
    await click('Aprobar equivalencia')
    await until(`(${branch(name)}).innerText.includes('Equivalencia aprobada · ${name} · Primero · ${value}')`)
    if (name === 'Biología') assert.ok(await evaluate(`(${branch('Química')}).innerText.includes('Pendiente de equivalencia')`))
  }
  assert.equal(await evaluate("[...document.querySelectorAll('article b')].filter(e => e.textContent.startsWith('Ciencias Naturales')).length"), 1)
  assert.deepEqual(errors, [])
  console.log('PASS: Ana, original and replacement teachers propose 4.0 and 4.2, reviewer selects 4.2 with a reason, history shows both.')
  console.log('PASS: one certified science area, independent Biology and Chemistry decisions.')
}
