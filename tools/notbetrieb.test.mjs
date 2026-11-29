/** Test des Notbetrieb-Wächters (tools/notbetrieb.mjs): Urteile aus festen Werten, Zeitreihen (28.11.2026, Rückkopplung nach eigenem Deploy), Verdrahtung von tick/vorDeploy, Exit-Codes. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beurteile, ersterFaelliger, githubUrteil, liveUrteil, melde, messen, tick, vorDeploy } from './notbetrieb.mjs'

const MIN = 60000
const T0 = Date.UTC(2026, 10, 28, 17, 0)
const iso = (ms) => new Date(ms).toISOString()
const meta = (ms) => ({ status: 200, text: JSON.stringify({ generatedAt: iso(ms) }) })
const neuesDir = () => mkdtempSync(join(tmpdir(), 'notbetrieb-'))
const kaputt = { konto: { status: 404 }, repo: { status: 404 } }
const gesund = { konto: { status: 200 }, repo: { status: 200 } }

// githubUrteil
assert.equal(githubUrteil([{ status: 404 }, { status: 404 }]), 'markiert')
assert.equal(githubUrteil([{ status: 200 }, { status: 404 }]), 'markiert')
assert.equal(githubUrteil([{ status: 404 }, { status: 200 }]), 'markiert')
assert.equal(githubUrteil([{ status: 200 }, { status: 200 }]), 'ok')
assert.equal(githubUrteil([{ status: 200 }, { status: 403 }]), 'ok')
assert.equal(githubUrteil([{ status: 403 }, { status: 429 }]), 'unklar')
assert.equal(githubUrteil([{ status: 503 }, { status: 200 }]), 'ausfall')
assert.equal(githubUrteil([{ status: 500 }, { status: 200 }]), 'ausfall')
assert.equal(githubUrteil([{ status: 499 }, { status: 200 }]), 'ok')
const netz = [{ status: null }, { status: null }]
assert.equal(githubUrteil(netz, { internetOk: true, zweit: 200 }), 'unklar', 'Netzfehler an api.github.com, github.com antwortet: Nichtauskunft')
assert.equal(githubUrteil(netz, { internetOk: true, zweit: null }), 'ausfall', 'beide GitHub-Hosts tot, Netz sonst ok')
assert.equal(githubUrteil(netz, { internetOk: true, zweit: 503 }), 'ausfall')
assert.equal(githubUrteil(netz, { internetOk: true, zweit: 500 }), 'ausfall')
assert.equal(githubUrteil(netz, { internetOk: true, zweit: 499 }), 'unklar')
assert.equal(githubUrteil(netz, { internetOk: true, zweit: 403 }), 'unklar')
assert.equal(githubUrteil(netz, { internetOk: false, zweit: null }), 'unklar', 'ohne eigenes Netz kein Urteil')
assert.equal(githubUrteil([{ status: null }, { status: 200 }], { internetOk: true, zweit: null }), 'ok')

// liveUrteil
const jetzt = T0 + 600 * MIN
assert.deepEqual(liveUrteil(meta(jetzt - 181 * MIN), jetzt), { art: 'alter', min: 181, gen: jetzt - 181 * MIN })
assert.deepEqual(liveUrteil({ status: 404, text: '' }, jetzt), { art: 'weg' })
assert.equal(liveUrteil(null, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 500, text: '' }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 403, text: '' }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 500, text: meta(jetzt - 400 * MIN).text }, jetzt).art, 'unklar', 'Fehlerseite mit lesbarem Rumpf zählt nicht')
assert.equal(liveUrteil({ status: 403, text: meta(jetzt - 400 * MIN).text }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 200, text: 'kein json' }, jetzt).art, 'unklar')
assert.equal(liveUrteil({ status: 200, text: '{}' }, jetzt).art, 'unklar')
assert.equal(liveUrteil(meta(jetzt + 60 * MIN), jetzt).art, 'unklar')

// beurteile: Grenzen je Bedingung einzeln
const syncOk = T0 - 10 * MIN
const z = (extra) => ({ schlechtSeit: T0, letzterNotlauf: null, syncAm: syncOk, letzteMessung: T0 + 100 * MIN, ...extra })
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
assert.equal(beurteile({ jetzt: T0, github: 'markiert', live: alt, zustand: z({ schlechtSeit: null, letzteMessung: T0 - 30 * MIN }) }).zustand.schlechtSeit, T0, 'erste schlechte Messung startet die Uhr')
assert.equal(b({ zustand: z({ letzterNotlauf: T0 + 100 * MIN }) }).aktion, 'nichts', 'Mindestabstand 60 min')
assert.equal(b({ zustand: z({ letzterNotlauf: T0 + 61 * MIN }) }).aktion, 'fahren')
assert.equal(b({ zustand: z({ syncAm: null }) }).aktion, 'gesperrt')
assert.equal(b({ zustand: z({ syncAm: T0 - 361 * MIN }) }).aktion, 'gesperrt', 'Abgleich über 6 h vor dem Ausfall')
assert.equal(b({ zustand: z({ syncAm: T0 - 360 * MIN }) }).aktion, 'fahren')
// A2: Messlücke über 45 min startet die Uhr neu
const lueck = (min) => b({ jetzt: T0 + 150 * MIN, zustand: z({ letzteMessung: T0 + 150 * MIN - min * MIN }) })
assert.equal(lueck(45).aktion, 'fahren', 'Lücke von genau 45 min trägt die Uhr weiter')
assert.equal(lueck(46).aktion, 'nichts', 'Lücke über 45 min: Uhr neu')
assert.equal(lueck(46).zustand.schlechtSeit, T0 + 150 * MIN)
assert.equal(b({ zustand: z({ letzteMessung: undefined }) }).aktion, 'nichts', 'ohne Messung kein Fahren')
assert.equal(beurteile({ jetzt: T0 + 150 * MIN, github: 'unklar', live: alt, zustand: z({ letzteMessung: T0 }) }).zustand.schlechtSeit, null, 'auch unklar nach Lücke: Uhr neu')
// A3: kaputte Zeitfelder gelten als fehlend
for (const falsch of [0, 'x', String(T0), NaN, null, T0 + 999 * MIN * 1000, {}, [1]]) {
  const e = b({ zustand: z({ schlechtSeit: falsch }) })
  assert.equal(e.aktion, 'nichts', `schlechtSeit ${JSON.stringify(falsch)} darf nicht fahren lassen`)
  assert.equal(e.zustand.schlechtSeit, T0 + 121 * MIN)
}
assert.equal(b({ zustand: z({ letzterNotlauf: 'x' }) }).aktion, 'fahren', 'kaputter letzterNotlauf = keiner')
assert.equal(b({ zustand: z({ syncAm: 'x' }) }).aktion, 'gesperrt', 'kaputter Abgleich-Stempel sperrt')
assert.equal(b({ zustand: z({ syncAm: T0 + 999 * MIN * 1000 }) }).aktion, 'gesperrt')

assert.equal(ersterFaelliger(T0, {}), 'stuendlich', 'erster Notlauf stündlich')
assert.equal(ersterFaelliger(T0, { stuendlich: T0 - 30 * MIN }), 'taeglich', 'nach einem Lauf kommt täglich dran')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN }), 'adn')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 23 * 60 * MIN, adn: T0 - 60 * MIN, stuendlich: T0 - 30 * MIN }), 'stuendlich', 'täglich erst nach 24 h')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 24 * 60 * MIN, adn: T0 - 60 * MIN }), 'taeglich', 'genau 24 h ist fällig')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN, adn: T0 - 360 * MIN }), 'adn', 'genau 6 h ist fällig')
assert.equal(ersterFaelliger(T0, { taeglich: T0 - 60 * MIN, adn: T0 - 359 * MIN, stuendlich: T0 - 90 * MIN }), 'stuendlich')

// Umwelt für tick: Weltzustand je Zeitpunkt, Aufrufe werden in Reihenfolge aufgezeichnet.
function umwelt(dir, welt, jetztMs, auf, extra = {}) {
  const w = welt(jetztMs)
  return {
    dir,
    jetzt: jetztMs,
    env: { LAUF_TOKEN: 'test-token' },
    siteUrl: 'https://seite.test',
    simuliere: false,
    wache: 'abcd1234',
    log: (zeile) => auf.logs.push(zeile),
    sync: () => {
      auf.syncs += 1
      return extra.syncCode ?? 0
    },
    laufe: (art, env) => {
      auf.ereignisse.push(`LAUF ${art}`)
      auf.laeufe.push({ art, env })
      return extra.exit ?? 0
    },
    fetchFn: async (url, opt = {}) => {
      if (opt.method === 'POST') {
        const body = JSON.parse(opt.body)
        auf.ereignisse.push(`POST ${body.notiz}`)
        auf.meldungen.push({ url, token: opt.headers['x-lauf-token'], body })
        return { status: extra.postStatus ?? 200, text: async () => '{}' }
      }
      const antwort = url.includes('/users/') ? w.konto : url.includes('/repos/') ? w.repo : url === 'https://github.com/' ? ('zweit' in w ? w.zweit : { status: 200 }) : w.metaAntwort
      if (antwort === null) throw new Error('Netz')
      return { status: antwort.status, text: async () => antwort.text ?? '' }
    },
  }
}
const neuAuf = () => ({ logs: [], syncs: 0, laeufe: [], meldungen: [], ereignisse: [] })
const at = (h, m, tag = 28) => Date.UTC(2026, 10, tag, h, m)

/** Ticks im 30-min-Takt; `nachTick(t, aktion)` darf die Welt verändern. */
async function ticken(dir, welt, von, bis, extra = {}, nachTick = () => {}) {
  const ergebnis = []
  for (let t = von; t <= bis; t += 30 * MIN) {
    const auf = neuAuf()
    const aktion = await tick(umwelt(dir, welt, t, auf, extra))
    ergebnis.push({ t, aktion, auf })
    nachTick(t, aktion)
  }
  return ergebnis
}
const uhr = (t) => iso(t).slice(11, 16)
const fahrten = (ergebnis) => ergebnis.filter((e) => e.aktion === 'fahren').map((e) => uhr(e.t))
const mitSync = (dir, ms) => writeFileSync(join(dir, 'sync.json'), JSON.stringify({ am: ms }))

// Der 28.11.2026 (UTC, aus dem Lagebuch: Konto ab 17:51Z 404, Domain 404 bis 20:54Z, danach Worker mit meta von 17:19Z).
{
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(17, 30))
  const welt = (t) => ({
    ...(t >= at(17, 51) ? kaputt : gesund),
    metaAntwort: t < at(20, 54) ? { status: 404 } : meta(at(17, 19)),
  })
  const e = await ticken(dir, welt, at(17, 30), at(21, 30))
  assert.deepEqual(fahrten(e), ['20:30', '21:30'], 'Notlauf erst nach 2 h Ausfall (Uhr ab erster schlechter Messung 18:00), Abstand 60 min')
  assert.deepEqual(e.filter((x) => x.auf.laeufe.length).map((x) => x.auf.laeufe[0].art), ['stuendlich', 'taeglich'], 'erster Notlauf stündlich, danach täglich (A7)')
  assert.equal(e[0].auf.syncs, 1, 'solange GitHub ok ist, gleicht er mit main ab')
  assert.equal(e[1].auf.syncs, 0, 'bei markiertem Konto kein Abgleich')
  assert.equal(e.find((x) => uhr(x.t) === '20:00').aktion, 'nichts', '120 min reichen nicht')
  assert.equal(e.find((x) => uhr(x.t) === '21:00').aktion, 'nichts', 'Mindestabstand')
  assert.equal(e.find((x) => uhr(x.t) === '20:30').auf.laeufe[0].env.AK_NOTBETRIEB_TICK_GEN, 'weg')
  rmSync(dir, { recursive: true })
}

// Rückkopplung: nach jedem Notlauf trägt live den Stand des Tick-Zeitpunkts (eigener Deploy). 180 min: nichts, 181 min: fahren (A12); Takt danach etwa 3,5 h.
for (const [anfangMin, erwartet] of [[0, ['20:30', '00:00', '03:30']], [1, ['20:00', '23:30', '03:00']]]) {
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(16, 30))
  let liveGen = at(17, 0) - anfangMin * MIN
  const e = await ticken(dir, () => ({ ...kaputt, metaAntwort: meta(liveGen) }), at(17, 0), at(17, 0) + 10.5 * 60 * MIN, {}, (t, aktion) => {
    if (aktion === 'fahren') liveGen = t
  })
  assert.deepEqual(fahrten(e), erwartet, `Live-Alter ${180 + anfangMin} min beim 20:00-Tick`)
  rmSync(dir, { recursive: true })
}

// A1 Verdrahtung: Netzfehler an api.github.com ist Nichtauskunft, solange github.com antwortet; nie fahren, Uhr steht.
{
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(16, 30))
  const e = await ticken(dir, () => ({ konto: null, repo: null, metaAntwort: meta(at(10, 0)) }), at(17, 0), at(21, 0))
  assert.deepEqual(fahrten(e), [], 'Timeout an api.github.com + lebendes github.com = unklar = nichts')
  assert.equal(JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).schlechtSeit, null, 'Uhr nie gestartet')
  rmSync(dir, { recursive: true })
  const dir2 = neuesDir()
  writeFileSync(join(dir2, 'scharf'), '')
  mitSync(dir2, at(16, 30))
  assert.deepEqual(fahrten(await ticken(dir2, () => ({ konto: null, repo: null, zweit: null, metaAntwort: null }), at(17, 0), at(21, 0))), [], 'ohne eigenes Netz (meta wirft auch) kein Ausfall')
  rmSync(dir2, { recursive: true })
  const dir3 = neuesDir()
  writeFileSync(join(dir3, 'scharf'), '')
  mitSync(dir3, at(16, 30))
  assert.deepEqual(fahrten(await ticken(dir3, () => ({ konto: null, repo: null, zweit: null, metaAntwort: meta(at(10, 0)) }), at(17, 0), at(19, 30))), ['19:30'], 'beide GitHub-Hosts tot, Netz sonst ok, Live alt: Notlauf')
  rmSync(dir3, { recursive: true })
}

// A2 Verdrahtung: eine Messlücke (VM aus) lässt die Uhr nicht weiterlaufen.
{
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(16, 30))
  const welt = () => ({ ...kaputt, metaAntwort: { status: 404 } })
  await tick(umwelt(dir, welt, at(17, 0), neuAuf()))
  const a = neuAuf()
  assert.equal(await tick(umwelt(dir, welt, at(19, 30), a)), 'nichts', '150 min später ohne Tick dazwischen')
  assert.equal(a.laeufe.length, 0)
  rmSync(dir, { recursive: true })
}

// A3 Verdrahtung: kaputte Zustandsdatei schaltet nicht scharf, wird gemeldet und überlebt den Tick.
for (const inhalt of ['das ist kein json', '[1,2]', '{"schlechtSeit": 0, "letzteMessung": 1}', '{"schlechtSeit": "x", "letzteMessung": "y"}']) {
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(17, 0))
  writeFileSync(join(dir, 'state.json'), inhalt)
  const a = neuAuf()
  assert.equal(await tick(umwelt(dir, () => ({ ...kaputt, metaAntwort: { status: 404 } }), at(19, 30), a)), 'nichts', `Zustand ${inhalt}`)
  assert.equal(a.laeufe.length, 0)
  const defekt = !inhalt.startsWith('{')
  assert.equal(a.meldungen.filter((m) => /unlesbar/.test(m.body.notiz)).length, defekt ? 1 : 0, `Meldung über kaputte Datei bei ${inhalt}`)
  rmSync(dir, { recursive: true })
}

// Schalter aus: nur melden (einmal, entprellt), nie starten. GitHub zurück: ein Abschluss. A10: kurzer Ausfall ohne Meldung vererbt keine Kennung.
{
  const dir = neuesDir()
  mitSync(dir, T0 - 60 * MIN)
  let schlecht = true
  const welt = () => ({ ...(schlecht ? kaputt : gesund), metaAntwort: meta(T0 - 400 * MIN) })
  const kurz = await ticken(dir, welt, T0, T0 + 60 * MIN)
  assert.equal(kurz.reduce((n, e) => n + e.auf.meldungen.length, 0), 0, 'kurzer Ausfall: keine Meldung')
  schlecht = false
  const e1 = await ticken(dir, welt, T0 + 90 * MIN, T0 + 90 * MIN)
  assert.equal(e1[0].auf.meldungen.length, 0, 'kein Ende ohne Meldung')
  schlecht = true
  mitSync(dir, at(22, 30))
  const lang = await ticken(dir, welt, at(23, 0), at(23, 0) + 180 * MIN)
  const posts = lang.flatMap((e) => e.auf.meldungen)
  assert.equal(posts.length, 1, 'trocken, einmal gemeldet über viele Ticks')
  assert.match(posts[0].body.notiz, /TROCKEN/)
  assert.equal(posts[0].body.workflow, 'VM-Notbetrieb')
  assert.equal(posts[0].token, 'test-token')
  assert.match(posts[0].body.notiz, /\[Wächter abcd1234\]/)
  assert.equal(posts[0].body.lauf_id, `notbetrieb-${iso(at(23, 0)).slice(0, 16)}`, 'Kennung aus dem Beginn des zweiten Ausfalls, nicht des ersten (A10)')
  assert.equal(lang.every((e) => e.auf.laeufe.length === 0), true, 'Schalter aus startet nichts')
  schlecht = false
  const ende = await ticken(dir, welt, at(23, 0) + 210 * MIN, at(23, 0) + 240 * MIN)
  const endPosts = ende.flatMap((e) => e.auf.meldungen)
  assert.equal(endPosts.length, 1)
  assert.equal(endPosts[0].body.zustand, 'ok')
  assert.equal(endPosts[0].body.lauf_id, posts[0].body.lauf_id, 'dieselbe Kennung wie die Ausfall-Meldung')
  const nachEnde = JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8'))
  assert.equal(nachEnde.kennung, null, 'Kennung nach dem Ende zurückgesetzt')
  assert.deepEqual(nachEnde.gemeldet, {}, 'beendete Meldungen werden nicht ewig mitgeführt')
  rmSync(dir, { recursive: true })
}

// A6: Meldung gilt erst nach 2xx als gesendet; Start vor dem Lauf; Ausgänge 1, 3, 124 gebucht bzw. gemeldet.
{
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(16, 30))
  const welt = () => ({ ...kaputt, metaAntwort: { status: 404 } })
  const vor = await ticken(dir, welt, at(17, 0), at(19, 0))
  assert.equal(vor.reduce((n, e) => n + e.auf.meldungen.length, 0), 0)
  const fehl = await ticken(dir, welt, at(19, 30), at(19, 30), { postStatus: 500 })
  assert.equal(fehl[0].auf.meldungen.length, 2, 'Start und Ende gesendet, beide HTTP 500')
  assert.equal(fehl[0].auf.ereignisse[0].startsWith('POST Notlauf stuendlich startet'), true, 'Startmeldung steht vor dem Lauf')
  assert.equal(fehl[0].auf.ereignisse[1], 'LAUF stuendlich')
  const nochmal = await ticken(dir, welt, at(20, 0), at(20, 0), { postStatus: 200 })
  assert.equal(nochmal[0].auf.meldungen.length, 1, 'nach 500 sendet der nächste Tick die verlorene Schlussmeldung erneut')
  assert.match(nochmal[0].auf.meldungen[0].body.notiz, /Notlauf stuendlich: fertig/)
  assert.equal(JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')).zaehler.meldefehler, 2, 'Fehl-POSTs gezählt')
  rmSync(dir, { recursive: true })
  for (const [code, text, gebucht] of [[1, /ROT \(Exit 1\)/, false], [3, /übersprungen/, false], [124, /ABGEBROCHEN/, false], [0, /ausgeliefert/, true]]) {
    const d = neuesDir()
    writeFileSync(join(d, 'scharf'), '')
    mitSync(d, at(16, 30))
    await ticken(d, welt, at(17, 0), at(19, 0))
    const a = neuAuf()
    await tick(umwelt(d, welt, at(19, 30), a, { exit: code }))
    assert.match(a.meldungen.at(-1).body.notiz, text)
    const st = JSON.parse(readFileSync(join(d, 'state.json'), 'utf8'))
    assert.equal(Object.keys(st.laeufe).length, gebucht ? 1 : 0, `Exit ${code}: Lauf als erledigt gebucht: ${gebucht}`)
    assert.equal(st.letzterNotlauf, at(19, 30), 'Abstand wird immer gebucht')
    assert.equal(await tick(umwelt(d, welt, at(20, 0), neuAuf())), 'nichts', 'Mindestabstand auch nach Abbruch')
    rmSync(d, { recursive: true })
  }
}

// A6: Störungen über mehrere Ticks (Abgleich scheitert, unklar, Lock) melden beim 4. Tick, Entwarnung bei Rückkehr; Exit 10 des Abgleichs meldet die Sicherung.
{
  const dir = neuesDir()
  const welt = () => ({ ...gesund, metaAntwort: meta(at(10, 0)) })
  const e = await ticken(dir, welt, at(17, 0), at(19, 0), { syncCode: 1 })
  assert.deepEqual(e.map((x) => x.auf.meldungen.length), [0, 0, 0, 1, 0], 'Meldung genau beim 4. Tick in Folge')
  assert.match(e[3].auf.meldungen[0].body.notiz, /Abgleich mit main scheitert \(4 Ticks/)
  const heil = await ticken(dir, welt, at(19, 30), at(19, 30), { syncCode: 0 })
  assert.equal(heil[0].auf.meldungen[0].body.zustand, 'ok', 'Entwarnung')
  const lock = (await ticken(dir, welt, at(20, 0), at(22, 0), { syncCode: 3 })).flatMap((x) => x.auf.meldungen)
  assert.equal(lock.length, 1)
  assert.match(lock[0].body.notiz, /übersprungen/)
  const gesichert = await ticken(dir, welt, at(22, 30), at(22, 30), { syncCode: 10 })
  assert.match(gesichert[0].auf.meldungen.find((m) => m.body.zustand === 'warnung').body.notiz, /gesichert/)
  const dir2 = neuesDir()
  const unklar = () => ({ konto: { status: 403 }, repo: { status: 429 }, metaAntwort: meta(at(10, 0)) })
  const u = await ticken(dir2, unklar, at(17, 0), at(19, 0))
  assert.deepEqual(u.map((x) => x.auf.meldungen.length), [0, 0, 0, 1, 0])
  rmSync(dir, { recursive: true })
  rmSync(dir2, { recursive: true })
}

// Genau 4 Fehler-Ticks, dann Heilung: Meldung und Entwarnung; Exit 10 und Exit 3 des Abgleichs zählen nicht als Scheitern.
{
  const dir = neuesDir()
  const welt = () => ({ ...gesund, metaAntwort: meta(at(10, 0)) })
  const e = await ticken(dir, welt, at(17, 0), at(18, 30), { syncCode: 1 })
  assert.equal(e.flatMap((x) => x.auf.meldungen).length, 1)
  const heil = await ticken(dir, welt, at(19, 0), at(19, 0), { syncCode: 0 })
  assert.equal(heil[0].auf.meldungen[0].body.zustand, 'ok', 'Entwarnung schon bei genau 4 Ticks')
  const zehn = (await ticken(dir, welt, at(20, 0), at(22, 0), { syncCode: 10 })).flatMap((x) => x.auf.meldungen)
  assert.equal(zehn.some((m) => /scheitert/.test(m.body.notiz)), false, 'Exit 10 ist kein Scheitern')
  const drei = (await ticken(dir, welt, at(23, 0), at(23, 0) + 120 * MIN, { syncCode: 3 })).flatMap((x) => x.auf.meldungen)
  assert.equal(drei.some((m) => /scheitert/.test(m.body.notiz)), false, 'Exit 3 ist kein Scheitern')
  const wieder = (await ticken(dir, welt, at(17, 0, 30), at(18, 30, 30), { syncCode: 1 })).flatMap((x) => x.auf.meldungen)
  assert.equal(wieder.filter((m) => /scheitert/.test(m.body.notiz)).length, 1, 'zweite Störung meldet wieder')
  const heil2 = await ticken(dir, welt, at(19, 0, 30), at(19, 0, 30), { syncCode: 0 })
  assert.equal(heil2[0].auf.meldungen[0].body.zustand, 'ok', 'zweite Entwarnung nach erneuter Störung')
  rmSync(dir, { recursive: true })
}

// Notläufe, die immer „übersprungen“ enden (Exit 3), melden nach dem 4. in Folge.
{
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  mitSync(dir, at(16, 30))
  const e = await ticken(dir, () => ({ ...kaputt, metaAntwort: { status: 404 } }), at(17, 0), at(22, 30), { exit: 3 })
  const texte = e.flatMap((x) => x.auf.meldungen).map((m) => m.body.notiz)
  assert.equal(texte.filter((t) => /Notläufe werden übersprungen/.test(t)).length, 1)
  assert.equal(e.flatMap((x) => x.auf.laeufe).length, 4, 'vier Notläufe im Abstand von 60 min')
  rmSync(dir, { recursive: true })
}

// messen: ohne eigenes Netz (auch meta wirft) bleibt es unklar, auch wenn GitHub-Hosts ebenfalls fehlen.
{
  const wirft = async () => {
    throw new Error('Netz')
  }
  const aus = await messen({ fetchFn: wirft, jetzt: T0, siteUrl: 'https://seite.test' })
  assert.equal(aus.github, 'unklar')
  assert.equal(aus.live.art, 'unklar')
  const nurMeta = await messen({ fetchFn: async (url) => { if (url.includes('seite.test')) return { status: 200, text: async () => meta(T0).text }; throw new Error('Netz') }, jetzt: T0, siteUrl: 'https://seite.test' })
  assert.equal(nurMeta.github, 'ausfall')
}

// Riegel gegen veralteten Stand: ohne Abgleich vor dem Ausfall kein Lauf, eine Meldung; in der Simulation keine Meldung.
{
  const dir = neuesDir()
  writeFileSync(join(dir, 'scharf'), '')
  const welt = () => ({ ...kaputt, metaAntwort: { status: 404 } })
  const e = await ticken(dir, welt, at(17, 0), at(19, 30))
  assert.equal(e.at(-1).aktion, 'gesperrt')
  assert.equal(e.flatMap((x) => x.auf.laeufe).length, 0)
  const posts = e.flatMap((x) => x.auf.meldungen)
  assert.equal(posts.length, 1)
  assert.match(posts[0].body.notiz, /GESPERRT/)
  const dir2 = neuesDir()
  const s = neuAuf()
  assert.equal(await tick({ ...umwelt(dir2, welt, T0, s), simuliere: true }), 'gesperrt')
  assert.equal(s.meldungen.length, 0)
  rmSync(dir, { recursive: true })
  rmSync(dir2, { recursive: true })
}

// Simulation: Lauf mit Simulationsmarke, keine Meldung, kein state.json, kein Abgleich.
{
  const dir = neuesDir()
  mitSync(dir, T0 - 60 * MIN)
  const s = neuAuf()
  const u = { ...umwelt(dir, () => ({ ...gesund, metaAntwort: meta(T0) }), T0, s), simuliere: true, art: 'bau' }
  assert.equal(await tick(u), 'fahren')
  assert.equal(s.laeufe.length, 1)
  assert.equal(s.laeufe[0].art, 'bau')
  assert.equal(s.laeufe[0].env.AK_NOTBETRIEB_SIM, '1')
  assert.equal(s.laeufe[0].env.NOTBETRIEB, '1')
  assert.equal(s.meldungen.length, 0)
  assert.equal(s.syncs, 0)
  assert.equal(existsSync(join(dir, 'state.json')), false)
  rmSync(dir, { recursive: true })
}

// vorDeploy (A4)
{
  const dir = neuesDir()
  const jetztMs = T0 + 600 * MIN
  const eigen = join(dir, 'meta-eigen.json')
  const lauf = (welt, env = {}, eigenGen = jetztMs - 10 * MIN) => {
    writeFileSync(eigen, JSON.stringify({ generatedAt: iso(eigenGen) }))
    return vorDeploy({ ...umwelt(dir, () => welt, jetztMs, neuAuf()), env: { AK_NOTBETRIEB_TICK_GEN: String(jetztMs - 240 * MIN), ...env }, eigeneMeta: eigen })
  }
  const weg = { ...kaputt, metaAntwort: { status: 404 } }
  assert.equal(await lauf(weg), 4, 'Schalter aus')
  writeFileSync(join(dir, 'scharf'), '')
  assert.equal(await lauf(weg, { AK_NOTBETRIEB_SIM: '1' }), 4, 'Simulation')
  assert.equal(await lauf(weg), 0, 'live 404, keine Stand-Prüfung nötig')
  const alter = (min) => ({ ...kaputt, metaAntwort: meta(jetztMs - min * MIN) })
  assert.equal(await lauf(alter(240)), 0, 'live noch genau der Stand vom Tick, eigener Bau neuer')
  assert.equal(await lauf(alter(31), { AK_NOTBETRIEB_TICK_GEN: String(jetztMs - 31 * MIN) }), 0)
  assert.equal(await lauf(alter(30), { AK_NOTBETRIEB_TICK_GEN: String(jetztMs - 30 * MIN) }), 3, 'frisch: jemand hat gerade ausgeliefert')
  assert.equal(await lauf(alter(45)), 3, 'live neuer als beim Tick, aber älter als 30 min (A4)')
  assert.equal(await lauf(alter(240), { AK_NOTBETRIEB_TICK_GEN: '' }), 3, 'Stand beim Tick unbekannt')
  assert.equal(await lauf(alter(240), { AK_NOTBETRIEB_TICK_GEN: 'weg' }), 3, 'beim Tick war live weg, jetzt nicht mehr')
  assert.equal(await lauf(alter(240), {}, jetztMs - 240 * MIN), 3, 'eigener Bau gleich alt wie live')
  assert.equal(await lauf(alter(240), {}, jetztMs - 300 * MIN), 3, 'eigener Bau älter als live')
  rmSync(eigen)
  assert.equal(await vorDeploy({ ...umwelt(dir, () => alter(240), jetztMs, neuAuf()), env: { AK_NOTBETRIEB_TICK_GEN: String(jetztMs - 240 * MIN) }, eigeneMeta: eigen }), 3, 'eigene meta.json fehlt')
  assert.equal(await lauf({ ...kaputt, metaAntwort: { status: 500 } }), 3, 'Live unklar')
  assert.equal(await lauf({ ...gesund, metaAntwort: { status: 404 } }), 3, 'GitHub wieder da')
  assert.equal(await lauf({ konto: { status: 403 }, repo: { status: 429 }, metaAntwort: { status: 404 } }), 3, 'GitHub unklar')
  assert.equal(await lauf({ konto: { status: 503 }, repo: { status: 200 }, metaAntwort: { status: 404 } }), 0, 'API-Ausfall')
  rmSync(dir, { recursive: true })
}

// melde: ohne Token wird nichts gesendet; HTTP 500 ist kein Erfolg
assert.match((await melde({ fetchFn: () => { throw new Error('darf nicht gerufen werden') }, env: {}, laufId: 'x', zustand: 'ok', notiz: 'n' })).text, /ohne LAUF_TOKEN/)
assert.equal((await melde({ fetchFn: async () => ({ status: 500, text: async () => '' }), env: { LAUF_TOKEN: 't' }, laufId: 'x', zustand: 'ok', notiz: 'n' })).ok, false)
assert.equal((await melde({ fetchFn: async () => ({ status: 204, text: async () => '' }), env: { LAUF_TOKEN: 't' }, laufId: 'x', zustand: 'ok', notiz: 'n' })).ok, true)

// Prozess: Exit-Codes der Kommandozeile
{
  const dir = neuesDir()
  const lauf = (args, env) => spawnSync(process.execPath, [fileURLToPath(new URL('./notbetrieb.mjs', import.meta.url)), ...args], { env: { ...process.env, AK_NOTBETRIEB_DIR: dir, ...env }, encoding: 'utf8', timeout: 20000 })
  assert.equal(lauf(['vor-deploy'], { AK_NOTBETRIEB_SIM: '1' }).status, 4)
  assert.equal(lauf(['vor-deploy'], {}).status, 4, 'ohne Schalterdatei')
  assert.equal(lauf(['unbekannt'], {}).status, 2)
  rmSync(dir, { recursive: true })
}
console.log('notbetrieb.test: ok')
