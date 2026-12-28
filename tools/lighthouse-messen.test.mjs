/**
 * Gesamtlauf von `lighthouse-messen.mjs` über `main` mit einer Attrappe für den JS-Einstieg von `npx` (liefert einen festen Lighthouse-Bericht):
 * grün in den Grenzen, rot bei gerissener Grenze, rot bei scheiterndem Lighthouse (nie still grün), Ausgabe-JSON und Zusammenfassung geschrieben;
 * Ratsche gegen HEAD^1 in Wegwerf-Repos: gelockert rot, in `LOCKERUNGEN` eingetragen grün, anderer Schritt eingetragen rot, gleich grün, erster PR grün, kein Elternteil rot.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { SEITEN } from './lighthouse-grenzen.mjs'

if (process.platform === 'win32') {
  console.log('lighthouse-messen: übersprungen unter Windows (Attrappe ist ein sh-Skript); läuft in der PR-Kette unter Linux')
  process.exit(0)
}

const ordner = mkdtempSync(path.join(tmpdir(), 'lh-messen-'))
/* Attrappe für den JS-Einstieg von npx (`AK_NPX_EINSTIEG`, tools/npx-start.mjs): Node startet sie statt des echten npx. */
const npx = path.join(ordner, 'npx-attrappe.mjs')
writeFileSync(npx, "import { appendFileSync, readFileSync } from 'node:fs'\nappendFileSync(process.env.LH_AUFRUFE, `${process.argv.slice(2).join(' ')}\\n`)\nif (process.env.LH_SCHEITERN) { console.error('kaputt'); process.exit(3) }\nprocess.stdout.write(readFileSync(process.env.LH_BERICHT))\n")

// LCP-Element und frühe Abrufe (N-236): `bild` = Banner als CSS-Hintergrund mit großem Abruf, `text` = Absatz ohne eigenen Abruf, sonst fehlt das Audit ganz.
// Form wie in Lighthouse 13.6.0 (N-247): Audit `lcp-breakdown-insight`, Liste aus Teilzeiten-Tabelle und Knoten vom Typ `node` (Herkunft: Kommentar in tools/lighthouse-urteil.test.mjs).
const LCP_AUDITS = {
  bild: {
    'lcp-breakdown-insight': { details: { type: 'list', items: [{ type: 'table', items: [{ subpart: 'timeToFirstByte', duration: 12 }] }, { type: 'node', selector: 'div.detail-banner', nodeLabel: 'Banner', snippet: '<div class="detail-banner">' }] } },
    extra: [{ url: 'http://x/img/w1280/banner.jpg?v=3#a', transferSize: 205000, networkRequestTime: 40, networkEndTime: 312.6, resourceSize: 205000 }, { url: 'http://x/spaet.js', transferSize: 900000, networkRequestTime: 401, networkEndTime: 450, resourceSize: 900000 }],
  },
  text: {
    'lcp-breakdown-insight': { details: { type: 'list', items: [{ type: 'table', items: [{ subpart: 'timeToFirstByte', duration: 12 }] }, { type: 'node', nodeLabel: 'Beschreibung des Titels' }] } },
    extra: [],
  },
}

// Zeitleiste (N-844): Form von Lighthouse 13.6.0 wie in tools/lighthouse-urteil.test.mjs (Kommentar dort, Quelle: Audits lcp-breakdown-insight und network-dependency-tree-insight im Paket).
// Fall A: Kette Dokument → Banner, `network-requests` trägt Start, Ende, Vorrang. Fall B: Text-LCP ohne Ladeverzug und Ladedauer, Baum fehlt (Negativfall).
const ZEIT_AUDITS = {
  A: {
    'lcp-breakdown-insight': { details: { type: 'list', items: [{ type: 'table', items: [{ subpart: 'timeToFirstByte', duration: 12.4 }, { subpart: 'resourceLoadDelay', duration: 300.6 }, { subpart: 'resourceLoadDuration', duration: 450 }, { subpart: 'elementRenderDelay', duration: 5 }] }] } },
    'network-dependency-tree-insight': { details: { type: 'list', items: [{ type: 'list-section', value: { type: 'network-tree', chains: { r1: { url: 'http://x/index.html?v=1', navStartToEndTime: 100, transferSize: 5000, isLongest: true, children: { r2: { url: 'http://x/img/banner.jpg', navStartToEndTime: 900, transferSize: 205000, isLongest: true, children: {} } } } }, longestChain: { duration: 900 } } }] } },
  },
  B: {
    'lcp-breakdown-insight': { details: { type: 'list', items: [{ type: 'table', items: [{ subpart: 'timeToFirstByte', duration: 20 }, { subpart: 'elementRenderDelay', duration: 33.3 }] }] } },
  },
}
const ZEIT_ABRUFE = {
  A: [{ url: 'http://x/index.html?v=1', transferSize: 5000, networkRequestTime: 0.4, networkEndTime: 99.6, priority: 'VeryHigh', resourceSize: 5000 }, { url: 'http://x/img/banner.jpg', transferSize: 205000, networkRequestTime: 410.5, networkEndTime: 899.5, priority: 'High', resourceSize: 205000 }],
  B: [],
}

const bericht = (lcp, cache = false, daten = false, element, zeit) => ({
  audits: {
    ...(zeit ? ZEIT_AUDITS[zeit] : {}),
    ...(element ? { 'lcp-breakdown-insight': LCP_AUDITS[element]['lcp-breakdown-insight'] } : {}),
    'largest-contentful-paint': { numericValue: lcp },
    'cumulative-layout-shift': { numericValue: 0.001 },
    'total-blocking-time': { numericValue: 50 },
    'total-byte-weight': { numericValue: 600000 },
    metrics: { details: { items: [{ observedLargestContentfulPaint: 400 }] } },
    'network-requests': { details: { items: [{ url: 'http://x/klein.js', transferSize: 5, networkRequestTime: 10, resourceSize: 20 }, { url: 'http://x/gross.json', transferSize: cache ? 0 : 500000, networkRequestTime: 20, resourceSize: 2000000 }, ...(daten ? [{ url: 'http://x/data/titles.json?v=abc', transferSize: 800000, networkRequestTime: 30, resourceSize: 4000000 }, { url: 'http://x/data/meta.json?v=abc', transferSize: 700, networkRequestTime: 30, resourceSize: 900 }] : []), ...(element ? LCP_AUDITS[element].extra : []), ...(zeit ? ZEIT_ABRUFE[zeit] : [])] } },
  },
  categories: { performance: { score: 0.99 }, accessibility: { score: 1 }, 'best-practices': { score: 1 }, seo: { score: 1 } },
  environment: { benchmarkIndex: 2000 },
})

/** Ein Lauf des Skripts; `wurzel` ist ein Wegwerf-Repo mit Kopie der Werkzeuge (Ratsche liest `HEAD^1` dort), `pr` setzt das PR-Ereignis. */
function lauf(fall, lcp, { scheitern = false, wurzel = path.join(import.meta.dirname, '..'), pr = false, cache = false, daten = false, element, dist, zeit, zeitleiste = false, profil = 'pr' } = {}) {
  const datei = path.join(ordner, `${fall}.json`)
  writeFileSync(datei, JSON.stringify(bericht(lcp, cache, daten, element, zeit)))
  const env = { ...process.env, AK_NPX_EINSTIEG: npx, LH_BERICHT: datei, LH_AUFRUFE: path.join(ordner, `${fall}.aufrufe`), CHROME_PATH: '/bin/true', GITHUB_STEP_SUMMARY: path.join(ordner, `${fall}.md`) }
  delete env.GITHUB_EVENT_NAME
  if (pr) env.GITHUB_EVENT_NAME = 'pull_request'
  if (scheitern) env.LH_SCHEITERN = '1'
  const ausgabe = path.join(ordner, `${fall}-ergebnis.json`)
  const r = spawnSync(process.execPath, [path.join(wurzel, 'tools', 'lighthouse-messen.mjs'), ...(dist ? ['--dist', dist] : ['--basis', 'http://127.0.0.1:9/']), '--profil', profil, '--n', '2', ...(zeitleiste ? ['--zeitleiste'] : []), '--ausgabe', ausgabe], { env, encoding: 'utf8', timeout: 60000 })
  return { ...r, ausgabe, aufrufe: existsSync(env.LH_AUFRUFE) ? readFileSync(env.LH_AUFRUFE, 'utf8').trim().split('\n') : [], md: existsSync(env.GITHUB_STEP_SUMMARY) ? readFileSync(env.GITHUB_STEP_SUMMARY, 'utf8') : '' }
}

const GRENZEN_TEXT = readFileSync(path.join(import.meta.dirname, 'lighthouse-grenzen.mjs'), 'utf8')

/** Wegwerf-Repo: Commit „main“ mit `alt` als Grenzdatei (fehlt bei undefined), darauf Commit „PR“ mit `neu`; ohne `neu` nur der erste Commit. */
function ratschenRepo(name, alt, neu) {
  const repo = path.join(ordner, name)
  mkdirSync(path.join(repo, 'tools'), { recursive: true })
  for (const d of ['lighthouse-messen.mjs', 'lighthouse-urteil.mjs', 'dist-http.mjs', 'npx-start.mjs']) copyFileSync(path.join(import.meta.dirname, d), path.join(repo, 'tools', d))
  const git = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, encoding: 'utf8', timeout: 20000 }).status, 0, `git ${a[0]}`)
  const grenzen = path.join(repo, 'tools', 'lighthouse-grenzen.mjs')
  git('init', '-q')
  if (alt !== undefined) writeFileSync(grenzen, alt)
  git('add', '-A')
  git('commit', '-q', '-m', 'main')
  if (neu === undefined) return repo
  writeFileSync(grenzen, neu)
  git('add', '-A')
  git('commit', '-q', '--allow-empty', '-m', 'PR')
  return repo
}

try {
  const gut = lauf('gut', 900)
  assert.equal(gut.status, 0, `in den Grenzen: Exit 0\n${gut.stdout}${gut.stderr}`)
  assert.equal(gut.aufrufe.length, 2 * Object.keys(SEITEN).length, 'je Seite n Läufe')
  assert.ok(gut.aufrufe.every((a) => /^-y lighthouse@\d+\.\d+\.\d+ http:\/\/127\.0\.0\.1:9\//.test(a)), 'feste Lighthouse-Fassung, Adresse der Basis')
  assert.ok(gut.aufrufe.some((a) => a.includes('#/datenbank?t=21')), 'Hash-Adresse der Titelseite')
  assert.equal(gut.aufrufe.filter((a) => a.includes(' http://127.0.0.1:9/t/21/ --output=json')).length, 2, 'echte Titeladresse /t/21/ (N-441): Basis + Pfad, je Lauf einmal')
  assert.match(gut.md, /✓ alle Grenzen gehalten/, 'Zusammenfassung geschrieben')
  const json = JSON.parse(readFileSync(gut.ausgabe, 'utf8'))
  assert.equal(json.ergebnis.Kalender.lcp, 900, 'Median im Ausgabe-JSON')
  assert.equal(json.laeufe.Titel.length, 2, 'Einzelläufe im Ausgabe-JSON')
  assert.equal(json.laeufe.Titelseite.length, 2, 'Titelseite mit eigenen Läufen im Ausgabe-JSON')
  assert.match(gut.md, /\| Titelseite \| 900 \(≤ 19500\) /, 'Titelseite in der Tabelle mit ihrer Grenze')
  assert.deepEqual([json.profil, json.n, json.fehler], ['pr', 2, []], 'Kopffelder des Ausgabe-JSON: Profil, Läufe, keine Fehler')
  assert.match(json.lighthouse, /^lighthouse@\d+\.\d+\.\d+$/, 'Lighthouse-Fassung im Ausgabe-JSON')
  assert.match(readFileSync(gut.ausgabe, 'utf8'), /^\{\n  "profil": "pr",\n/, 'Ausgabe-JSON eingerückt (2 Leerzeichen)')
  assert.deepEqual(json.anfragen.Titel[1], [{ url: 'http://x/gross.json', bytes: 500000 }, { url: 'http://x/klein.js', bytes: 5 }], 'Anfrageliste je Lauf im Ausgabe-JSON, größte zuerst')

  // Gemessener LCP und Bytes davor je Lauf: im Protokoll und im Ausgabe-JSON; Cache-Gipfel gekennzeichnet, Grenzurteil unverändert (Exit 0).
  assert.deepEqual(json.gemessen.Titel[1], { lcp: 400, bytesDavor: 500005, cacheGipfel: false }, 'gemessen je Lauf im Ausgabe-JSON')
  assert.match(gut.stdout, /Titel Lauf 2: \{.*\}; gemessener LCP 400 ms, davor angefragt 488 KB\n/, 'Protokollzeile je Lauf mit gemessenem LCP, ohne Cache-Gipfel')
  const mitCache = lauf('cache', 900, { cache: true })
  assert.equal(mitCache.status, 0, 'Cache-Gipfel ändert das Urteil nicht')
  assert.deepEqual(JSON.parse(readFileSync(mitCache.ausgabe, 'utf8')).gemessen.Titel[0], { lcp: 400, bytesDavor: 5, cacheGipfel: true }, 'große JSON-Datei mit transferSize 0: Cache-Gipfel im Ausgabe-JSON')
  assert.match(mitCache.stdout, /Titel Lauf 1: .*davor angefragt 0 KB \[Cache-Gipfel: große JSON-Datei mit transferSize 0\]\n/, 'und im Protokoll gekennzeichnet')

  // Angeforderte Dateien unter data/ je Seite und Lauf (N-14): ohne Anfrage „keine Anfrage“ (die Abwesenheit steht im Protokoll), sonst Pfad und Bytes, größte zuerst.
  assert.deepEqual(json.daten.Titel, [[], []], 'ohne data/-Anfrage: leere Liste je Lauf im Ausgabe-JSON')
  assert.match(gut.stdout, /Titel Lauf 2 data\/: keine Anfrage\n/, 'und im Protokoll benannt')
  const mitDaten = lauf('daten', 900, { daten: true })
  assert.equal(mitDaten.status, 0, 'das Datenprotokoll ändert das Urteil nicht')
  const dj = JSON.parse(readFileSync(mitDaten.ausgabe, 'utf8'))
  assert.deepEqual(dj.daten.Datenbank[1], [{ pfad: 'data/titles.json', bytes: 800000 }, { pfad: 'data/meta.json', bytes: 700 }], 'Ausgabe-JSON: nur data/, nach Bytes absteigend, ohne Abfrageteil')
  assert.deepEqual(Object.keys(dj.daten), Object.keys(SEITEN), 'jede Seite hat ihr Protokoll')
  assert.match(mitDaten.stdout, /Datenbank Lauf 1 data\/: 2 Anfragen\n  data\/titles\.json: 800000 B\n  data\/meta\.json: 700 B\n/, 'Protokoll: Kopf, dann je Datei eine Zeile')

  // LCP-Element und frühe Abrufe (N-236): Bild-Banner, Text-Absatz, Bericht ohne Element; nur Ausgabe, das Urteil bleibt (Exit 0).
  assert.deepEqual(json.ursache.Titel[1], { abrufe: [{ url: 'http://x/gross.json', bytes: 500000 }, { url: 'http://x/klein.js', bytes: 5 }] }, 'ohne Element-Audit: Element fehlt (kein Schlüssel), Abrufe bis LCP aus network-requests')
  assert.match(gut.stdout, /Titel Lauf 2 LCP-Element: nicht im Bericht\nTitel Lauf 2 größte Abrufe bis LCP: 2\n  http:\/\/x\/gross\.json: 500000 B, Ende –\n/, 'Protokoll ohne Element')
  const bild = lauf('bild', 900, { element: 'bild' })
  assert.equal(bild.status, 0, 'LCP-Ausgabe ändert das Urteil nicht')
  assert.deepEqual(JSON.parse(readFileSync(bild.ausgabe, 'utf8')).ursache.Datenbank[0], { element: 'div.detail-banner', abrufe: [{ url: 'http://x/gross.json', bytes: 500000 }, { url: 'http://x/img/w1280/banner.jpg', bytes: 205000, endeMs: 313 }, { url: 'http://x/klein.js', bytes: 5 }] }, 'Bild: Selektor, Abruf ohne Abfrage/Fragment, Ende gerundet, Abruf nach dem LCP (401 ms) fehlt')
  assert.match(bild.stdout, /Kalender Lauf 1 LCP-Element: div\.detail-banner\nKalender Lauf 1 größte Abrufe bis LCP: 3\n  http:\/\/x\/gross\.json: 500000 B, Ende –\n  http:\/\/x\/img\/w1280\/banner\.jpg: 205000 B, Ende 313 ms\n  http:\/\/x\/klein\.js: 5 B, Ende –\n/, 'Protokoll: Selektor, Abrufe nach Bytes mit Ende')
  assert.doesNotMatch(bild.stdout, /spaet\.js/, 'Abruf nach dem LCP steht nicht im Protokoll')
  const text = lauf('text', 900, { element: 'text' })
  assert.match(text.stdout, /Titel Lauf 2 LCP-Element: Beschreibung des Titels\n/, 'Text: ohne Selektor gilt die Knotenbeschreibung')

  // A33: das Profil `live` misst zusätzlich fünf Reiter, `pr` bleibt bei vier Seiten; ein unbekanntes Profil misst nichts.
  assert.equal(gut.aufrufe.length, 8, 'pr: vier Seiten, je zwei Läufe')
  assert.ok(!gut.aufrufe.some((a) => /\/(datenbank|saison|entdecken|news|abo|verpasst)\//.test(a)), 'pr misst keinen Reiter')
  const live = lauf('live', 900, { profil: 'live' })
  assert.equal(live.status, 0, `live in den Grenzen: Exit 0\n${live.stdout}${live.stderr}`)
  assert.equal(live.aufrufe.length, 20, 'live: zehn Seiten, je zwei Läufe')
  for (const r of ['datenbank', 'saison', 'entdecken', 'news', 'abo', 'verpasst']) assert.equal(live.aufrufe.filter((a) => a.includes(` http://127.0.0.1:9/${r}/ --output=json`)).length, 2, `live misst /${r}/`)
  assert.equal(JSON.parse(readFileSync(live.ausgabe, 'utf8')).laeufe.News.length, 2, 'Einzelläufe der Reiter im Ausgabe-JSON')
  assert.match(live.md, /\| News \| 900 \(≤ 3300\) /, 'Reiter in der Tabelle mit seiner Grenze')
  const fremd = lauf('fremd', 900, { profil: 'quatsch' })
  assert.deepEqual([fremd.status, fremd.aufrufe.length], [1, 0], 'unbekanntes Profil: Exit 1, kein Lauf')
  assert.match(fremd.stderr, /unbekanntes Profil „quatsch“/, 'und benannt')
  // Ratsche im PR-Lauf: main ohne die Reiter, PR mit ihnen: grün.
  const ohneReiter = GRENZEN_TEXT.replace('...mitTitelseite(BASIS_18_11), ...BASIS_REITER }', '...mitTitelseite(BASIS_18_11) }')
  assert.notEqual(ohneReiter, GRENZEN_TEXT, 'Attrappe: Reiter stehen in der Grenzdatei')
  const neueSeiten = lauf('neue-seiten', 900, { wurzel: ratschenRepo('neue-seiten', ohneReiter, GRENZEN_TEXT), pr: true })
  assert.equal(neueSeiten.status, 0, `neue Seiten gegenüber main: grün\n${neueSeiten.stdout}${neueSeiten.stderr}`)

  const rot = lauf('rot', 30000)
  assert.equal(rot.status, 1, 'LCP über der Grenze: Exit 1')
  assert.match(rot.stdout, /✖ Kalender: lcp 30000 > 2500/, 'Verstoß benannt')

  const kaputt = lauf('kaputt', 900, { scheitern: true })
  assert.equal(kaputt.status, 1, 'Lighthouse scheitert: Exit 1, nie still grün')
  assert.match(kaputt.stderr, /Lighthouse http:\/\/127\.0\.0\.1:9\/: Exit 3/, 'Fehler mit Adresse und Exit-Code')

  // Ratsche über main: der PR lockert eine Grenze gegenüber HEAD^1 (Kalender-LCP 2500 → 2600) — Messung grün, Urteil trotzdem rot.
  const gelockert = GRENZEN_TEXT.replace('lcp: 2500,', 'lcp: 2600,')
  assert.notEqual(gelockert, GRENZEN_TEXT, 'Attrappe: Kalender-LCP 2500 steht in der Grenzdatei')
  const locker = lauf('locker', 900, { wurzel: ratschenRepo('locker', GRENZEN_TEXT, gelockert), pr: true })
  assert.equal(locker.status, 1, `gelockerte Grenze im PR: Exit 1\n${locker.stdout}`)
  assert.match(locker.stdout, /Ratsche gelockert: pr\/Kalender\/lcp: 2500 → 2600/, 'Lockerung benannt')
  // Ausnahmeweg: derselbe Schritt mit Eintrag in LOCKERUNGEN ist grün, ein anderer Schritt (2550 eingetragen, 2600 gesetzt) bleibt rot.
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()) // uhr-echt: der Kindprozess prüft den Verfall der LOCKERUNGEN gegen die echte Uhr
  const eintrag = (auf) => `export const LOCKERUNGEN = [${['pr', 'live'].map((p) => `{ profil: '${p}', seite: 'Kalender', grenze: 'lcp', von: 2500, auf: ${auf}, datum: '${heute}', grund: 'Test' },`).join(' ')}`
  const mitEintrag = (auf) => gelockert.replace('export const LOCKERUNGEN = [', eintrag(auf))
  assert.notEqual(mitEintrag(2600), gelockert, 'Attrappe: LOCKERUNGEN steht in der Grenzdatei')
  const erlaubt = lauf('erlaubt', 900, { wurzel: ratschenRepo('erlaubt', GRENZEN_TEXT, mitEintrag(2600)), pr: true })
  assert.equal(erlaubt.status, 0, `eingetragene Lockerung im PR: grün\n${erlaubt.stdout}`)
  const anders = lauf('anders', 900, { wurzel: ratschenRepo('anders', GRENZEN_TEXT, mitEintrag(2550)), pr: true })
  assert.equal(anders.status, 1, 'anderer Schritt eingetragen: Exit 1')
  assert.match(anders.stdout, /Ratsche gelockert: pr\/Kalender\/lcp: 2500 → 2600/, 'und benannt')
  assert.equal(lauf('gleich', 900, { wurzel: ratschenRepo('gleich', GRENZEN_TEXT, GRENZEN_TEXT), pr: true }).status, 0, 'unverändert im PR: grün')
  assert.equal(lauf('locker-ohne-pr', 900, { wurzel: ratschenRepo('locker2', GRENZEN_TEXT, gelockert) }).status, 0, 'außerhalb eines PR (Tageslauf) keine Ratsche')
  const erst = lauf('erst', 900, { wurzel: ratschenRepo('erst', undefined, GRENZEN_TEXT), pr: true })
  assert.equal(erst.status, 0, 'Grenzdatei fehlt auf main (erster PR): grün')
  assert.match(erst.stdout, /fehlt auf main \(erster PR\)/, 'und sagt es')
  const ohneEltern = lauf('ohne-eltern', 900, { wurzel: ratschenRepo('ohne-eltern', GRENZEN_TEXT), pr: true })
  assert.equal(ohneEltern.status, 1, 'kein Elternteil lesbar: Exit 1 statt stiller Ausfall der Ratsche')

  // Seitenbau fehlt (N-836): dist ohne die Datei der Pfadseite (`t/21/index.html`) → vor der Messung Exit 1 mit klarer Meldung, kein Lighthouse-Aufruf; mit der Datei läuft sie.
  const distOhne = path.join(ordner, 'dist-ohne')
  mkdirSync(distOhne, { recursive: true })
  writeFileSync(path.join(distOhne, 'index.html'), '<!doctype html>')
  const ohneBau = lauf('ohne-bau', 900, { dist: distOhne })
  assert.equal(ohneBau.status, 1, `Seitenbau fehlt: Exit 1\n${ohneBau.stdout}${ohneBau.stderr}`)
  assert.match(ohneBau.stderr, /Seitenbau fehlt: Titelseite: .*t[\\/]21[\\/]index\.html fehlt\. Zuerst `npx tsx pipeline\/build-share-pages\.ts`/, 'Meldung nennt Seite, Datei und den Bau-Befehl')
  assert.deepEqual(ohneBau.aufrufe, [], 'kein Lighthouse-Lauf gestartet')
  assert.equal(existsSync(ohneBau.ausgabe), false, 'kein Ausgabe-JSON einer halben Messung')
  mkdirSync(path.join(distOhne, 't', '21'), { recursive: true })
  writeFileSync(path.join(distOhne, 't', '21', 'index.html'), '<!doctype html>')
  const mitBau = lauf('mit-bau', 900, { dist: distOhne })
  assert.equal(mitBau.status, 0, `Seitenbau da: Messung läuft\n${mitBau.stdout}${mitBau.stderr}`)
  assert.equal(mitBau.aufrufe.length, 2 * Object.keys(SEITEN).length, 'alle Seiten gemessen')
  // A33: `live` verlangt auch die Reiter-Seiten im Build.
  const liveOhne = lauf('live-ohne-bau', 900, { dist: distOhne, profil: 'live' })
  assert.deepEqual([liveOhne.status, liveOhne.aufrufe.length], [1, 0], 'Reiter-Seiten fehlen im Build: Exit 1 vor der Messung')
  assert.match(liveOhne.stderr, /Seitenbau fehlt: Datenbankseite: .*datenbank[\\/]index\.html fehlt; Saison: .*saison[\\/]index\.html fehlt; Entdecken: /, 'Meldung nennt die fehlenden Reiter')

  // Zeitleiste (N-844): nur mit `--zeitleiste`; Fall A mit Kette, Fall B nur Teilzeiten (Baum fehlt), Fall ohne Audits (Negativfall); das Urteil bleibt (Exit 0).
  const zA = lauf('zeit-a', 900, { zeit: 'A', zeitleiste: true })
  assert.equal(zA.status, 0, `Zeitleiste ändert das Urteil nicht\n${zA.stdout}${zA.stderr}`)
  assert.match(zA.stdout, /Titel Lauf 2 Zeitleiste \(beobachtet; die simulierte Lantern-Zeitleiste steht nicht im JSON-Bericht\)\nTitel Lauf 2 Zeitleiste LCP-Phasen: TTFB 12 ms, Ladeverzug 301 ms, Ladedauer 450 ms, Renderverzug 5 ms\nTitel Lauf 2 Zeitleiste kritische Kette: 2 Glieder\n  \/index\.html: Start 0 ms, Ende 100 ms, Vorrang VeryHigh, 5000 B, Kettenende 100 ms\n  \/img\/banner\.jpg: Start 411 ms, Ende 900 ms, Vorrang High, 205000 B, Kettenende 900 ms\n/, 'Fall A: Kopf, Teilzeiten, Kette mit Start, Ende, Vorrang')
  const zeitJson = JSON.parse(readFileSync(zA.ausgabe, 'utf8'))
  assert.deepEqual(Object.keys(zeitJson.zeitleiste), Object.keys(SEITEN), 'Ausgabe-JSON: jede Seite hat ihre Zeitleiste')
  assert.deepEqual(zeitJson.zeitleiste.Datenbank[1].phasen, { timeToFirstByte: 12, resourceLoadDelay: 301, resourceLoadDuration: 450, elementRenderDelay: 5 }, 'Teilzeiten im Ausgabe-JSON')
  assert.equal(zeitJson.zeitleiste.Kalender[0].kette[1].url, '/img/banner.jpg', 'Kette im Ausgabe-JSON')
  const zB = lauf('zeit-b', 900, { zeit: 'B', zeitleiste: true })
  assert.match(zB.stdout, /Kalender Lauf 1 Zeitleiste LCP-Phasen: TTFB 20 ms, Ladeverzug –, Ladedauer –, Renderverzug 33 ms\nKalender Lauf 1 Zeitleiste kritische Kette: Zeitleiste nicht im Bericht\n/, 'Fall B: Text-LCP ohne Ladeschritte, Kette fehlt: klare Zeile')
  const zOhne = lauf('zeit-ohne', 900, { zeitleiste: true })
  assert.match(zOhne.stdout, /Titel Lauf 1 Zeitleiste LCP-Phasen: Zeitleiste nicht im Bericht\nTitel Lauf 1 Zeitleiste kritische Kette: Zeitleiste nicht im Bericht\n/, 'Negativfall: Angabe fehlt, nichts still übersprungen')
  assert.equal(zOhne.stdout.split('\n').filter((z) => z.includes('Zeitleiste nicht im Bericht')).length, 2 * 2 * Object.keys(SEITEN).length, 'je Seite und Lauf zwei Meldungen')
  // Gegenprobe ohne Schalter: keine Zeitleiste in Ausgabe und JSON; mit Schalter gleiche Ausgabe außer den Zeitleistenzeilen.
  const ohneSchalter = lauf('zeit-aus', 900, { zeit: 'A' })
  assert.doesNotMatch(ohneSchalter.stdout, /Zeitleiste/, 'ohne Schalter keine Zeitleistenzeile')
  assert.equal('zeitleiste' in JSON.parse(readFileSync(ohneSchalter.ausgabe, 'utf8')), false, 'ohne Schalter kein Schlüssel im Ausgabe-JSON')
  const ohneZeilen = (t) => t.split('\n').filter((z) => !/Zeitleiste|^  \/(index\.html|img\/banner\.jpg): Start/.test(z)).join('\n')
  assert.equal(ohneZeilen(zA.stdout), ohneSchalter.stdout, 'mit Schalter: Ausgabe sonst byte-gleich zu ohne Schalter')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('lighthouse-messen: 70 Zusicherungen ✓')
