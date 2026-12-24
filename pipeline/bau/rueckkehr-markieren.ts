/**
 * **„Wieder bei …“ aus der belegten Geschichte** (Issue 8049 B): Die Marke stand nur in den Sammler-Vorschlägen, und der nächste
 * Datenlauf überschrieb sie. Steht in `data/titel-geschichte.yaml` für Titel, Anbieter und Kanal eine Rückkehr genau am Starttag,
 * trägt der Termin sie bei jedem Bau neu. Muss vor `expandEvents` laufen.
 */
import { type Release } from '../../shared/types.ts'
import type { Geschichten } from '../../shared/news-typen.ts'
import { log } from '../lib/util.ts'

/** Belegt die Geschichte für diesen Termin die Rückkehr? Tag, Anbieter und Kanal müssen passen, keine Messung widerlegt sie. */
export function rueckkehrBelegt(r: Release, geschichten: Geschichten): boolean {
  const passend = (geschichten[r.titleId] ?? []).filter((g) => g.platform === r.platform && (g.kanal ?? '') === (r.kanal ?? ''))
  const tag = r.schedule.firstEpisodeDate
  return passend.some((g) => g.art === 'rueckkehr' && g.am === tag) && !passend.some((g) => g.widerlegt === tag)
}

/** Setzt `rueckkehr`, wo die Geschichte sie belegt und sie noch fehlt; liefert deren Zahl. */
export function markiereRueckkehr(releases: Release[], geschichten: Geschichten): number {
  const neu = releases.filter((r) => !r.rueckkehr && rueckkehrBelegt(r, geschichten))
  for (const r of neu) r.rueckkehr = true
  if (neu.length) log(`${neu.length} Termine laut Titel-Geschichte eine Rückkehr ins Angebot: ${neu.map((r) => r.slug).join(', ')}`)
  return neu.length
}
