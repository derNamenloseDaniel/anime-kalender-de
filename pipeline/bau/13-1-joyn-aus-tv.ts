import { JOYN_SENDER } from '../lib/joyn-sender-luecke.ts'
import type { Release } from '../../shared/types.ts'

/*
  **Joyn zeigt die Folgen nach der Ausstrahlung des TV-Senders — bestätigt, kein „≈“** (Daniel, 26.11.2026, Yaiba:
  Joyn hatte Folge 1–14, das Panel sagte „≈ Fg. 1–10“, „Takt unklar“, „Finale ≈“).

  Hat ein Joyn-Wochentermin einen TV-Partner (gleicher Titel, Sender der ProSieben-Gruppe) mit belegtem Sendeplan
  (`sendeplanBelegt`), übernimmt er dessen Sendetage, Pausen und die Belegung; die Uhrzeit bleibt die des Joyn-Termins
  (Abruf ab Sendeende). Läuft in Phase 10 vor dem Auffalten der Ereignisse und vor `pruefeErgebnis` (dessen Wächter
  `joynHinterTv` sonst vor der Ableitung rot sähe, PR-Datenbau 26.11.2026).

  Ohne belegten Plan gelten nur die **Pausen** eines TV-Partners mit demselben Start (Oshi no Ko, 28.12.2026: Joyn
  stand am 02.01. mit Folge 2 im Kalender, der Sender pausiert und zeigt sie erst am 09.01.). Die Folgen bleiben „≈“.
*/
export function leiteJoynAusTv(releases: Release[]): string[] {
  const abgeleitet: string[] = []
  for (const joyn of releases) {
    if (joyn.platform !== 'joyn' || joyn.releaseType !== 'weekly') continue
    const partner = releases.filter(
      (r) => r.platform === 'tv' && r.titleId === joyn.titleId && r.releaseType === 'weekly' && JOYN_SENDER.includes((r.sender ?? '').toLowerCase()),
    )
    const tv = partner.find((r) => r.schedule.sendeplanBelegt && r.schedule.wochentage?.length)
    if (!tv) {
      const pause = partner.find((r) => r.schedule.skipDates?.length && r.schedule.firstEpisodeDate === joyn.schedule.firstEpisodeDate)
      if (!pause) continue
      const beide = [...new Set([...(joyn.schedule.skipDates ?? []), ...pause.schedule.skipDates!])].sort()
      if (beide.length === (joyn.schedule.skipDates?.length ?? 0)) continue
      joyn.schedule.skipDates = beide
      abgeleitet.push(joyn.slug)
      continue
    }
    joyn.schedule.sendeplanBelegt = true
    joyn.schedule.wochentage = tv.schedule.wochentage
    joyn.schedule.skipDates = tv.schedule.skipDates
    abgeleitet.push(joyn.slug)
  }
  return abgeleitet
}
