/**
 * Start-Budget (19.11.2026): Die Texte der nachgeladenen Ansichten liegen in `web/src/lib/i18n-spaet.ts`. Jede Datei, die die App per
 * `import('…')` nachlädt, muss sie importieren (sonst zeigt die Ansicht rohe Schlüssel; ein Paket, das nur rechnet, ist ausgenommen, `rechnetNur`), und kein Schlüssel steht in beiden Tafeln.
 * „News“, „Entdecken“ und (seit 28.12.2026) die Datenbank laden nur ihre eigene Tafel (`i18n-spaet-<name>.ts`): Dann muss sie jeden späten Schlüssel tragen, den eine Datei ihres
 * Pakets nennt, und niemand im Paket holt die ganze Tafel.
 * Der Kalender ist ausgenommen: Er nennt nur frühe Texte (`check-kalender-paket.ts`), die Tafel wäre schwerer als er selbst.
 * Seit 25.12.2026 (N58) kommen auch die deutschen Schlagwort-Namen (3 KB gzip) erst mit ihnen.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const SRC = resolve(import.meta.dirname, '../web/src')
const LIB = join(SRC, 'lib')
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

function dateien(ordner: string): string[] {
  return readdirSync(ordner).flatMap((n) => {
    const p = join(ordner, n)
    return statSync(p).isDirectory() ? dateien(p) : /\.(ts|tsx)$/.test(n) ? [p] : []
  })
}

/** Ziele aller `import('./X.tsx')` in `web/src`, ohne Typ-Verweise (`typeof import`) und ohne das Vorwärmen. */
export function nachgeladeneWurzeln(quellen: Map<string, string>): string[] {
  const ziele = new Set<string>()
  for (const [pfad, text] of quellen) {
    if (pfad.endsWith('nachlade-vorwaermen.ts')) continue
    for (const m of text.matchAll(/(?<!typeof )import\('(\.[^']+\.tsx?)'\)/g)) ziele.add(resolve(dirname(pfad), m[1]))
  }
  return [...ziele].sort()
}

export function schluessel(text: string): string[] {
  return [...text.matchAll(/^ {2}'([^']+)':/gm)].map((m) => m[1])
}

const SHARED = resolve(SRC, '../../shared')
const TAFEL = /^import '((?:\.\.?\/)+(?:lib\/)?i18n-spaet(-[a-z]+)?\.ts)'/m

/** Die Dateien, die mit `wurzel` in ein Paket kommen: ihre statischen Importe, ohne die Texttafeln und ohne `ohne` (das Start-Bündel). */
export function paketDateien(wurzel: string, lies: (p: string) => string | undefined, ohne: ReadonlySet<string> = new Set(), in_ = new Set<string>()): Set<string> {
  const text = in_.has(wurzel) || ohne.has(wurzel) || /i18n-(spaet(-[a-z]+)?|knoten)\.ts$/.test(wurzel) ? undefined : lies(wurzel)
  if (text === undefined) return in_
  in_.add(wurzel)
  for (const [, ziel] of text.matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?'([^']+\.tsx?)'/gm)) {
    paketDateien(ziel.startsWith('@shared/') ? join(SHARED, ziel.slice(8)) : ziel.startsWith('@/') ? join(SRC, ziel.slice(2)) : resolve(dirname(wurzel), ziel), lies, ohne, in_)
  }
  return in_
}

/** Späte Schlüssel, die ein Quelltext nennt: ganz in Anführungszeichen, oder alle mit dem Anfang einer Vorlage (`news.art.${…}`). */
export function genannteSchluessel(text: string, spaete: ReadonlySet<string>): string[] {
  const ganz = [...text.matchAll(/['"`]([a-zA-Z]+\.[\w.]+)['"`]/g)].map((m) => m[1]!).filter((k) => spaete.has(k))
  const anfaenge = [...text.matchAll(/`([a-zA-Z]+\.[\w.]*)\$\{/g)].map((m) => m[1]!)
  return [...new Set([...ganz, ...[...spaete].filter((k) => anfaenge.some((a) => k.startsWith(a)))])]
}

/** Ein Paket, das nur rechnet (`such-varianten.ts`, 28.12.2026), braucht keine Texte: eine `.ts`-Wurzel, deren Dateien außerhalb des Starts nirgends `i18n` nennen. */
export function rechnetNur(wurzel: string, lies: (p: string) => string | undefined, start: ReadonlySet<string>): boolean {
  return wurzel.endsWith('.ts') && [...paketDateien(wurzel, lies, start)].every((p) => !/i18n/.test(lies(p) ?? ''))
}

const quellen = new Map(dateien(SRC).map((p) => [p, readFileSync(p, 'utf8')] as const))
const wurzeln = nachgeladeneWurzeln(quellen).filter((p) => !p.endsWith('KalenderBereich.tsx'))
/* 7 seit 16.12.2026: der Patch-Notes-Dialog liegt statisch im Bündel, damit ein alter Tab ihn noch öffnet (PR 6983). */
pruefe('es gibt nachgeladene Wurzeln', wurzeln.length >= 7, wurzeln.length)
const tafelVon = (p: string) => TAFEL.exec(quellen.get(p) ?? '')?.[1]?.split('/').pop()
const liesQuelle = (p: string) => (existsSync(p) ? readFileSync(p, 'utf8') : undefined)
const startDateien = paketDateien(join(SRC, 'main.tsx'), liesQuelle)
const ohne = wurzeln.filter((p) => !tafelVon(p) && !rechnetNur(p, liesQuelle, startDateien))
pruefe('jede nachgeladene Wurzel importiert eine Tafel der späten Texte', ohne.length === 0, ohne.map((p) => p.replace(SRC, '')))

const tafeln = readdirSync(LIB).filter((n) => /^i18n-(spaet(-[a-z]+)?|antwort|filter|herkunft|sprecher|tv|zeilen)\.ts$/.test(n) && n !== 'i18n-spaet-ablage.ts')
const jeTafel = new Map(tafeln.map((n) => [n, schluessel(quellen.get(join(LIB, n)) ?? '')] as const))
const spaet = new Set([...jeTafel.values()].flat())
pruefe('kein Schlüssel steht in zwei späten Tafeln', spaet.size === [...jeTafel.values()].flat().length, [...jeTafel.values()].flat().filter((k, i, a) => a.indexOf(k) !== i))
{
  const lies = liesQuelle
  const start = startDateien
  const imStart = [...start].filter((p) => genannteSchluessel(lies(p) ?? '', spaet).length > 0).map((p) => p.split(/[\\/]/).pop()).sort()
  /* Sie zeigt den Text nur im Filterfeld, das die ganze Tafel mitbringt. Käme eine Datei dazu, die auch neben „News“ steht, fehlte ihr Text dort. */
  pruefe('im Start-Bündel nennt nur die Zahl der Filterpille späte Texte', imStart.join() === 'ui.tsx', imStart)
  const schlank = wurzeln.filter((p) => tafelVon(p) && tafelVon(p) !== 'i18n-spaet.ts')
  pruefe('Datenbank, News, Entdecken und was beide nachladen, holen nur ihre eigene Tafel', schlank.map((p) => `${p.split(/[\\/]/).pop()} ${tafelVon(p)}`).join() === 'DatenbankBereich.tsx i18n-spaet-datenbank.ts,NewsView.tsx i18n-spaet-news.ts,EmpfehlungView.tsx i18n-spaet-entdecken.ts,Schritte.tsx i18n-spaet-entdecken.ts,news-spaet.tsx i18n-spaet-news.ts', schlank.map((p) => tafelVon(p)))
  for (const w of schlank) {
    const name = w.split(/[\\/]/).pop()
    const paket = [...paketDateien(w, lies, start)]
    const eigene = new Set(jeTafel.get(tafelVon(w)!))
    const genannt = paket.flatMap((p) => genannteSchluessel(lies(p) ?? '', spaet).map((k) => [k, p.replace(SRC, '')]))
    const fehlt = genannt.filter(([k]) => !eigene.has(k!))
    pruefe(`${name}: jeder späte Text ihrer ${paket.length} Dateien steht in ihrer Tafel`, genannt.length > 5 && fehlt.length === 0, fehlt)
    const ganze = paket.filter((p) => tafelVon(p) === 'i18n-spaet.ts')
    pruefe(`${name}: niemand im Paket holt die ganze Tafel`, ganze.length === 0, ganze)
  }
}
{
  const welt: Record<string, string> = { '/w/A.tsx': "import type { T } from './typ.ts'\nimport './lib/i18n-spaet-a.ts'\nimport { b } from './b.ts'\nexport { c } from './c.ts'", '/w/b.ts': "import { a } from './A.tsx'\nimport { s } from './start.ts'", '/w/c.ts': 'x', '/w/typ.ts': 'x', '/w/start.ts': 'x', '/w/lib/i18n-spaet-a.ts': 'x' }
  const gefunden = [...paketDateien(resolve('/w/A.tsx'), (p) => welt[p.replace(resolve('/'), '/').replace(/\\/g, '/')], new Set([resolve('/w/start.ts')]))].map((p) => p.split(/[\\/]/).pop())
  pruefe('Fall: statische Importe und Weitergaben zählen, auch im Kreis; Typen, Tafeln und das Start-Bündel nicht', gefunden.join() === 'A.tsx,b.ts,c.ts', gefunden)
  const s = new Set(['a.b', 'a.c', 'news.art.neu', 'news.art.disc', 'news.leer'])
  pruefe('Fall: Schlüssel in jeder Anführung und über den Anfang einer Vorlage', genannteSchluessel("t('a.b') + t(\"a.c\") + t(`news.art.${x}`) + t('fremd.wort')", s).join() === 'a.b,a.c,news.art.neu,news.art.disc', genannteSchluessel("t('a.b') + t(`news.art.${x}`)", s))
}
const frueh = readdirSync(LIB).filter((n) => /^i18n(-[a-z]+)?\.tsx?$/.test(n) && !/spaet|knoten|antwort|filter|herkunft|sprecher|tv|zeilen/.test(n)).flatMap((n) => schluessel(quellen.get(join(LIB, n)) ?? ''))
{
  /* `T` im Panel nimmt jeden String, der Typ fängt einen verlorenen Text dort nicht. */
  const bekannt = new Set([...frueh, ...spaet])
  const benannt = [...quellen].filter(([p]) => !/[\\/]i18n[^\\/]*$/.test(p)).flatMap(([p, t]) => [...t.matchAll(/'((?:antwort|detail|kostenlos)\.\w+)'/g)].map((m) => [m[1]!, p.replace(SRC, '')] as const))
  const ohneText = benannt.filter(([k]) => !bekannt.has(k))
  pruefe('jeder Text, den das Panel beim Namen nennt, steht in einer Tafel', benannt.length > 150 && ohneText.length === 0, [benannt.length, ohneText])
}
pruefe('die späten Texte sind nicht leer', spaet.size > 400, spaet.size)
pruefe('kein Schlüssel steht in der frühen und der späten Tafel', frueh.every((k) => !spaet.has(k)), frueh.filter((k) => spaet.has(k)))
pruefe('Fall: Wurzel ohne Import wird erkannt', nachgeladeneWurzeln(new Map([['/x/a.tsx', "x(() => import('./B.tsx'))"]])).join() === resolve('/x/B.tsx'))
{
  const w: Record<string, string> = { '/r/rechnen.ts': "import { a } from './a.ts'", '/r/a.ts': 'export const a = 1', '/r/text.ts': "import { a } from './mit.ts'", '/r/mit.ts': "import { t } from './i18n.tsx'", '/r/Bild.tsx': 'export const b = 1' }
  const l = (p: string) => w[p.replace(resolve('/'), '/').replace(/\\/g, '/')]
  pruefe('Fall: nur ein Paket ohne Texte darf ohne Tafel sein', ['/r/rechnen.ts', '/r/text.ts', '/r/Bild.tsx'].map((p) => rechnetNur(resolve(p), l, new Set())).join() === 'true,false,false')
}
pruefe('Fall: typeof import zählt nicht', nachgeladeneWurzeln(new Map([['/x/a.tsx', "T<typeof import('./B.tsx').B>"]])).length === 0)

{
  const leser = [...quellen].filter(([, t]) => t.includes('mappings-keywords')).map(([p]) => p.replace(LIB, '')).filter((p) => !p.endsWith('i18n-spaet-ablage.ts'))
  pruefe('die Schlagwort-Namen liest nur i18n-spaet.ts (sonst lägen sie wieder im Start-Bündel)', leser.join().replace(/\\/g, '/') === '/i18n-spaet.ts', leser)
  await import('../web/src/lib/i18n-spaet.ts')
  const { useLang } = await import('../web/src/lib/i18n.tsx')
  const wort = (n: string): string => useLang().tKeyword(n)
  pruefe('mit den späten Texten nennt tKeyword den deutschen Namen; ein unbekanntes Schlagwort bleibt, wie es ist', wort('Acrobatics') === 'Akrobatik' && wort('Angels') === 'Engel' && wort('Gibt Es Nicht') === 'Gibt Es Nicht', wort('Acrobatics'))
}

if (fehler) {
  console.error(`check-start-texte: ${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-start-texte: ok (jede Wurzel hat ihre Texte, Tafeln überschneiden sich nicht)')
