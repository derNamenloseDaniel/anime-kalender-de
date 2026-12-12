/**
 * Test des Laufwerkzeugs `tools/handlung-fakten.ts` (Faktensammler für eigene deutsche Handlungstexte). Die Bausteine (`tools/handlung-fakten/*.ts`) prüfen
 * `handlung-fakten.test.mjs` und die Einzeltests daneben; hier geht es um `main()`: Lückentitel finden, robots.txt beider Wikipedias prüfen, je Titel sammeln,
 * Karte schreiben, Zählung in `zusammenfassung[-teil].json`, Argumente `--ids` und `--max`, Schlusszeile „ENDE 0“ und der Abbruch bei gesperrter oder
 * nicht lesbarer robots.txt.
 * Der Test legt eine Wegwerf-Wurzel an (`AK_ROOT` und Arbeitsordner dort, also schreibt der Lauf nach `<wurzel>/data/cache/`, nie ins Repo) mit drei Titeln (zwei ohne
 * deutsche Handlung, einer mit) und setzt dem Kind eine Attrappe für `fetch` und `setTimeout` vor (`--import`): kein Netz, keine Wartezeit. Die Attrappe kennt
 * robots.txt und genau eine Wikipedia-Seite („Alpha Show“, englisch); alles andere ist 404.
 * Aufruf: node tools/handlung-fakten-lauf.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const TSX = import.meta.resolve('tsx')
const WERKZEUG = join(hier, 'handlung-fakten.ts')
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const ATTRAPPE = `import { appendFileSync, readFileSync } from 'node:fs'
const konfig = () => JSON.parse(readFileSync(process.env.STUB_KONFIG, 'utf8'))
const echt = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...a) => echt(f, 0, ...a)
globalThis.fetch = async (url) => {
  const k = konfig()
  const u = String(url)
  appendFileSync(process.env.STUB_LOG, u + '\\n')
  if (u.endsWith('/robots.txt')) return new Response(k.robots[new URL(u).host] ?? 'User-agent: *\\nAllow: /\\n', { status: k.robotsStatus ?? 200 })
  const seite = k.seiten[u]
  return seite === undefined ? new Response('', { status: 404 }) : new Response(seite, { status: 200 })
}
`
const SEITE = `'''Alpha Show''' is a 2020 Japanese anime television series produced by Studio S.

== Plot ==
Aki finds a map in the attic of her grandmother. She follows it to a hidden city beneath the old station. There she meets a guide who offers to teach her the rules of the city.
`

const wurzel = mkdtempSync(join(tmpdir(), 'handlung-lauf-'))
try {
  mkdirSync(join(wurzel, 'public/data/synopses'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  const schreibe = (pfad, inhalt) => writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  const titel = (id, name) => ({ id, titleEn: name, jpYear: 2020, format: 'TV', episodes: 12, franchiseId: 100 + id, genres: ['Action'], studios: ['Studio S'], streams: [] })
  schreibe('public/data/titles.json', [titel(1, 'Alpha Show'), titel(2, 'Beta Show'), titel(3, 'Gamma Show')])
  schreibe('public/data/franchises.json', {})
  schreibe('public/data/synopses/a.json', { 3: { de: 'Eine ausreichend lange deutsche Handlung, die der Titel schon hat und die kein Faktensammler braucht.' } })
  schreibe('data/anisearch-ids-hand.yaml', '')
  schreibe('data/kino-ankuendigungen.yaml', '')
  schreibe('data/ankuendigungen.yaml', 'eintraege: []\n')
  schreibe('attrappe.mjs', ATTRAPPE)
  const lauf = (konfig, ...args) => {
    schreibe('konfig.json', { robots: {}, seiten: { 'https://en.wikipedia.org/wiki/Alpha_Show?action=raw': SEITE }, ...konfig })
    writeFileSync(join(wurzel, 'aufrufe.log'), '')
    const r = spawnSync(process.execPath, ['--import', TSX, '--import', pathToFileURL(join(wurzel, 'attrappe.mjs')).href, WERKZEUG, ...args], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 120000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel, STUB_KONFIG: join(wurzel, 'konfig.json'), STUB_LOG: join(wurzel, 'aufrufe.log') },
    })
    return { r, zeilen: r.stdout.split('\n').filter(Boolean), aufrufe: readFileSync(join(wurzel, 'aufrufe.log'), 'utf8').split('\n').filter(Boolean) }
  }
  const karte = (id) => JSON.parse(readFileSync(join(wurzel, `data/cache/handlung-fakten/karten/${id}.json`), 'utf8'))

  // ---- voller Lauf ----
  const a = lauf({})
  pruefe('Lauf endet mit Exit 0 und der Schlusszeile „ENDE 0“', a.r.status === 0 && a.zeilen.at(-1) === 'ENDE 0', [a.r.status, a.r.stderr, a.zeilen.slice(-3)])
  pruefe('Zwei Lückentitel (1 und 2), der Titel mit deutscher Handlung (3) fehlt', /^\S+ 2 Titel$/.test(a.zeilen[0]) && !a.zeilen.some((z) => /\/2 3 /.test(z)), a.zeilen)
  pruefe('robots.txt beider Wikipedias wird vor allen Seiten geholt', a.aufrufe[0] === 'https://de.wikipedia.org/robots.txt' && a.aufrufe[1] === 'https://en.wikipedia.org/robots.txt', a.aufrufe.slice(0, 3))
  pruefe('Es gehen nur Abrufe an de.wikipedia.org und en.wikipedia.org hinaus', a.aufrufe.every((u) => /^https:\/\/(de|en)\.wikipedia\.org\//.test(u)), a.aufrufe)
  const z1 = a.zeilen.find((z) => z.includes('1/2 1 '))
  const z2 = a.zeilen.find((z) => z.includes('2/2 2 '))
  pruefe('Fortschrittszeile Titel 1: Einordnung „titel“ mit der gefundenen Seite en:Alpha Show/titel', Boolean(z1) && z1.includes('1/2 1 titel (') && z1.endsWith('Seiten: en:Alpha Show/titel'), a.zeilen)
  pruefe('Fortschrittszeile Titel 2: „zu dünn“, keine Seite (–)', Boolean(z2) && z2.includes('2/2 2 zu dünn (') && z2.endsWith('Seiten: –'), a.zeilen)
  pruefe('Karten liegen unter <Wurzel>/data/cache/handlung-fakten/karten: 1.json, 1.md, 1.quellsaetze.md, 1.quellen.json, 2.json; für Titel 3 keine', ['1.json', '1.md', '1.quellsaetze.md', '1.quellen.json', '2.json'].every((d) => existsSync(join(wurzel, 'data/cache/handlung-fakten/karten', d))) && !existsSync(join(wurzel, 'data/cache/handlung-fakten/karten/3.json')))
  pruefe('Karte 1: Einordnung „titel“, Karte 2: „zu dünn“', karte(1).einordnung === 'titel' && karte(2).einordnung === 'zu dünn', [karte(1).einordnung, karte(2).einordnung])
  const sum = JSON.parse(readFileSync(join(wurzel, 'data/cache/handlung-fakten/zusammenfassung.json'), 'utf8'))
  pruefe('Zusammenfassung (voller Lauf): titel 1, reihe 0, zu dünn 1, gesamt 2, ohne Abruffehler', sum.titel === 1 && sum.reihe === 0 && sum['zu dünn'] === 1 && sum.gesamt === 2 && sum.mitAbrufFehler === 0, sum)
  pruefe('Die Zählung steht auch als letzte JSON-Zeile vor „ENDE 0“', a.zeilen.at(-2) === JSON.stringify(sum), a.zeilen.slice(-3))
  pruefe('Zweiter Lauf holt nichts nach: Wikipedia kommt aus dem Cache (nur die zwei robots.txt-Abrufe)', (() => { const b = lauf({}); return b.r.status === 0 && b.aufrufe.length === 2 })())

  // ---- Argumente ----
  rmSync(join(wurzel, 'data/cache'), { recursive: true, force: true })
  const ids = lauf({}, '--ids', '2')
  pruefe('--ids 2: ein Titel, Karte nur für 2, Zählung in zusammenfassung-teil.json (nicht zusammenfassung.json)', /^\S+ 1 Titel$/.test(ids.zeilen[0]) && existsSync(join(wurzel, 'data/cache/handlung-fakten/karten/2.json')) && !existsSync(join(wurzel, 'data/cache/handlung-fakten/karten/1.json')) && existsSync(join(wurzel, 'data/cache/handlung-fakten/zusammenfassung-teil.json')) && !existsSync(join(wurzel, 'data/cache/handlung-fakten/zusammenfassung.json')), [ids.r.status, ids.zeilen, ids.r.stderr])
  rmSync(join(wurzel, 'data/cache'), { recursive: true, force: true })
  const max = lauf({}, '--max', '1')
  pruefe('--max 1: nur der erste Lückentitel (1), Zählung in zusammenfassung-teil.json', /^\S+ 1 Titel$/.test(max.zeilen[0]) && existsSync(join(wurzel, 'data/cache/handlung-fakten/karten/1.json')) && !existsSync(join(wurzel, 'data/cache/handlung-fakten/karten/2.json')) && existsSync(join(wurzel, 'data/cache/handlung-fakten/zusammenfassung-teil.json')), [max.r.status, max.zeilen, max.r.stderr])
  pruefe('--max 1: gesamt 1 in der Teil-Zählung', JSON.parse(readFileSync(join(wurzel, 'data/cache/handlung-fakten/zusammenfassung-teil.json'), 'utf8')).gesamt === 1)

  // ---- robots.txt ----
  rmSync(join(wurzel, 'data/cache'), { recursive: true, force: true })
  const gesperrt = lauf({ robots: { 'en.wikipedia.org': 'User-agent: *\nDisallow: /wiki/\n' } })
  pruefe('robots.txt sperrt /wiki/ : Exit ≠ 0, kein „ENDE 0“, keine Seite abgerufen', gesperrt.r.status !== 0 && !gesperrt.zeilen.includes('ENDE 0') && gesperrt.aufrufe.every((u) => u.endsWith('/robots.txt')) && gesperrt.r.stderr.includes('sperrt'), [gesperrt.r.status, gesperrt.aufrufe, gesperrt.r.stderr.slice(0, 300)])
  const unlesbar = lauf({ robotsStatus: 503 })
  pruefe('robots.txt nicht lesbar (503): Exit ≠ 0, kein „ENDE 0“, keine Karte', unlesbar.r.status !== 0 && !unlesbar.zeilen.includes('ENDE 0') && !existsSync(join(wurzel, 'data/cache/handlung-fakten/karten/1.json')), [unlesbar.r.status, unlesbar.r.stderr.slice(0, 300)])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('handlung-fakten-lauf: ok')
