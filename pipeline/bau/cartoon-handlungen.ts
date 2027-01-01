import { cartoonHandlung } from '../../shared/cartoon-handlung.ts'
import type { Title } from '../../shared/types.ts'
import { log, readJson, writeJson } from '../lib/util.ts'
import type { SynopsisEintrag } from './13-1-anreichern.ts'
import { FILME_AUSGABE } from './animationsfilme.ts'
import { ergaenzeFilmWege } from './film-wege.ts'
import { OUT } from './grundlagen.ts'
import { ergaenzeCartoonSaetze } from './handlung-satz-einbinden.ts'
import { schreibeSynopsenGruppen } from './synopsen-gruppen.ts'

/**
 * **Die Handlung der Cartoons und Animationsfilme steht in Gruppendateien** (`synopses/c<n>.json`, 26.12.2026), nicht in `cartoons.json` und
 * `animationsfilme.json`: Die lädt jeder Besuch der
 * Datenbank, gelesen wird die Handlung erst im Panel und beim Bau der Titelseiten.
 *
 * Läuft nach `ordneCartoonsZuAnime` (letzte Auswahl der Cartoons) und vor `gleicheKernAn`: Das zieht die Cartoons im Kern nach, und Woche und
 * Kopfdateien werden erst danach geschnitten. Steht an keinem Cartoon ein Text, ist `cartoons.json` der vorige Stand (`schreibeCartoons` ohne
 * Quelldatei): Dann bleiben auch die Gruppendateien.
 */
export function lagereCartoonHandlungenAus(): void {
  const dateien = ['cartoons.json', FILME_AUSGABE].map((datei) => ({ datei, titel: readJson<Title[]>(`${OUT}/${datei}`, []) }))
  const westliche = dateien.flatMap((d) => d.titel)
  const handlungen: Record<number, SynopsisEintrag> = {}
  for (const t of westliche) {
    const handlung = cartoonHandlung(t)
    if (handlung) handlungen[t.id] = handlung
  }
  const mitText = Object.keys(handlungen).length
  if (!mitText) return
  ergaenzeCartoonSaetze(handlungen, new Set(westliche.map((t) => t.id)))
  ergaenzeFilmWege(handlungen, westliche)
  schreibeSynopsenGruppen(handlungen, 'cartoons')
  for (const { datei, titel } of dateien) if (titel.length) writeJson(`${OUT}/${datei}`, titel.map(({ synopsis: _text, ...rest }) => rest))
  log(`Handlung von ${mitText} Cartoons und Filmen in die Synopsen-Gruppen gelegt`)
}
