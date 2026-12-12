/**
 * Test „Erstausgabe nur aus Ankündigung“ (N-246, 12.12.2026) mit erfundener Kulisse; kein Lesen des echten Bestands.
 * Anlass: Kubo, „von“ 10.12.2026 belegt nur durch eine Vorankündigung vom 09.12. Regel: `lib/erstausgabe-ankuendigung.ts`.
 * Der Bestandsaufruf (`check-erstausgabe-ankuendigung-bestand.ts`) läuft als Prozess gegen eine Kulissendatei, damit Exit-Code und Marke belegt sind.
 * Aufruf: `npm run check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { abrufTag, bewerteAnkuendigung } from './lib/erstausgabe-ankuendigung.ts'

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const eintrag = (id: number, von: string, kopf: string[]): string =>
  `${kopf.map((z) => `# ${z}`).join('\n')}${kopf.length ? '\n' : ''}- anilistId: ${id}\n  title: 'Kulisse ${id}'\n  von: '${von}'\n  publisher: 'X'\n  sources:\n    - https://x.invalid/${id}\n`

/* Abruftag aus dem Kommentar: spätester hinter Abruf/abgerufen/gelesen. */
pruefe('abrufTag: „(Abruf 09.12.2026)“', abrufTag('Vorankündigung (Abruf 09.12.2026)') === '2026-12-09')
pruefe('abrufTag: „abgerufen am 22.11.2026“', abrufTag('fernsehserien.de abgerufen am 22.11.2026') === '2026-11-22')
pruefe('abrufTag: der spätere von zwei', abrufTag('Abruf 01.11.2026 und Abruf 12.12.2026') === '2026-12-12')
pruefe('abrufTag: ein Datum ohne Stichwort zählt nicht', abrufTag('Anime2You 29.11.2026 nennt den Termin') === undefined)
pruefe('abrufTag: „abgerufen“ ohne Datum', abrufTag('fernsehserien.de (abgerufen) „German premiere“') === undefined)

/* Je Rolle zwei Glieder: Quelle vor dem Tag (rot), am Tag und danach (grün), ohne Abruftag (nicht prüfbar). */
const text = [
  eintrag(900001, '2026-12-10', ['Vorankündigung „Morgen“ (Abruf 09.12.2026)']),
  eintrag(900002, '2026-12-20', ['Seite gelesen 12.12.2026']),
  eintrag(900003, '2026-12-10', ['Meldung vom Tag (Abruf 10.12.2026)']),
  eintrag(900004, '2026-12-10', ['Meldung danach (Abruf 11.12.2026)']),
  eintrag(900005, '2026-12-10', ['Quelle gelesen, aber ohne Tag']),
  eintrag(900006, '2026-12-10', []),
].join('\n')
const b = bewerteAnkuendigung(text)
pruefe('Kulisse: sechs Einträge', b.eintraege === 6, b.eintraege)
pruefe('rot: Quelle einen Tag vor „von“ und Quelle Wochen vor „von“', b.rot.map((z) => z.split(':')[0]).join() === '900001,900002', b.rot)
pruefe('grün: Quelle am Tag und nach dem Tag sind nicht rot', !b.rot.some((z) => /^90000[34]/.test(z)), b.rot)
pruefe('geprüft: vier mit Abruftag', b.geprueft === 4, b.geprueft)
pruefe('nicht prüfbar: Kommentar ohne Abruftag und ohne Kommentar', b.nichtPruefbar.join() === '900005,900006', b.nichtPruefbar)
pruefe('Hinweis „morgen“ nennt den Eintrag', b.hinweise.length === 1 && b.hinweise[0]!.startsWith('900001'), b.hinweise)
pruefe('Hinweis: „ab dem“, „erscheint“, „vorbestell“ je einzeln', ['Ab dem 05.01. (Abruf 01.01.2026)', 'erscheint am 05.01. (Abruf 01.01.2026)', 'Vorbestellung (Abruf 01.01.2026)'].every((k) => bewerteAnkuendigung(eintrag(900007, '2026-01-05', [k])).hinweise.length === 1))
pruefe('Hinweis auch aus dem Zitat von deFolgen (Feld im Eintrag, nicht im Kommentar)', bewerteAnkuendigung(`${eintrag(900013, '2026-01-05', ['Abruf 01.01.2026'])}  deFolgen:\n    zitat: „Folge 2 erscheint nächste Woche“\n`).hinweise.length === 1)
pruefe('Kommentar eines anderen Eintrags zählt nicht (Leerzeile trennt)', bewerteAnkuendigung(`# Abruf 12.12.2026\n\n${eintrag(900008, '2026-12-20', [])}`).nichtPruefbar.join() === '900008')
pruefe('Kommentar des Vorgängers zählt nicht', bewerteAnkuendigung(`${eintrag(900009, '2026-01-01', ['Abruf 12.12.2026'])}${eintrag(900010, '2026-12-20', [])}`).nichtPruefbar.join() === '900010')
pruefe('Grenze: „von“ gleich Abruftag ist nicht rot', bewerteAnkuendigung(eintrag(900011, '2026-12-09', ['Abruf 09.12.2026'])).rot.length === 0)
pruefe('Grenze: „von“ einen Tag nach dem Abruf ist rot', bewerteAnkuendigung(eintrag(900012, '2026-12-10', ['Abruf 09.12.2026'])).rot.length === 1)

/* Prozess: Exit-Code, Schlusszeile und Titelmarke gegen eine Kulissendatei im Temp-Ordner. */
const wo = mkdtempSync(join(tmpdir(), 'erst-ankuendigung-'))
const lauf = (inhalt: string) => {
  const datei = join(wo, 'von-hand.yaml')
  writeFileSync(datei, inhalt)
  return spawnSync(process.execPath, ['--import', 'tsx', 'pipeline/check-erstausgabe-ankuendigung-bestand.ts', datei], { encoding: 'utf8', timeout: 60000, cwd: join(import.meta.dirname, '..') })
}
try {
  const rot = lauf(text)
  pruefe('Prozess rot: Exit 1', rot.status === 1, rot.status)
  pruefe('Prozess rot: Schlusszeile „VERSTÖSSE: 2“', /VERSTÖSSE: 2\s*$/.test(rot.stdout), rot.stdout.slice(-200))
  pruefe('Prozess rot: Warnzeile nennt den Eintrag mit „Morgen“', rot.stdout.includes('⚠ WARNUNG Erstausgabe von Hand: 1 ') && rot.stdout.includes(': 900001'), rot.stdout.slice(0, 300))
  const marken = rot.stdout.split('\n').filter((z) => z.includes('"pruefung":"erstausgabe-ankuendigung"'))
  pruefe('Prozess rot: genau eine Titelmarke je Fund (900001, 900002)', marken.length === 2 && marken[0]!.includes('"titleId":900001') && marken[1]!.includes('"titleId":900002'), marken)
  const gruen = lauf([eintrag(900003, '2026-12-10', ['Abruf 10.12.2026']), eintrag(900004, '2026-12-10', ['Abruf 11.12.2026']), eintrag(900005, '2026-12-10', [])].join('\n'))
  pruefe('Prozess grün: Exit 0, „VERSTÖSSE: 0“, 1 nicht prüfbar', gruen.status === 0 && /VERSTÖSSE: 0/.test(gruen.stdout) && /1 nicht prüfbar/.test(gruen.stdout), gruen.stdout)
} finally {
  rmSync(wo, { recursive: true, force: true })
}

if (verletzt) process.exit(1)
console.log(`check-erstausgabe-ankuendigung: ${faelle} Fälle grün`)
