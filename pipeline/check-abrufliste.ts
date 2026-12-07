/**
 * Zusicherungen zur Abrufliste des Kennungs-Wegs (`pipeline/lib/abrufliste.ts`): aufgelöste Kennungen, Handwege und angekündigte Titel
 * (`data/ankuendigungen.yaml`), je Kennung einmal; ein Eintrag ohne Kennung wird übersehen. Reine Einheit mit Wegwerf-Wurzel, kein Netz. Aufruf: `check:logic`.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ankuendigungsKennungen, kuratierteAbrufliste } from './lib/abrufliste.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'ak-abrufliste-'))
mkdirSync(join(wurzel, 'data'))
const eintrag = (zeilen: string): string => `  - platform: crunchyroll\n    omuAb: 2026-10-07\n    synchro: offen\n    stand: 2026-09-15\n${zeilen}`
writeFileSync(
  join(wurzel, 'data', 'ankuendigungen.yaml'),
  `eintraege:\n${eintrag('    anilistId: 900101\n')}${eintrag('    anilistId: 900102\n')}${eintrag('    titel: ohne Kennung\n')}${eintrag('    anilistId: 900101\n')}${eintrag('    anilistId: "900105"\n')}`,
)
const ausDatei = ankuendigungsKennungen(wurzel)
pruefe('Kennungen der Ankündigungen: ganze Zahlen, Eintrag ohne Kennung und Text-Kennung übersehen', JSON.stringify(ausDatei) === JSON.stringify([900101, 900102, 900101]), ausDatei)

const liste = kuratierteAbrufliste({ a: 900001, b: 900002 }, [900002, 900003], [900101, 900102, 900001])
pruefe('Abrufliste: aufgelöste, Hand- und angekündigte Kennungen, je einmal, in Reihenfolge', JSON.stringify(liste) === JSON.stringify([900001, 900002, 900003, 900101, 900102]), liste)
pruefe('Abrufliste ohne dritte Liste: wie bisher', JSON.stringify(kuratierteAbrufliste({ a: 900001 }, [900002])) === JSON.stringify([900001, 900002]))

mkdirSync(join(wurzel, 'leer', 'data'), { recursive: true })
writeFileSync(join(wurzel, 'leer', 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
pruefe('leere Liste: keine Kennung', ankuendigungsKennungen(join(wurzel, 'leer')).length === 0)
process.exit(verletzt ? 1 : 0)
