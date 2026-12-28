/**
 * Am Bauende: Hat jeder von Hand eingetragene Anbieter-Weg seinen Titel erreicht? Gelesen werden die fertig geschriebenen Dateien
 * (wie `13-13`): Erst dort stehen die Wege endgültig, und die Cartoons liegen nicht in der Titel-Zuordnung des Baus.
 */
import type { Title } from '../../shared/types.ts'
import { ladeHandbelege, neinHandbelege } from '../lib/dub-confirmed.ts'
import { handwegeOhneWirkung, ladeHandwege, type HandwegOhneWirkung } from '../lib/handwege.ts'
import { log, readJson, warn } from '../lib/util.ts'

const OUT = 'public/data'

const beschreibe = ({ weg }: HandwegOhneWirkung): string => `${weg.id} ${weg.name} ${weg.url} (${weg.datei})`

/** Zählt die Handwege ohne Wirkung je Grund; ohne bekannten Grund ist es eine Warnung, die auch in der Zusammenfassung des Laufs steht. */
export function meldeHandwege(istTot: (url: string) => boolean): void {
  const wege = ladeHandwege()
  if (!wege.length) return
  const titel = new Map([...readJson<Title[]>(`${OUT}/titles.json`, []), ...readJson<Title[]>(`${OUT}/cartoons.json`, [])].map((t) => [t.id, t]))
  /* Die große Datei nur, wenn ein Titel fehlt. */
  const fehlt = wege.some((w) => !titel.has(w.id))
  const hinterToggle = new Set(fehlt ? readJson<{ id: number }[]>(`${OUT}/ohne-synchro.json`, []).map((t) => t.id) : [])
  const ohne = handwegeOhneWirkung(wege, { titel, hinterToggle, nein: neinHandbelege(ladeHandbelege()), istTot })
  const gruende = [...new Set(ohne.flatMap((o) => o.grund ?? []))]
  const jeGrund = gruende.map((grund) => {
    const liste = ohne.filter((o) => o.grund === grund)
    return `${grund} ${liste.length} (${[...new Set(liste.map((o) => o.weg.id))].join(', ')})`
  })
  log(`Handwege: ${wege.length - ohne.length} von ${wege.length} Einträgen stehen am Titel${jeGrund.length ? `; ohne Wirkung mit Grund: ${jeGrund.join('; ')}` : ''}`)
  const still = ohne.filter((o) => !o.grund)
  if (still.length) warn(`WARNUNG: Handwege ohne Wirkung: ${still.length} ohne bekannten Grund — ${still.map(beschreibe).join('; ')}`)
}
