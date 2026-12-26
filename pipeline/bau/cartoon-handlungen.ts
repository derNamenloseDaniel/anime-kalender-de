import { cartoonHandlung } from '../../shared/cartoon-handlung.ts'
import type { Title } from '../../shared/types.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import type { SynopsisEintrag } from './13-1-anreichern.ts'
import { OUT } from './grundlagen.ts'
import { ergaenzeCartoonSaetze } from './handlung-satz-einbinden.ts'
import { schreibeSynopsenGruppen } from './synopsen-gruppen.ts'

/**
 * **Die Handlung der Cartoons steht in Gruppendateien** (`synopses/c<n>.json`, 26.12.2026), nicht in `cartoons.json`: Die lädt jeder Besuch der
 * Datenbank, gelesen wird die Handlung erst im Panel und beim Bau der Titelseiten.
 *
 * Läuft nach `ordneCartoonsZuAnime` (letzte Auswahl der Cartoons) und vor `gleicheKernAn`: Das zieht die Cartoons im Kern nach, und Woche und
 * Kopfdateien werden erst danach geschnitten. Steht an keinem Cartoon ein Text, ist `cartoons.json` der vorige Stand (`schreibeCartoons` ohne
 * Quelldatei): Dann bleiben auch die Gruppendateien.
 */
export function lagereCartoonHandlungenAus(): void {
  const cartoons = readJson<Title[]>(`${OUT}/cartoons.json`, [])
  const handlungen: Record<number, SynopsisEintrag> = {}
  for (const t of cartoons) {
    const handlung = cartoonHandlung(t)
    if (handlung) handlungen[t.id] = handlung
  }
  const mitText = Object.keys(handlungen).length
  if (!mitText) return
  ergaenzeCartoonSaetze(handlungen, new Set(cartoons.map((t) => t.id)))
  schreibeSynopsenGruppen(handlungen, 'cartoons')
  writeJson(`${OUT}/cartoons.json`, cartoons.map(({ synopsis: _text, ...rest }) => rest))
  log(`Handlung von ${mitText} Cartoons aus cartoons.json in die Synopsen-Gruppen gelegt`)
}
