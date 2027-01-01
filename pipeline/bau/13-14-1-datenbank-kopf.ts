import { gzipSync } from 'node:zlib'
import type { Release, Title } from '../../shared/types.ts'
import { DB_KACHEL_DATEI } from '../../shared/datenbank-kacheln.ts'
import { DB_KOPF_DATEI, DB_SEITE, baueDatenbankKopf, pruefeDatenbankKopf } from '../../shared/datenbank-kopf.ts'
import { fuelleAuf, type DuenneListe } from '../../shared/titel-rest.ts'
import { addDays, todayIso } from '../../shared/time.ts'
import { vorgabeListe } from '../../web/src/lib/datenbank-vorgabe.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'
import { liesWestliche } from './westliche.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'

const kb = (n: number): string => (n / 1024).toFixed(1)

/**
 * **`datenbank-kopf.json` — die erste Seite der Datenbank.** Wird aus den fertig geschriebenen Dateien geschnitten (nach der Kachel-Datei, `cartoons.json`,
 * `titles-core.json` und `releases.json`): die ersten Karten der Liste in der Vorgabe, so wie die Seite sie ordnet (`web/src/lib/datenbank-vorgabe.ts`),
 * dazu ihre Releases und die Zahlen der ganzen Liste, für heute und für den Folgetag (`morgen`: nach Mitternacht, bis der nächste Bau läuft). Stimmt die Kopfdatei nicht mit der Liste überein, bricht der Bau ab.
 */
export function schreibeDatenbankKopf(): void {
  const cartoons = liesWestliche()
  const kern = readJson<Title[]>(`${OUT}/titles-core.json`, [])
  const kacheln = fuelleAuf(readJson<DuenneListe>(`${OUT}/${DB_KACHEL_DATEI}.json`, { kern: '', titel: [] }), kern)
  if (!kacheln?.length) throw new Error('datenbank-kacheln.json passt nicht zu titles-core.json oder ist leer — Bau abgebrochen.')
  const releases = readJson<Release[]>(`${OUT}/releases.json`, [])
  const heute = todayIso()
  const { liste, gesamt } = vorgabeListe(kacheln, cartoons, kern, releases, heute)
  const morgen = vorgabeListe(kacheln, cartoons, kern, releases, addDays(heute, 1))
  const kopf = baueDatenbankKopf(liste, releases, gesamt, heute, DB_SEITE, morgen)
  brichAbBeiWiderspruch(pruefeDatenbankKopf(kopf, liste, releases, gesamt, heute, morgen), 'Widerspruch/Widersprüche in datenbank-kopf.json — Bau abgebrochen.')
  writeJson(`${OUT}/${DB_KOPF_DATEI}.json`, kopf)
  const klein = gzipSync(JSON.stringify(kopf)).length
  log(`datenbank-kopf.json: ${kopf.titles.length} von ${gesamt.ergebnisse} Titeln, ${kopf.releases.length} Releases, ${kb(klein)} KB gzip`)
}
