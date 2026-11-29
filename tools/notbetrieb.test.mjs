/** Test des Notbetrieb-Wächters (tools/notbetrieb.mjs): Urteile aus festen Werten, Verlauf des 28.11.2026 als Zeitreihe, Entprellung, Deploy-Prüfung, Exit-Codes. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beurteile, ersterFaelliger, githubUrteil, liveUrteil, melde, tick, vorDeploy } from './notbetrieb.mjs'

const MIN = 60000
const T0 = Date.UTC(2026, 10, 28, 17, 0)
const iso = (ms) => new Date(ms).toISOString()

// githubUrteil: 404 an Konto ODER Repo markiert; 403/429/Timeout sind Nichtauskunft; Netzfehler zählt nur bei erreichbarem Internet.
assert.equal(githubUrteil([{ status: 404 }, { status: 404 }]), 'markiert')
assert.equal(githubUrteil([{ status: 200 }, { status: 404 }]), 'markiert')
assert.equal(githubUrteil([{ status: 404 }, { status: 200 }]), 'markiert')
assert.equal(githubUrteil([{ status: 200 }, { status: 200 }]), 'ok')
assert.equal(githubUrteil([{ status: 200 }, { status: 403 }]), 'ok')
assert.equal(githubUrteil([{ status: 403 }, { status: 429 }]), 'unklar')
assert.equal(githubUrteil([{ status: 403 }, { status: 403 }]), 'unklar')
assert.equal(githubUrteil([{ status: 503 }, { status: 200 }]), 'ausfall')
assert.equal(githubUrteil([{ status: 500 }, { status: 200 }]), 'ausfall')
assert.equal(githubUrteil([{ status: 499 }, { status: 200 }]), 'ok')
assert.equal(githubUrteil([{ status: null }, { status: null }], true), 'ausfall')
assert.equal(githubUrteil([{ status: null }, { status: null }], false), 'unklar')

// liveUrteil
const jetzt = T0 + 600 * MIN
const meta = (ms) => ({ status: 200, text: JSON.stringify({ generatedAt: iso(ms) }) })
assert.deepEqual(liveUrteil(meta(jetzt - 181 * MIN), jetzt), { art: 'alter', min: 181 })
assert.deepEqual(liveUrteil({ status: 404, text: '' }, jetzt), { art: 'weg' })
assert.equal(liveUrteil(null, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 500, text: '' }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 500, text: meta(jetzt - 400 * MIN).text }, jetzt).art, 'unklar', 'Fehlerseite mit lesbarem Rumpf zählt nicht')
assert.equal(liveUrteil({ status: 403, text: meta(jetzt - 400 * MIN).text }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 403, text: '' }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 200, text: 'kein json' }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 200, text: '{}' }, jetzt).art, 'unklar')
assert.equal(liveUrteil(meta(jetzt + 60 * MIN), jetzt).art, 'unklar')

// beurteile: Grenzen je Bedingung einzeln
const syncOk = T0 - 10 * MIN
const z = (extra) => ({ schlechtSeit: T0, letzterNotlauf: null, syncAm: syncOk, ...extra })
const alt = { art: 'alter', min: 400 }
const b = (o) => beurteile({ jetzt: T0 + 121 * MIN, github: 'markiert', live: alt, zustand: z(), ...o })
assert.equal(b().aktion, 'fahren')
assert.equal(b({ jetzt: T0 + 120 * MIN }).aktion, 'nichts', 'genau 120 min reichen nicht')
assert.equal(b({ live: { art: 'alter', min: 180 } }).aktion, 'nichts', 'genau 180 min reichen nicht')
assert.equal(b({ live: { art: 'alter', min: 181 } }).aktion, 'fahren')
assert.equal(b({ live: { art: 'weg' } }).aktion, 'fahren')
assert.equal(b({ live: { art: 'unklar', grund: 'x' } }).aktion, 'nichts')
assert.equal(b({ github: 'ausfall' }).aktion, 'fahren')
assert.equal(b({ github: 'ok' }).aktion, 'nichts')
assert.equal(b({ github: 'ok' }).zustand.schlechtSeit, null, 'ok setzt die Uhr zurück')
assert.equal(b({ github: 'unklar' }).zustand.schlechtSeit, T0, 'unklar lässt die Uhr stehen')
assert.equal(b({ github: 'unklar' }).aktion, 'nichts')
assert.equal(beurteile({ jetzt: T0, github: 'markiert', live: alt, zustand: z({ schlechtSeit: null }) }).zustand.schlechtSeit, T0, 'erste schlechte Messung startet die Uhr')
assert.equal(b({ zustand: z({ letzterNotlauf: T0 + 100 * MIN }) }).aktion, 'nichts', 'Mindestabstand 60 min')
assert.equal(b({ zustand: z({ letzterNotlauf: T0 + 61 * MIN }) }).aktion, 'fahren')
assert.equal(b({ zustand: z({ syncAm: null }) }).aktion, 'gesperrt')
assert.equal(b({ zustand: z({ syncAm: T0 - 361 * MIN }) }).aktion, 'gesperrt', 'Abgleich über 6 h vor dem Ausfall')
assert.equal(b({ zustand: z({ syncAm: T0 - 360 * MIN }) }).aktion, 'fahren')
assert.equal(ersterFaelliger(T0, {}), 'taeglich')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN, adn: T0 - 60 * MIN, stuendlich: T0 - 30 * MIN }), 'stuendlich', 'nichts fällig: stündlich')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN }), 'adn')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 23 * 60 * MIN, adn: T0 - 60 * MIN, stuendlich: T0 - 30 * MIN }), 'stuendlich', 'täglich erst nach 24 h')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 24 * 60 * MIN, adn: T0 - 60 * MIN }), 'taeglich', 'genau 24 h ist fällig')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN, adn: T0 - 360 * MIN }), 'adn', 'genau 6 h ist fällig')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN, adn: T0 - 359 * MIN, stuendlich: T0 - 90 * MIN }), 'stuendlich')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN, adn: T0 - 60 * MIN, stuendlich: T0 - 61 * MIN }), 'stuendlich')

// Umwelt für tick: Weltzustand je Zeitpunkt, Aufrufe werden aufgezeichnet.
function umwelt(dir, welt, jetztMs, aufgezeichnet, extra = {}) {
  const { konto, repo, metaAntwort } = welt(jetztMs)
  return {
    dir,
    jetzt: jetztMs,
    env: { LAUF_TOKEN: 'test-token' },
    siteUrl: 'https://seite.test',
    simuliere: false,
    log: (zeile) => aufgezeichnet.logs.push(zeile),
    sync: () => { aufgezeichnet.syncs += 1; return 0 },
    laufe: (art, env) => { aufgezeichnet.laeufe.push({ art, env }); return extra.exit ?? 0 },
    fetchFn: async (url, opt = {}) => {
      if (opt.method === 'POST') { aufgezeichnet.meldungen.push({ url, token: opt.headers['x-lauf-token'], body: JSON.parse(opt.body) }); return { status: 200, text: async () => '{}' } }
      const antwort = url.includes('/users/') ? konto : url.includes('/repos/') ? repo : metaAntwort
      if (antwort === null) throw new Error('Netz')
      return { status: antwort.status, text: async () => antwort.text ?? '' }
    },
  }
}
const neuAuf = () => ({ logs: [], syncs: 0, laeufe: [], meldungen: [] })

// Der 28.11.2026 (UTC, aus dem Lagebuch: Konto ab 17:51Z 404, Domain 404 bis 20:54Z, danach Worker mit meta von 17:19Z): ein Tick alle 30 min.
{
  const dir = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  writeFileSync(join(dir, 'scharf'), '')
  writeFileSync(join(dir, 'sync.json'), JSON.stringify({ am: Date.UTC(2026, 10, 28, 17, 30) }))
  const at = (h, m) => Date.UTC(2026, 10, 28, h, m)
  const welt = (t) => ({
    konto: t >= at(17, 51) ? { status: 404 } : { status: 200 },
    repo: t >= at(17, 51) ? { status: 404 } : { status: 200 },
    metaAntwort: t < at(20, 54) ? { status: 404 } : meta(at(17, 19)),
  })
  const ergebnis = {}
  for (let t = at(17, 30); t <= at(21, 30); t += 30 * MIN) {
    const auf = neuAuf()
    ergebnis[iso(t).slice(11, 16)] = { aktion: await tick(umwelt(dir, welt, t, auf)), laeufe: auf.laeufe.length, meldungen: auf.meldungen.length, syncs: auf.syncs }
  }
  const fahrten = Object.entries(ergebnis).filter(([, e]) => e.aktion === 'fahren').map(([k]) => k)
  assert.deepEqual(fahrten, ['20:30', '21:30'], `Notlauf erst nach 2 h Ausfall (Uhr ab erster schlechter Messung 18:00), Abstand 60 min: ${JSON.stringify(ergebnis)}`)
  assert.equal(ergebnis['17:30'].syncs, 1, 'solange GitHub ok ist, gleicht er mit main ab')
  assert.equal(ergebnis['18:00'].syncs, 0, 'bei markiertem Konto kein Abgleich')
  assert.equal(ergebnis['20:00'].aktion, 'nichts', '120 min reichen nicht')
  assert.equal(ergebnis['21:00'].aktion, 'nichts', 'Mindestabstand')
  rmSync(dir, { recursive: true })
}

// Schalter aus: nur melden (einmal, entprellt), nie starten; zwei Ticks, eine Meldung. GitHub zurück: ein Abschluss, dann Ruhe.
{
  const dir = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  writeFileSync(join(dir, 'sync.json'), JSON.stringify({ am: T0 - 60 * MIN }))
  const schlecht = () => ({ konto: { status: 404 }, repo: { status: 404 }, metaAntwort: meta(T0 - 400 * MIN) })
  const a1 = neuAuf(), a2 = neuAuf(), a3 = neuAuf(), a4 = neuAuf()
  await tick(umwelt(dir, schlecht, T0, a1))
  assert.equal(await tick(umwelt(dir, schlecht, T0 + 121 * MIN, a2)), 'fahren')
  assert.equal(a2.laeufe.length, 0, 'Schalter aus startet nichts')
  assert.equal(a2.meldungen.length, 1)
  assert.match(a2.meldungen[0].body.notiz, /TROCKEN/)
  assert.equal(a2.meldungen[0].body.workflow, 'VM-Notbetrieb')
  assert.equal(a2.meldungen[0].token, 'test-token')
  await tick(umwelt(dir, schlecht, T0 + 152 * MIN, a3))
  assert.equal(a3.meldungen.length, 0, 'gleiche Meldung nicht noch einmal')
  const gut = () => ({ konto: { status: 200 }, repo: { status: 200 }, metaAntwort: meta(T0 + 200 * MIN) })
  await tick(umwelt(dir, gut, T0 + 200 * MIN, a4))
  assert.equal(a4.meldungen.length, 1)
  assert.equal(a4.meldungen[0].body.zustand, 'ok')
  assert.equal(a4.meldungen[0].body.lauf_id, a2.meldungen[0].body.lauf_id, 'dieselbe Kennung wie die Ausfall-Meldung')
  const a5 = neuAuf()
  await tick(umwelt(dir, gut, T0 + 230 * MIN, a5))
  assert.equal(a5.meldungen.length, 0)
  // Zweiter Ausfall nach dem Ende: neue Kennung, sonst überschriebe er die Abschlusszeile des ersten.
  const a6 = neuAuf(), a7 = neuAuf()
  await tick(umwelt(dir, schlecht, T0 + 1000 * MIN, a6))
  await tick(umwelt(dir, schlecht, T0 + 1121 * MIN, a7))
  assert.equal(a7.meldungen.length, 1)
  assert.notEqual(a7.meldungen[0].body.lauf_id, a2.meldungen[0].body.lauf_id)
  assert.match(a7.meldungen[0].body.lauf_id, /^notbetrieb-2026-11-29T/)
  rmSync(dir, { recursive: true })
}

// Riegel gegen veralteten Stand: ohne Abgleich vor dem Ausfall kein Lauf, eine Meldung; in der Simulation keine Meldung.
{
  const dir = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  writeFileSync(join(dir, 'scharf'), '')
  const schlecht = () => ({ konto: { status: 404 }, repo: { status: 404 }, metaAntwort: { status: 404 } })
  await tick(umwelt(dir, schlecht, T0, neuAuf()))
  const a = neuAuf()
  assert.equal(await tick(umwelt(dir, schlecht, T0 + 130 * MIN, a)), 'gesperrt')
  assert.equal(a.laeufe.length, 0)
  assert.equal(a.meldungen.length, 1)
  assert.match(a.meldungen[0].body.notiz, /GESPERRT/)
  const dir2 = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  const s = neuAuf()
  assert.equal(await tick({ ...umwelt(dir2, schlecht, T0, s), simuliere: true }), 'gesperrt')
  assert.equal(s.meldungen.length, 0)
  rmSync(dir, { recursive: true })
  rmSync(dir2, { recursive: true })
}

// Scharf: Lauf wird mit NOTBETRIEB=1 gestartet, Fehler-Exit erscheint in der Meldung; Simulation: Lauf mit Simulationsmarke, keine Meldung, kein state.json.
{
  const dir = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  writeFileSync(join(dir, 'scharf'), '')
  writeFileSync(join(dir, 'sync.json'), JSON.stringify({ am: T0 - 60 * MIN }))
  const schlecht = () => ({ konto: { status: 404 }, repo: { status: 404 }, metaAntwort: { status: 404 } })
  await tick(umwelt(dir, schlecht, T0, neuAuf()))
  const a = neuAuf()
  await tick(umwelt(dir, schlecht, T0 + 130 * MIN, a, { exit: 7 }))
  assert.equal(a.laeufe.length, 1)
  assert.equal(a.laeufe[0].art, 'taeglich')
  assert.equal(a.laeufe[0].env.NOTBETRIEB, '1')
  assert.equal(a.laeufe[0].env.AK_NOTBETRIEB_SIM, undefined)
  assert.match(a.meldungen.at(-1).body.notiz, /ROT \(Exit 7\)/)
  const dir2 = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  writeFileSync(join(dir2, 'sync.json'), JSON.stringify({ am: T0 - 60 * MIN }))
  const gut = () => ({ konto: { status: 200 }, repo: { status: 200 }, metaAntwort: meta(T0) })
  const s = neuAuf()
  const u = { ...umwelt(dir2, gut, T0, s), simuliere: true, art: 'bau' }
  assert.equal(await tick(u), 'fahren')
  assert.equal(s.laeufe.length, 1)
  assert.equal(s.laeufe[0].art, 'bau')
  assert.equal(s.laeufe[0].env.AK_NOTBETRIEB_SIM, '1')
  assert.equal(s.meldungen.length, 0)
  assert.equal(s.syncs, 0)
  assert.equal(existsSync(join(dir2, 'state.json')), false)
  rmSync(dir, { recursive: true })
  rmSync(dir2, { recursive: true })
}

// vorDeploy
{
  const dir = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  const lauf = (welt, env = {}) => vorDeploy({ ...umwelt(dir, () => welt, T0 + 600 * MIN, neuAuf()), env })
  const schlecht = { konto: { status: 404 }, repo: { status: 404 } }
  assert.equal(await lauf({ ...schlecht, metaAntwort: { status: 404 } }), 4, 'Schalter aus')
  writeFileSync(join(dir, 'scharf'), '')
  assert.equal(await lauf({ ...schlecht, metaAntwort: { status: 404 } }, { AK_NOTBETRIEB_SIM: '1' }), 4, 'Simulation')
  assert.equal(await lauf({ ...schlecht, metaAntwort: { status: 404 } }), 0)
  assert.equal(await lauf({ ...schlecht, metaAntwort: meta(T0 + 600 * MIN - 31 * MIN) }), 0)
  assert.equal(await lauf({ ...schlecht, metaAntwort: meta(T0 + 600 * MIN - 30 * MIN) }), 3, 'frisch: jemand hat gerade ausgeliefert')
  assert.equal(await lauf({ ...schlecht, metaAntwort: { status: 500 } }), 3, 'Live unklar')
  assert.equal(await lauf({ konto: { status: 200 }, repo: { status: 200 }, metaAntwort: { status: 404 } }), 3, 'GitHub wieder da')
  assert.equal(await lauf({ konto: { status: 403 }, repo: { status: 429 }, metaAntwort: { status: 404 } }), 3, 'GitHub unklar')
  assert.equal(await lauf({ konto: { status: 503 }, repo: { status: 200 }, metaAntwort: meta(T0) }), 0, 'API-Ausfall')
  rmSync(dir, { recursive: true })
}

// melde: ohne Token wird nichts gesendet
assert.match(await melde({ fetchFn: () => { throw new Error('darf nicht gerufen werden') }, env: {}, laufId: 'x', zustand: 'ok', notiz: 'n' }), /ohne LAUF_TOKEN/)

// Prozess: Exit-Codes der Kommandozeile
{
  const dir = mkdtempSync(join(tmpdir(), 'notbetrieb-'))
  const lauf = (args, env) => spawnSync(process.execPath, [fileURLToPath(new URL('./notbetrieb.mjs', import.meta.url)), ...args], { env: { ...process.env, AK_NOTBETRIEB_DIR: dir, ...env }, encoding: 'utf8', timeout: 20000 })
  assert.equal(lauf(['vor-deploy'], { AK_NOTBETRIEB_SIM: '1' }).status, 4)
  assert.equal(lauf(['vor-deploy'], {}).status, 4, 'ohne Schalterdatei')
  assert.equal(lauf(['unbekannt'], {}).status, 2)
  rmSync(dir, { recursive: true })
}
console.log('notbetrieb.test: ok')
