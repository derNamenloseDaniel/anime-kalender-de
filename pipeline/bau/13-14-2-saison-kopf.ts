import { gzipSync } from 'node:zlib'
import type { Release, Title } from '../../shared/types.ts'
import { SAISON_KOPF_DATEI } from '../../shared/saison-kopf.ts'
import { baueSaisonKopf, pruefeSaisonKopf } from '../../shared/saison-kopf-bau.ts'
import { todayIso } from '../../shared/time.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'

const kb = (n: number): string => (n / 1024).toFixed(1)

/**
 * **`saison-kopf.json` — die Serien der laufenden Saison.** Wird aus den fertig geschriebenen Dateien geschnitten (`titles-core.json`, `releases.json`): die Serien
 * der Saison des Bautags samt ihren Releases (`shared/saison-kopf.ts`). Stimmt die Kopfdatei nicht mit dem Kern überein, bricht der Bau ab.
 */
export function schreibeSaisonKopf(): void {
  const kern = readJson<Title[]>(`${OUT}/titles-core.json`, [])
  const releases = readJson<Release[]>(`${OUT}/releases.json`, [])
  const heute = todayIso()
  const { jp } = readJson<{ jp: Record<string, string> }>(`${OUT}/saison.json`, { jp: {} })
  const kopf = baueSaisonKopf(kern, releases, heute, jp)
  brichAbBeiWiderspruch(pruefeSaisonKopf(kopf, kern, releases, heute, jp), 'Widerspruch/Widersprüche in saison-kopf.json — Bau abgebrochen.')
  writeJson(`${OUT}/${SAISON_KOPF_DATEI}.json`, kopf)
  const klein = gzipSync(JSON.stringify(kopf)).length
  log(`saison-kopf.json: ${kopf.titles.length} Serien (${kopf.saison.saison} ${kopf.saison.jahr}), ${kopf.releases.length} Releases, ${kb(klein)} KB gzip`)
}
