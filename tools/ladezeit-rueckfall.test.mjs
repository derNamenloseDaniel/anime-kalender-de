/**
 * tools/ladezeit-rueckfall.mjs: Regel, Verlauf aus Artefakt-ZIPs, Meldung als Issue bzw. Kommentar, Exit ohne Rot und die Verdrahtung in ladezeiten.yml.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { parse } from 'yaml'
import { lauf, leseVerlauf, lcpJeSeite, marke, mergeZeilen, rueckfaelle } from './ladezeit-rueckfall.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}

const verlauf = (werte, seite = 'A') => new Map(Object.entries(werte).map(([t, w]) => [`2026-12-${t}`, { lcp: { [seite]: w }, sha: `sha${t}` }]))
const HEUTE = '2026-12-20'
const funde = (werte, seite) => rueckfaelle(verlauf(werte, seite), HEUTE)

const zwei = funde({ 15: 1000, 16: 1050, 17: 1000, 18: 1080, 19: 1200, 20: 1300 })
pruefe('zwei Tage in Folge über 10 %: Fund mit bestem Wert, letztem gutem Tag und Prozent', zwei.length === 1 && zwei[0].best === 1000 && zwei[0].bestTag === '2026-12-15' && zwei[0].gut === '2026-12-18' && zwei[0].prozent === 30, zwei)
pruefe('nur heute über der Schwelle: kein Fund', funde({ 17: 1000, 18: 1000, 19: 1050, 20: 1300 }).length === 0)
pruefe('nur gestern über der Schwelle: kein Fund', funde({ 17: 1000, 18: 1000, 19: 1300, 20: 1050 }).length === 0)
pruefe('genau 10 % ist noch kein Fund', funde({ 17: 1000, 18: 1000, 19: 1100, 20: 1100 }).length === 0)
pruefe('gestern fehlt (Lücke): kein Fund', funde({ 17: 1000, 18: 1000, 20: 1300 }).length === 0)
pruefe('nur ein Vergleichstag: kein Fund', funde({ 18: 1000, 19: 1300, 20: 1300 }).length === 0)
pruefe('gestern zählt nicht als bester Wert', funde({ 17: 1000, 18: 1000, 19: 900, 20: 1300 }).length === 0)
pruefe('Fenster 14 Tage: älterer Bestwert zählt nicht', funde({ '05': 500, 17: 1000, 18: 1000, 19: 1000, 20: 1000 }).length === 0)
pruefe('Fenster 14 Tage: der 14. Tag davor zählt', funde({ '06': 500, 17: 1000, 19: 1000, 20: 1000 }).length === 1)
pruefe('Titel: 20 % reichen nicht (Schwankung), 30 % schon', funde({ 17: 1000, 18: 1000, 19: 1200, 20: 1200 }, 'Titel').length === 0 && funde({ 17: 1000, 18: 1000, 19: 1300, 20: 1300 }, 'Titel').length === 1)

pruefe('lcpJeSeite: nur Zahlen', JSON.stringify(lcpJeSeite({ ergebnis: { A: { lcp: 5 }, B: {}, C: { lcp: null } } })) === '{"A":5}')
pruefe('mergeZeilen: PR-Nummer und Art, neueste zuerst, Bot-Commits ohne PR weg',
  JSON.stringify(mergeZeilen(['feat(x): a (#1)', 'data: stündlich', 'Fix ohne Art (#3)'])) === JSON.stringify(['#3', '#1 feat(x)']), mergeZeilen(['feat(x): a (#1)', 'data: stündlich', 'Fix ohne Art (#3)']))
const viele = mergeZeilen(Array.from({ length: 45 }, (_, i) => `fix: x (#${i + 1})`))
pruefe('mergeZeilen: höchstens 40 und Rest als Zahl', viele.length === 41 && viele[0] === '#45 fix' && viele[40] === '… und 5 ältere', viele.slice(38))

/** Ein ZIP mit einer deflate-Datei, so klein wie zip-lesen es braucht. */
function zipMit(name, text) {
  const roh = deflateRawSync(Buffer.from(text))
  const n = Buffer.from(name)
  const lokal = Buffer.alloc(30)
  lokal.writeUInt32LE(0x04034b50, 0)
  lokal.writeUInt16LE(8, 8)
  lokal.writeUInt32LE(roh.length, 18)
  lokal.writeUInt32LE(Buffer.byteLength(text), 22)
  lokal.writeUInt16LE(n.length, 26)
  const zentral = Buffer.alloc(46)
  zentral.writeUInt32LE(0x02014b50, 0)
  zentral.writeUInt16LE(8, 10)
  zentral.writeUInt32LE(roh.length, 20)
  zentral.writeUInt32LE(Buffer.byteLength(text), 24)
  zentral.writeUInt16LE(n.length, 28)
  const ende = Buffer.alloc(22)
  ende.writeUInt32LE(0x06054b50, 0)
  ende.writeUInt16LE(1, 8)
  ende.writeUInt16LE(1, 10)
  ende.writeUInt32LE(46 + n.length, 12)
  ende.writeUInt32LE(30 + n.length + roh.length, 16)
  return Buffer.concat([lokal, n, roh, zentral, n, ende])
}

const art = (id, tag, extra = {}) => ({ id, created_at: `2026-12-${tag}T16:10:00Z`, expired: false, workflow_run: { head_branch: 'main', head_sha: `sha${id}` }, ...extra })
const ARTEFAKTE = [art(1, '17'), art(2, '18'), art(3, '19'), art(4, '19', { created_at: '2026-12-19T17:00:00Z' }), art(5, '20'), art(6, '16', { expired: true }), art(7, '15', { workflow_run: { head_branch: 'x', head_sha: 'z' } })]
const LCP = { 1: 1000, 2: 1000, 3: 1000, 4: 1300 }
const zipVon = (pfad) => zipMit('lighthouse-live.json', JSON.stringify({ ergebnis: { A: { lcp: LCP[/artifacts\/(\d+)\//.exec(pfad)[1]] } } }))
const apiVon = (betreffe) => (pfad) => (pfad.includes('/artifacts?') ? { artifacts: ARTEFAKTE } : { commits: betreffe.map((m) => ({ commit: { message: `${m}\n\nRumpf` } })) })
const { tage, unlesbar } = leseVerlauf({ repo: 'o/r', heute: HEUTE, api: apiVon([]), zip: zipVon })
pruefe('Verlauf: alles lesbar, nichts gezählt', unlesbar.length === 0, unlesbar)
const mitKaputtem = leseVerlauf({ repo: 'o/r', heute: HEUTE, api: apiVon([]), zip: (p) => (p.includes('artifacts/2/') ? Buffer.from('kein zip') : p.includes('artifacts/1/') ? zipMit('anderes.json', '{}') : zipVon(p)) })
pruefe('Verlauf: kaputtes ZIP und fehlende Datei werden übersprungen und gezählt, der Rest bleibt', [...mitKaputtem.tage.keys()].join() === '2026-12-19' && mitKaputtem.unlesbar.length === 2 && mitKaputtem.unlesbar[0].startsWith('2026-12-17'), mitKaputtem.unlesbar)
pruefe('Verlauf: je Tag der letzte Lauf auf main, ohne heute, abgelaufene und fremde Zweige', [...tage.keys()].join() === '2026-12-17,2026-12-18,2026-12-19' && tage.get('2026-12-19').lcp.A === 1300 && tage.get('2026-12-19').sha === 'sha4', [...tage])

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rueckfall-'))
const datei = path.join(tmp, 'lighthouse-live.json')
fs.writeFileSync(datei, JSON.stringify({ ergebnis: { A: { lcp: 1400 } } }))
const env = { GITHUB_REPOSITORY: 'o/r', GITHUB_SHA: 'heute-sha', GITHUB_REF_NAME: 'main' }
const jetzt = new Date('2026-12-20T16:10:00Z')
async function durchlauf({ offene = [], kommentare = [], api = apiVon(['fix: x (#9)']), umgebung = env, zip = zipVon } = {}) {
  const aufrufe = []
  const ausgaben = []
  const gh = async (args) => {
    aufrufe.push(args.join(' '))
    if (args.includes('POST') && args.some((a) => a.endsWith('/issues'))) return { code: 0, out: '{"number":5,"html_url":"u"}' }
    if (args[1].includes('/comments?')) return { code: 0, out: JSON.stringify(kommentare) }
    if (args[1].includes('labels=auftrag')) return { code: 0, out: JSON.stringify(offene) }
    return { code: 0, out: '{}' }
  }
  await lauf({ datei, env: umgebung, jetzt, holeApi: api, holeZip: zip, gh, ausgabe: (z) => ausgaben.push(z) })
  return { aufrufe, ausgaben }
}

const neu = await durchlauf()
const anlage = neu.aufrufe.find((a) => a.includes('POST repos/') && a.includes('/issues -f title='))
pruefe('ohne offenes Issue: Auftrag mit Label, Seite, Werten, Merge und Vergleich', Boolean(anlage) && /title=Ladezeit-Rückfall: LCP A/.test(anlage) && anlage.includes('labels[]=auftrag') && anlage.includes('heute 1,4 s') && anlage.includes('bester Wert 1,0 s am 2026-12-17') && anlage.includes('- #9 fix') && anlage.includes('compare/sha2...heute-sha') && neu.ausgaben[0].includes('(neu)'), neu)
const offen = { number: 3, state: 'open', title: 'Ladezeit-Rückfall: LCP B', body: marke('B') }
const kom = await durchlauf({ offene: [offen] })
pruefe('offenes Issue ohne diese Seite: Kommentar', kom.aufrufe.some((a) => a.includes('POST repos/o/r/issues/3/comments') && a.includes('**A**')) && !kom.aufrufe.some((a) => a.includes('/issues -f title=')), kom)
const bekannt = await durchlauf({ offene: [offen], kommentare: [{ body: `x ${marke('A')}` }] })
pruefe('Seite schon gemeldet: nichts Neues geschrieben', !bekannt.aufrufe.some((a) => a.includes('POST')) && bekannt.ausgaben[0].includes('(bekannt)'), bekannt)
pruefe('fremdes Auftrags-Issue zählt nicht als offenes', (await durchlauf({ offene: [{ number: 3, state: 'open', title: 'Anderes', body: '' }] })).aufrufe.some((a) => a.includes('/issues -f title=')))
// Tag 2 nach dem Schließen: letzter guter Tag ist der 18.12.
const zu = (closed_at, seite = 'A') => ({ number: 4, state: 'closed', closed_at, title: 'Ladezeit-Rückfall: LCP', body: marke(seite) })
const nachSchluss = await durchlauf({ offene: [zu('2026-12-19T20:00:00Z')] })
pruefe('geschlossen nach dem letzten guten Tag: kein neues Issue', !nachSchluss.aufrufe.some((a) => a.includes('POST')) && nachSchluss.ausgaben[0].includes('(bekannt)'), nachSchluss)
pruefe('geschlossen vor dem letzten guten Tag (behoben, neuer Rückfall): neues Issue', (await durchlauf({ offene: [zu('2026-12-17T20:00:00Z')] })).aufrufe.some((a) => a.includes('/issues -f title=')))
pruefe('geschlossen am letzten guten Tag selbst: neues Issue', (await durchlauf({ offene: [zu('2026-12-18T10:00:00Z')] })).aufrufe.some((a) => a.includes('/issues -f title=')))
pruefe('geschlossenes Issue einer anderen Seite: neues Issue', (await durchlauf({ offene: [zu('2026-12-19T20:00:00Z', 'B')] })).aufrufe.some((a) => a.includes('/issues -f title=')))
pruefe('Abfrage schließt geschlossene Issues ein', neu.aufrufe.some((a) => a.includes('state=all')))

const zweig = await durchlauf({ umgebung: { ...env, GITHUB_REF_NAME: 'feat/x' } })
pruefe('anderer Zweig als main: rechnet, schreibt nichts', zweig.aufrufe.length === 0 && zweig.ausgaben[0].includes('(trocken, nicht main)'), zweig)
const einTagKaputt = await durchlauf({ zip: (p) => (p.includes('artifacts/1/') ? Buffer.from('x') : zipVon(p)) })
pruefe('ein unlesbarer Vortag: Warnung, und die Prüfung läuft weiter', einTagKaputt.ausgaben[0].startsWith('::warning::ladezeit-rueckfall: 1 Vortag') && einTagKaputt.ausgaben.length === 2, einTagKaputt.ausgaben)

const seiten = []
const lang = await durchlauf({ api: (p) => {
  if (!p.includes('/compare/')) return apiVon([])(p)
  seiten.push(/page=(\d+)$/.exec(p)[1])
  return { total_commits: 600, commits: [{ commit: { message: `fix: s${seiten.at(-1)} (#${seiten.at(-1)})` } }] }
} })
pruefe('mehr als 250 Commits: die letzte Seite liefert die Merges', seiten.join() === '1,3' && lang.aufrufe.some((a) => a.includes('- #3 fix')), seiten)

const kaputt = await durchlauf({ api: () => { throw new Error('HTTP 502') } })
pruefe('API-Fehler: Warnung statt Abbruch', kaputt.ausgaben.length === 1 && kaputt.ausgaben[0].startsWith('::warning::ladezeit-rueckfall: nicht geprüft (HTTP 502)'), kaputt)
const ohneListe = await durchlauf({ api: (pfad) => (pfad.includes('/compare/') ? (() => { throw new Error('x') })() : apiVon([])(pfad)) })
pruefe('Merges nicht lesbar: Meldung trotzdem', ohneListe.aufrufe.some((a) => a.includes('Liste nicht lesbar')), ohneListe)

const prozess = spawnSync(process.execPath, [path.join(import.meta.dirname, 'ladezeit-rueckfall.mjs'), path.join(tmp, 'gibt-es-nicht.json')], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'o/r' }, timeout: 60_000 })
pruefe('Prozess: fehlende Messdatei ergibt Exit 0 mit Warnung', prozess.status === 0 && prozess.stdout.includes('::warning::ladezeit-rueckfall'), prozess.stdout + prozess.stderr)
fs.rmSync(tmp, { recursive: true, force: true })

const wf = parse(fs.readFileSync(new URL('../.github/workflows/ladezeiten.yml', import.meta.url), 'utf8'))
const schritte = wf.jobs.live.steps
const i = schritte.findIndex((s) => s.run === 'node tools/ladezeit-rueckfall.mjs ergebnis/lighthouse-live.json')
const messen = schritte.findIndex((s) => String(s.run).includes('lighthouse-messen.mjs') && s.run.includes('--ausgabe ergebnis/lighthouse-live.json'))
pruefe('Workflow: nach der Messung, auch nach rotem Lighthouse, mit Token', messen >= 0 && i > messen && schritte[i].if === '${{ !cancelled() }}' && schritte[i].env.GH_TOKEN === '${{ secrets.GITHUB_TOKEN }}', schritte[i])
pruefe('Workflow: Rechte des Jobs live', wf.jobs.live.permissions.issues === 'write' && wf.jobs.live.permissions.actions === 'read' && wf.permissions.contents === 'read', wf.jobs.live.permissions)

if (fehler.length) {
  console.error(`ladezeit-rueckfall: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('ladezeit-rueckfall: alles in Ordnung')
