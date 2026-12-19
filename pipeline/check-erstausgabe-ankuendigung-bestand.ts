/**
 * Erstausgabe nur aus Ankündigung gegen `data/erstausgabe-von-hand.yaml` (N-246, 12.12.2026, Anlass Kubo): Ein „von“-Tag nach dem Abruftag
 * des Eintrags ist rot, denn eine Quelle von vor dem Tag belegt kein Erscheinen. Einträge ohne erkennbaren Abruftag im Kommentar
 * darüber sind „nicht prüfbar“; ihre Zahl ist eine Ratsche (N-250): `tools/erstausgabe-abruf-grenze.json`, sie darf nicht steigen
 * (neue Einträge brauchen „Abruf TT.MM.JJJJ“ im Kommentar darüber) und sinkt nur durch --festschreiben. Bei Basis zug gilt das Minimum aus
 * eigener Datei und origin/main (tools/ratsche-main.mjs). Ankündigungswörter im Kommentar oder Zitat ergeben eine Warnzeile (Exit 0).
 * Regel und Zerlegung: `lib/erstausgabe-ankuendigung.ts`; Test mit Kulisse: `check-erstausgabe-ankuendigung.ts`.
 *
 * Aufruf: npx tsx pipeline/check-erstausgabe-ankuendigung-bestand.ts [yaml-pfad] [--grenze <datei>] [--festschreiben]
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from './lib/util.ts'
import { melde } from './lib/quarantaene.ts'
import { bestandWarnzeile } from './lib/bestand-warnzeile.ts'
import { ERSTAUSGABE_VON_HAND } from './lib/erstausgabe-von-hand.ts'
import { abrufGrenzeNeu, abrufRatsche, bewerteAnkuendigung } from './lib/erstausgabe-ankuendigung.ts'
import { NETZ_EXIT, ratscheExit, wirksamOderNull } from '../tools/ratsche-main.mjs'

const args = process.argv.slice(2)
const grenzeAt = args.indexOf('--grenze')
const grenzDatei = grenzeAt >= 0 ? resolve(args[grenzeAt + 1] ?? '') : resolve(ROOT, 'tools/erstausgabe-abruf-grenze.json')
const pfad = args.find((a, i) => !a.startsWith('--') && i !== grenzeAt + 1) ?? resolve(ROOT, ERSTAUSGABE_VON_HAND)
const b = bewerteAnkuendigung(existsSync(pfad) ? readFileSync(pfad, 'utf8') : '')

const eigen = JSON.parse(readFileSync(grenzDatei, 'utf8')) as { erlaubt?: number }
if (!Number.isInteger(eigen.erlaubt)) {
  console.error(`FEHLER: ${grenzDatei}: Feld „erlaubt“ fehlt oder ist keine Zahl.`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
// Bei Basis zug gilt das Minimum mit der Datei auf origin/main; main nicht lesbar → rot (fail closed).
const wirksam = wirksamOderNull({ erlaubt: eigen.erlaubt as number }, grenzDatei, { cwd: ROOT })
if (!wirksam) {
  // Netzfehler (origin/main nicht holbar): nicht prüfbar, Exit 3 ohne Zeile „VERSTÖSSE“ (nie „VERSTÖSSE: 0“, tools/tmdb-bilddatum-bestand.mjs).
  if (ratscheExit() === NETZ_EXIT) console.error('Erstausgabe von Hand: nicht prüfbar (Netz), kein Urteil.')
  else console.log('VERSTÖSSE: 1')
  process.exit(ratscheExit())
}
const ratsche = abrufRatsche(b.nichtPruefbar.length, wirksam.erlaubt)

if (b.hinweise.length) console.log(bestandWarnzeile('Erstausgabe von Hand', 'Einträge mit Ankündigungswort im Kommentar oder Zitat (Beleg nach dem Tag prüfen)', b.hinweise.map((h) => Number.parseInt(h, 10))))
console.log(`Erstausgabe nur aus Ankündigung: ${b.eintraege} Einträge, ${b.geprueft} mit Abruftag geprüft, ${b.nichtPruefbar.length} nicht prüfbar (kein Abruftag im Kommentar, erlaubt ${wirksam.erlaubt}), ${b.rot.length} rot.`)
if (ratsche.hinweis) console.log(`Hinweis: ${ratsche.hinweis}`)
if (args.includes('--festschreiben')) {
  const neu = abrufGrenzeNeu(b.nichtPruefbar.length, eigen.erlaubt as number)
  if (neu === null) {
    console.error(`FEHLER: ${b.nichtPruefbar.length} Einträge ohne Abruftag liegen über der Grenze ${eigen.erlaubt}: nicht festgeschrieben.`)
    process.exit(1)
  }
  writeFileSync(grenzDatei, neu)
  console.log(`Grenze auf ${b.nichtPruefbar.length} gesetzt.`)
  process.exit(0)
}
const verstoesse = b.rot.length + b.abweichung.length + ratsche.ueber
for (const a of b.abweichung) console.error(`FEHLER: ${ERSTAUSGABE_VON_HAND}: ${a}`)
if (b.rot.length) {
  for (const z of b.rot) melde(Number.parseInt(z, 10), 'erstausgabe-ankuendigung', z.slice(z.indexOf(':') + 2))
  console.error(`FEHLER: ${b.rot.length} Einträge in ${ERSTAUSGABE_VON_HAND} mit „von“ nach dem Abruftag der Quelle oder mit Zeitraum ohne Abruftag — Beleg nach dem Tag suchen, Abruftag ergänzen oder Datum streichen:\n${b.rot.join('\n')}`)
}
if (ratsche.fehler) console.error(`FEHLER: ${ratsche.fehler} (${ERSTAUSGABE_VON_HAND}, Grenze tools/erstausgabe-abruf-grenze.json wird nicht angehoben).`)
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
