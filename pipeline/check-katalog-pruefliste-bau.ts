/**
 * Test des Bauschritts `bau/13-15-katalog-pruefliste.ts` als Prozesslauf gegen eine Kulisse (`AK_ROOT`), Auflage des Prüfers zu PR 7131 (18.12.2026):
 * Im echten Bestand ist die Prüfliste leer (14 Treffer, alle erklärt), der Bau zeigt also nie eine gefüllte Liste. Die Kulisse hat je Urteil einen Fall:
 * unsicher (Befund veraltet), erklärt (entfernter Verweis), eindeutig (Befund datiert 2999, gilt also an jedem Tag), dazu ein Titel mit Weg.
 * In die Datei darf nur der unsichere. Dazu der Aufrufer: `liefereAus` in build.ts ruft `schreibeKatalogPruefliste()` auf oberster Ebene. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import ts from 'typescript'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const netflix = (id: number) => ({ anbieter: 'Netflix', art: 'FLATRATE', audio: ['de', 'ja'], url: `https://www.netflix.com/de/title/8000000${id}` })
const befund = (id: number, geprueftAm: string) => ({ geprueftAm, jwId: `ts90000${id}`, tmdbId: 90_000 + id, angebote: [netflix(id)] })
const titel = (id: number, titleDe: string, mitWeg = false) => ({ id, titleDe, streams: mitWeg ? [{ platform: 'netflix', url: netflix(id).url }] : [], watchLinks: [] })

const wurzel = mkdtempSync(join(tmpdir(), 'katalog-pruefliste-bau-'))
const datei = join(wurzel, 'data/katalog-ohne-weg-pruefliste.json')
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const schreibe = (pfad: string, inhalt: unknown): void => writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  schreibe('public/data/titles.json', [titel(1, 'Veraltet'), titel(2, 'Entfernt'), titel(4, 'Mit Weg', true)])
  schreibe('public/data/cartoons.json', [titel(3, 'Eindeutig')])
  schreibe('data/justwatch-audio.json', { 1: befund(1, '2020-01-01'), 2: befund(2, '2020-01-01'), 3: befund(3, '2999-01-01'), 4: befund(4, '2999-01-01') })
  schreibe('data/verweise-entfernt.json', { verweise: [{ titleId: 2, plattform: 'netflix', grund: 'belegtes Nein' }] })
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), '# leer\n')
  /* Alte Liste mit einem Eintrag, den es nicht mehr gibt: der Lauf ersetzt sie ganz. */
  schreibe('data/katalog-ohne-weg-pruefliste.json', { unsicher: [{ titleId: 77, titel: 'alt' }] })

  const skript = join(wurzel, 'lauf.ts')
  const modul = new URL('./bau/13-15-katalog-pruefliste.ts', import.meta.url).href
  writeFileSync(skript, `import { schreibeKatalogPruefliste } from '${modul}'\nschreibeKatalogPruefliste()\n`)
  const lauf = () => spawnSync(process.execPath, ['--import', 'tsx', skript], { encoding: 'utf8', windowsHide: true, timeout: 60_000, env: { ...process.env, AK_ROOT: wurzel } })

  const eins = lauf()
  const ausgabe = `${eins.stdout}${eins.stderr}`
  pruefe('Prozess: Exit 0', eins.status === 0, ausgabe)
  const erste = readFileSync(datei, 'utf8')
  const liste = JSON.parse(erste) as { unsicher: { titleId: number; plattform: string; urteil: string; grund?: string; url: string }[] }
  pruefe('Datei: genau der unsichere Treffer, der alte Eintrag ist weg', JSON.stringify(liste.unsicher.map((t) => t.titleId)) === '[1]', liste)
  const t = liste.unsicher[0]
  pruefe('Eintrag: Plattform, Urteil, Grund und Titelseite', t?.plattform === 'netflix' && t.urteil === 'unsicher' && t.grund === 'JustWatch-Befund veraltet' && t.url === netflix(1).url, t)
  pruefe('Datei: nur der Schlüssel „unsicher“, weder erklärte noch eindeutige Treffer', JSON.stringify(Object.keys(liste)) === '["unsicher"]' && !erste.includes('"erklaert"') && !erste.includes('"eindeutig"'), erste)
  pruefe('Logzeile zählt alle drei Urteile', ausgabe.includes('Katalogtreffer ohne Weg: 3 — eindeutig 1, erklaert (entfernt: belegtes Nein) 1, unsicher (JustWatch-Befund veraltet) 1'), ausgabe)
  pruefe('Warnung nennt den eindeutigen Treffer (Cartoon), nicht den unsicheren', ausgabe.includes('⚠ WARNUNG 1 Katalogtreffer mit deutscher Tonspur ohne Weg: Eindeutig (3, netflix)'), ausgabe)
  const zwei = lauf()
  pruefe('zweiter Lauf: Exit 0 und dieselbe Datei', zwei.status === 0 && readFileSync(datei, 'utf8') === erste, zwei.stderr)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

/* Der Aufrufer: `liefereAus` in build.ts ruft schreibeKatalogPruefliste() unbedingt auf der obersten Ebene seines Rumpfs (Vorbild: check-cover-luecken-bau.ts). */
const quelle = ts.createSourceFile('build.ts', readFileSync(new URL('./build.ts', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true)
const aufrufer = quelle.statements.find((s): s is ts.FunctionDeclaration => ts.isFunctionDeclaration(s) && s.name?.text === 'liefereAus')
const oberste = (aufrufer?.body?.statements ?? []).flatMap((s) => (ts.isExpressionStatement(s) ? [s.expression] : []))
const ruft = oberste.some((e) => ts.isCallExpression(e) && ts.isIdentifier(e.expression) && e.expression.text === 'schreibeKatalogPruefliste' && e.arguments.length === 0)
pruefe('build.ts: liefereAus ruft schreibeKatalogPruefliste() auf', ruft)

if (verletzt) {
  console.error(`check-katalog-pruefliste-bau: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-katalog-pruefliste-bau: alle Zusicherungen halten (7 Prozess-, 1 Aufrufer-Fall)')
