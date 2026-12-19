/**
 * Zusicherungen zu `berlinTagUndZeit` (Tag und Uhrzeit in Berliner Zeit für die Vermerk-Zeilen im Panel) mit festen Zeitpunkten:
 * Winter, Sommer, Tageswechsel gegenüber UTC und die Umstellung im März. Aufruf: `npm run check:logic`.
 */
import { berlinTagUndZeit } from '../web/src/lib/berlin-zeit.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const FAELLE: [string, string, string, string][] = [
  ['Winter (UTC+1)', '2026-12-19T15:29:00Z', '2026-12-19', '16:29'],
  ['Sommer (UTC+2), Tag wechselt gegenüber UTC', '2026-07-01T22:30:00Z', '2026-07-02', '00:30'],
  ['Winter, Tag wechselt gegenüber UTC', '2026-12-31T23:05:00Z', '2027-01-01', '00:05'],
  ['eine Minute vor der Umstellung auf Sommerzeit', '2026-03-29T00:59:00Z', '2026-03-29', '01:59'],
  ['Umstellung auf Sommerzeit: aus 02:00 wird 03:00', '2026-03-29T01:00:00Z', '2026-03-29', '03:00'],
]
/* Zähler um den Konstruktor: Die Formatierer sind teuer (am Handy einige ms), sie dürfen nicht je Aufruf neu entstehen. */
const Echt = Intl.DateTimeFormat
let gebaut = 0
const Zaehler = function (this: unknown, ...a: ConstructorParameters<typeof Echt>) {
  gebaut++
  return new Echt(...a)
} as unknown as typeof Intl.DateTimeFormat
Intl.DateTimeFormat = Zaehler

for (const [name, iso, tag, zeit] of FAELLE) {
  const r = berlinTagUndZeit(new Date(iso))
  pruefe(`${name}: ${iso} → ${tag} ${zeit}`, r.tag === tag && r.zeit === zeit, r)
}
for (let i = 0; i < 50; i++) berlinTagUndZeit(new Date(`2026-12-19T15:${String(i).padStart(2, '0')}:00Z`))
Intl.DateTimeFormat = Echt
pruefe('55 Aufrufe bauen genau zwei Formatierer (Tag, Uhrzeit)', gebaut === 2, gebaut)

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nBerliner Zeit: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
