/**
 * **Der Starttag einer erwarteten Synchro ist ein Kalendertermin — gekennzeichnet als erwartet** (Daniel, 06.12.2026, JoJo Steel Ball Run 4th–6th Stage).
 *
 * Trägt der Titel `ankuendigung.erwartet` (`pipeline/lib/ankuendigung-erwartet.ts`: die Vorstaffel lief beim selben Anbieter auf Deutsch) und die
 * Quelle nennt einen Tag, entsteht ein Termin mit `sprache: 'erwartet'`: Kalenderkachel, Panel, ICS und Mail sagen „Synchro erwartet“, nie „🇩🇪“
 * oder „angekündigt“. Quelle des Termins ist die Ankündigung (`sources`). Ein Termin des Anbieters am selben Titel (Hand-Eintrag, Ableitung) hat Vorrang;
 * nach der Frist von 60 Tagen nach dem Start (`ankuendigungFrisch`, wie die Meldung) entsteht keiner mehr.
 */
import { ankuendigungFrisch } from '../../shared/ankuendigung.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { log, readJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'
import { fuegeTermineEin } from './13-7-angebot-termine.ts'

/** Die Termine „erwartet“ für die Titel mit `ankuendigung.erwartet` und vollem Starttag, ohne vorhandenen Termin des Anbieters. */
export function erwartetReleases(titel: readonly Title[], vorhanden: readonly Release[], heute: string): Release[] {
  const raus: Release[] = []
  for (const t of titel) {
    const a = t.ankuendigung
    if (!a?.erwartet || a.omuAb.length !== 10 || !ankuendigungFrisch(a.omuAb, heute)) continue
    if (vorhanden.some((r) => r.titleId === t.id && r.platform === a.platform) || raus.some((r) => r.titleId === t.id && r.platform === a.platform)) continue
    raus.push({
      slug: `erwartet-${t.id}-${a.platform}`,
      titleId: t.id,
      name: t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id),
      platform: a.platform,
      releaseType: 'weekly',
      schedule: { firstEpisodeDate: a.omuAb, ...(t.episodes ? { episodeCount: t.episodes } : {}) },
      year: Number(a.omuAb.slice(0, 4)),
      sources: a.quellen,
      sprache: 'erwartet',
      herkunft: `Start laut Ankündigung (${a.stand}); deutsche Synchro erwartet, weil die Vorstaffel (${a.erwartet.vorstaffel}) beim selben Anbieter auf Deutsch lief`,
    })
  }
  return raus
}

/**
 * Die Titel des Hauptbestands, so wie der Bau `titles.json` eben geschrieben hat. **Nur sie:** Ein Termin gehört zu einem Titel im Bestand
 * (`verweiseAufgeloest`, `pipeline/lib/invarianten.ts`); ein Katalogtitel (`ohne-synchro.json`, z. B. 220622) trägt Zeile und Meldung, aber keinen Termin.
 */
const titelAusDateien = (): Title[] => readJson<Title[]>(`${OUT}/titles.json`, [])

/** Hängt die Termine „erwartet“ an `releases` und rechnet ihre Termine in `events` ein; ohne `titel` aus `titles.json`. */
export function ergaenzeErwartetTermine({ events, releases, heute, titel = titelAusDateien() }: { events: ReleaseEvent[]; releases: Release[]; heute: string; titel?: readonly Title[] }): number {
  const neue = erwartetReleases(titel, releases, heute)
  if (!neue.length) return 0
  releases.push(...neue)
  fuegeTermineEin(events, neue)
  log(`${neue.length} Termin(e) „Synchro erwartet“ aus Ankündigungen: ${neue.map((r) => r.titleId).join(', ')}`)
  return neue.length
}
