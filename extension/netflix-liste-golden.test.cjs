/**
 * Netflix-Prüfliste: der geöffnete Dialog gegen einen festen Stand (Umbau von `dialogOeffnen()`, Ausgabe gleich).
 * `netflix-liste.golden.json` stammt aus der Fassung VOR dem Umbau (melder.js auf origin/main, 29.11.2026): je Szenario die Zeilen der
 * Liste (DOM, Klassen, Texte, Tooltips), was jeder Klick auf Titel, ✕, „nichts da?“ und freie Zeile bewirkt (erst, zweit, nach Ablauf
 * der Frist, dritt) und die dabei gesendeten Abrufe. Neu schreiben: `node extension/netflix-liste-golden.test.cjs --schreiben <datei>`
 * (nur gegen eine Fassung, deren Ausgabe als richtig gilt).
 */
/* Die Uhrzeit „Stand von 13:00“ im Golden-Stand ist Berliner Ortszeit; ohne feste Zone zeigte der CI (UTC) „12:00“ (Lauf 52152029022, 27.12.2026). */
process.env.TZ = 'Europe/Berlin'
const FEST = Date.UTC(2026, 10, 29, 12, 0, 0)
const { Date: EchtDatum } = globalThis
class FestDatum extends EchtDatum {
  constructor(...a) { if (a.length) super(...a); else super(FEST) }
  static now() { return FEST }
}
global.Date = FestDatum
let zufall = 0
Math.random = () => ((zufall = (zufall * 9301 + 49297) % 233280), zufall / 233280)

const { readFileSync, writeFileSync } = require('node:fs')
const { isDeepStrictEqual } = require('node:util')
const vm = require('node:vm')
const { lade, suche, alleElemente } = require('./test-melder-sandkasten.cjs')

const warten = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)) }

function seriell(el, ohne) {
  const o = {}
  for (const k of ['tagName', 'className', 'id', 'hidden', 'disabled', 'textContent', 'title', 'href', 'rel', 'target', 'type']) {
    if (el[k] !== undefined && el[k] !== '' && el[k] !== false) o[k] = el[k]
  }
  if (el.classList?._.size) o.klassen = [...el.classList._]
  if (el.dataset && Object.keys(el.dataset).length) o.dataset = { ...el.dataset }
  if (el.kinder?.length && el.className !== ohne) o.kinder = el.kinder.map((k) => seriell(k, ohne))
  return o
}

const staffel = (nr, folgen, extra = {}) => ({ nr, folgen, film: false, offen: true, id: 9000 + nr, ...extra })
const langerName = 'BAKI-DOU: The Invincible Samurai Part 2 mit sehr langem Namen für den Rand'
const LISTE = {
  70302573: { titel: 'Sword Art Online', asId: '5000', staffeln: [staffel(1, 25), staffel(2, 24, { zustand: 'erneut', seit: '2026-09-01' }), staffel(3, 24, { offen: false })] },
  80243876: { titel: 'Berserk', staffeln: [staffel(1, 25)] },
  81186100: { titel: 'Testreihe', wiedervorlage: 'Zweite Quelle widerspricht', asId: '7', staffeln: [staffel(1, 12)] },
  81000001: { titel: 'Ein Film', staffeln: [{ nr: 1, folgen: 1, film: true, offen: true, id: 1 }] },
  81000002: { titel: 'Reihe mit Film', staffeln: [staffel(1, 6), { nr: 2, folgen: 1, film: true, offen: true, id: 2 }] },
  81000003: { titel: 'Ohne Folgen', staffeln: [staffel(1, 0)] },
  81000004: { titel: 'BAKI Part', staffeln: [staffel(1, 10, { erste: 1, id: 41 }), staffel(2, 5, { ausserhalb: true, name: langerName, erste: 11, id: 42 })] },
  81000005: { titel: '', staffeln: [staffel(1, 3, { erste: 5 }), staffel(2, 4, { erste: NaN })] },
  81000006: { titel: 'Gerechnet', laut: 'anbieter-gerechnet', staffeln: [staffel(1, 25, { erste: 1, id: 61 }), staffel(1, 1, { erste: 26, id: 62, offen: false })] },
  81000007: { titel: 'Zwei offene', staffeln: [staffel(1, 3), staffel(1, 2, { erste: 4, id: 72 }), staffel(2, 5)] },
}
const MELDUNGEN = "const m = (am) => ({ am, mit: am, staffel: 1 }); MELDUNGEN.set('70302573', { jeFolge: new Map(), jeNummer: new Map([[1, m('2026-09-01')], [2, m('2026-09-02')], [3, m('')], [30, m('2026-09-03')]]), jePaar: new Map() }); MELDUNGEN.set('81000004', { jeFolge: new Map(), jeNummer: new Map([[1, m('2026-09-01')], [11, m('2026-09-05')]]), jePaar: new Map() })"
const BIS = Number.MAX_SAFE_INTEGER
const KLEIN = { 80243876: LISTE[80243876], 81186100: LISTE[81186100] }
const SZENARIEN = [
  { name: 'ohne-stand', start: {}, vor: '' },
  { name: 'erledigt-zurueck-meldungen', start: { erledigt: { 70302573: ['tot'], 81186100: ['tot'], 81000001: ['Film'], 81000002: ['Film 2'] }, netflixZurueckgestellt: { 80243876: { grund: 'Erinnern', bis: BIS }, 81000003: { grund: 'x', bis: BIS } } }, vor: MELDUNGEN },
  { name: 'anbieterzaehlung', start: {}, vor: 'anbieterStaffeln = { 81000007: [{ nr: 1, folgen: 5, erste: 1 }, { nr: 2, folgen: 5, erste: 6 }], 70302573: [{ nr: 1, folgen: 73, erste: 1 }] }' },
  { name: 'zweimal-offen', start: {}, vor: '', liste: KLEIN, zweimal: true },
  { name: 'offline-mit-knopf', start: {}, vor: 'globalThis.akKontext.lebt = () => false', liste: KLEIN },
  { name: 'offline-ohne-knopf', start: {}, vor: 'globalThis.akKontext.lebt = () => false; uebersichtKnopf = null', liste: KLEIN },
  { name: 'speicher-wirft', start: { erledigt: { 80243876: ['tot'] } }, vor: 'chrome.storage.local.get = async () => { throw new Error("weg") }', liste: KLEIN, speicherDicht: true },
]
const KLICK_KLASSEN = ['ak-tot', 'ak-staffel-weg', 'ak-titel', 'ak-zeile', 'ak-quelle']

async function szenario(s) {
  const seite = lade('/title/81186100', s.liste ?? LISTE, '', s.start)
  await warten()
  const u = seite.umgebung
  const ctx = vm.createContext(u)
  const aufrufe = []
  u.fetch = async (adresse, init) => {
    aufrufe.push({ adresse: String(adresse), methode: init?.method ?? 'GET', body: init?.body ?? null })
    return { ok: true, status: 200, json: async () => ({ anbieter: [] }), text: async () => '' }
  }
  const timer = []
  u.setTimeout = (fn, ms) => { timer.push({ fn, ms }); return timer.length }
  if (s.vor) vm.runInContext(s.vor, ctx)
  await vm.runInContext('dialogOeffnen()', ctx)
  if (s.zweimal) await vm.runInContext('dialogOeffnen()', ctx)
  const dialog = seite.body.kinder.filter((k) => k.className === 'ak-dialog').pop()
  const rahmen = seriell(seite.body, 'ak-liste')
  const speicherLesen = () => u.chrome.storage.local.get(null).catch((e) => 'WURF ' + e.message)
  if (!dialog) return { name: s.name, rahmen, liste: null, klicks: [], aufrufe, speicher: await speicherLesen() }
  const liste = seriell(suche(dialog, 'ak-liste'))
  const klick = (ziel, closest) => {
    ziel.closest = closest ?? (() => (ziel.tagName === 'A' || ziel.tagName === 'BUTTON' ? ziel : null))
    vm.runInContext('akKlickVerteilen', ctx)({ target: ziel, stopPropagation() {}, preventDefault() {} })
  }
  const klicks = []
  const ziele = alleElemente(dialog).filter((el) => KLICK_KLASSEN.some((k) => String(el.className).split(/\s+/).includes(k)))
  for (const ziel of ziele) {
    const eintrag = { ziel: `${ziel.className}|${ziel.textContent}` }
    for (const schritt of ['erst', 'zweit', 'frist', 'dritt']) {
      if (schritt === 'frist') { eintrag.fristen = timer.map((t) => t.ms); for (const t of timer.splice(0)) t.fn() } else klick(ziel)
      await warten()
      eintrag[schritt] = [ziel.textContent, ziel.disabled ?? null, [...(ziel.classList?._ ?? [])], { ...(ziel.dataset ?? {}) }]
    }
    klicks.push(eintrag)
  }
  const zeilen = alleElemente(dialog).filter((el) => String(el.className).split(/\s+/).includes('ak-zeile'))
  for (const z of zeilen) { klick(z, () => null); await warten() }
  return { name: s.name, rahmen, liste, klicks, aufrufe, speicher: await speicherLesen() }
}

async function main() {
  const ergebnis = []
  for (const s of SZENARIEN) ergebnis.push(await szenario(s))
  if (process.argv[2] === '--schreiben') {
    writeFileSync(process.argv[3], JSON.stringify(ergebnis, null, 1) + '\n')
    console.log('geschrieben:', process.argv[3], ergebnis.map((e) => `${e.name} ${e.klicks.length} Ziele`).join(', '))
    return
  }
  const erwartet = JSON.parse(readFileSync(`${__dirname}/netflix-liste.golden.json`, 'utf8'))
  const rot = []
  for (const e of ergebnis) {
    const soll = erwartet.find((x) => x.name === e.name)
    const teile = ['rahmen', 'liste', 'klicks', 'aufrufe', 'speicher']
    for (const t of teile) {
      const ok = isDeepStrictEqual(JSON.parse(JSON.stringify(e[t])), soll?.[t])
      console.log(`  ${ok ? '✓' : '✗'} ${e.name}: ${t}`)
      if (!ok) rot.push(`${e.name}:${t}`)
    }
  }
  const zahlen = ergebnis.slice(0, 3).map((e) => e.klicks.length)
  const mind = zahlen.every((n) => n > 30)
  console.log(`  ${mind ? '✓' : '✗'} je Szenario mehr als 30 Klickziele (${zahlen.join(', ')})`)
  if (!mind) rot.push('zu wenige Klickziele')
  if (rot.length) {
    console.error(`\n${rot.length} Abweichung(en): ${rot.join(', ')}`)
    process.exit(1)
  }
  console.log('\nPrüfliste gegen den Stand vor dem Umbau: alle Zusicherungen erfüllt.')
}
main()
