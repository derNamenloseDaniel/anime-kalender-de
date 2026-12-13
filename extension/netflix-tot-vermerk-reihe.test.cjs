/**
 * Netflix: „Als nicht abrufbar gemeldet ✓“ bei einem abspielbaren Titel (Banana Fish 81218604, 13.12.2026).
 *
 * Die echte `melder.js` im Sandkasten. Geprüft werden die Wege, auf denen ein Tot-Vermerk falsch stehen bleibt oder falsch entsteht:
 *  1. alter Vermerk, danach gemeldete Folgen (Vermutung b): der Titel zeigt nie „nicht abrufbar“,
 *  2. sichtbare Folgenliste (kein „Erinnern“): nie „nicht abrufbar“,
 *  3. eine gemeldete Folge räumt den alten Vermerk dieser Reihe,
 *  4. Urteil kommt an, während die Seite schon auf einem anderen Titel steht (Vermutung a): der Vermerk trägt die Kennung des Urteils.
 */
const vm = require('node:vm')
const { ladeSkripte, skripteBis } = require('./test-lader.cjs')
const { baueUmgebung } = require('./test-melder-sandkasten.cjs')

const faelle = []
const pruefe = (name, ok, gefunden) => {
  faelle.push(ok)
  console.log(ok ? `  ✓ ${name}` : `  ✖ ${name} — ${JSON.stringify(gefunden)}`)
}
const tick = async (n = 10) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r))
}
const BANANA = '81218604'
const SAILOR = '26588007'
const titel = (name) => ({ titel: name, staffeln: [{ nr: 1, folgen: 24, film: false, offen: true }] })
const LISTE = { [BANANA]: titel('Banana Fish'), [SAILOR]: titel('Sailor Moon R Movie') }

async function szene({ pfad, start = {}, stand = null }) {
  const { umgebung, body } = baueUmgebung(pfad, '', start)
  umgebung.AbortController = AbortController
  umgebung.setTimeout = (fn) => { if (typeof fn === 'function') setImmediate(fn); return 0 }
  umgebung.history = { pushState() {}, replaceState() {} }
  umgebung.PopStateEvent = class { constructor(t) { this.type = t } }
  const kontext = vm.createContext(umgebung)
  ladeSkripte(kontext, skripteBis('melder.js').slice(0, -1))
  umgebung.AK_OFFENE_TITEL = LISTE
  ladeSkripte(kontext, ['melder.js', 'netflix-bericht.js'])
  const posts = []
  umgebung.fetch = async (adresse, init) => {
    const a = String(adresse)
    if (init?.method === 'POST') posts.push(JSON.parse(init.body))
    if (a.includes('stand=1')) {
      const ziele = (stand ?? []).map((id) => ({ url: `https://www.netflix.com/title/${id}` }))
      return { ok: true, json: async () => ({ anbieter: stand ? [{ plattform: 'netflix', offen: ziele.length, ziele }] : [] }) }
    }
    if (a.includes('gemeldet')) return { ok: true, json: async () => ({ paare: [] }) }
    return { ok: true, json: async () => ({}), text: async () => '' }
  }
  await tick()
  await vm.runInContext('standHolen()', kontext)
  await tick()
  return { body, posts, im: (code) => vm.runInContext(code, kontext) }
}
const tot = (s, id) => s.im(`(erledigt['${id}'] ?? []).includes('tot')`)
const nichtAbrufbar = (b) => /nicht abrufbar/.test(b.text)

async function lauf() {
  console.log('1. Alter Vermerk, Folgen gemeldet (Vermutung b)')
  {
    const s = await szene({ pfad: `/title/${BANANA}`, start: { erledigt: { [BANANA]: ['tot'] } } })
    s.im(`stand.reihe = '${BANANA}'`)
    s.body.innerText = 'Erinnern'
    pruefe('Ausgangslage: Vermerk allein, Titelseite ohne Folgen: „nicht abrufbar“ (Urteil gilt)', nichtAbrufbar(s.im('beschriftung()')), s.im('beschriftung()'))
    s.im(`meldungenMerken('${BANANA}', [{ nummer: 1, staffel: 1, staffelBekannt: true, folge: '70000001', am: '2026-12-13T16:49:00Z' }])`)
    const b = s.im('beschriftung()')
    pruefe('mit gemeldeter Folge nie „nicht abrufbar“, auch bei altem Vermerk', !nichtAbrufbar(b), b)
    pruefe('totGilt ist falsch, sobald eine Folge gemeldet ist', s.im(`totGilt('${BANANA}')`) === false, s.im(`totGilt('${BANANA}')`))
  }
  console.log('2. Sichtbare Folgenliste')
  {
    const s = await szene({ pfad: `/title/${BANANA}`, start: { erledigt: { [BANANA]: ['tot'] } } })
    s.im(`stand.reihe = '${BANANA}'`)
    s.body.innerText = 'Abspielen 1. Folge Folge 2'
    const b = s.im('beschriftung()')
    pruefe('Folgenliste sichtbar: nie „nicht abrufbar“', !nichtAbrufbar(b), b)
  }
  console.log('3. Eine gemeldete Folge räumt den alten Vermerk')
  {
    const s = await szene({ pfad: `/title/${BANANA}`, start: { erledigt: { [BANANA]: ['tot'] } } })
    await s.im(`merkeErledigt('${BANANA}', 1, 1)`)
    await tick()
    pruefe('Vermerk „tot“ ist weg, die Folge steht da', !tot(s, BANANA) && s.im(`erledigt['${BANANA}']`).includes('1e01'), s.im(`erledigt['${BANANA}']`))
  }
  console.log('4. Urteil trifft ein, während die Seite schon auf einem anderen Titel steht (Vermutung a)')
  {
    const s = await szene({ pfad: `/title/${SAILOR}` })
    s.im(`stand.reihe = '${SAILOR}'`)
    s.body.innerText = 'Erinnern Ab 19. November'
    s.im('globalThis.alterFetch = fetch')
    s.im('fetch = async (a, i) => { await globalThis.warten; return globalThis.alterFetch(a, i) }')
    s.im('globalThis.warten = new Promise((r) => { globalThis.freigeben = r })')
    const lauf_ = s.im('melden()')
    await tick()
    /* Die Seite steht jetzt schon auf Banana Fish, das Urteil für Sailor Moon ist noch unterwegs. */
    s.im(`gemeinteReihe = () => '${BANANA}'`)
    s.im('globalThis.freigeben()')
    await lauf_
    await tick()
    pruefe('Vermerk liegt unter der Kennung des Urteils (Sailor Moon)', tot(s, SAILOR), s.im('JSON.stringify(erledigt)'))
    pruefe('… und nie unter der Kennung der offenen Seite (Banana Fish)', !tot(s, BANANA), s.im('JSON.stringify(erledigt)'))
  }
  const fehlt = faelle.filter((ok) => !ok).length
  console.log(`netflix-tot-vermerk-reihe.test.cjs — ${faelle.length} Zusicherungen`)
  process.exit(fehlt ? 1 : 0)
}
lauf()
