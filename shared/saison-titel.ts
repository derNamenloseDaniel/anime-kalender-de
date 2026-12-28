/** Was die Saison-Ansicht und der Bau über einen Titel fragen. Eigene Datei, weil `saison.ts` im Startbündel steht. */
import { istLautAnbieter } from './saison.ts'
import type { PlatformId, Release, Title } from './types.ts'

/**
 * Wo die Synchro läuft — oder, wo sie nur angekündigt ist, der Anbieter der Ankündigung (nicht der des Untertitel-Starts allein).
 * Ein sicherer Termin im Kalender nennt seinen Anbieter auch dort, wo der Titel noch keinen Weg trägt (Tokyo Revengers, Tank Chair; Daniel, 11.10.2026).
 */
export function anbieterVon(t: Pick<Title, 'streams' | 'ankuendigung'>, releases?: Release[]): PlatformId[] {
  const angekuendigt = t.ankuendigung?.synchro === 'angekuendigt' ? [t.ankuendigung.platform] : []
  const ausTermin = (releases ?? []).filter((r) => !r.schedule?.estimated).map((r) => r.platform)
  return [...new Set([...(t.streams ?? []).filter((s) => s.dub === true).map((s) => s.platform), ...angekuendigt, ...ausTermin])]
}

/** Ein Anbieter-Chip; `laut` = Deutsch nur aus abgeleitetem Weg: mindestens ein Tonspur-Weg dieses Anbieters, alle `dubAbgeleitet` (dieselbe Frage wie die Pille am Weg; Termine und Ankündigungen belegen die Tonspur nicht). */
export type AnbieterChip = { platform: PlatformId; laut: boolean }

export function anbieterChips(t: Pick<Title, 'streams' | 'ankuendigung'>, releases?: Release[]): AnbieterChip[] {
  const dub = (t.streams ?? []).filter((s) => s.dub === true)
  return anbieterVon(t, releases).map((platform) => {
    const wege = dub.filter((s) => s.platform === platform)
    return { platform, laut: wege.length > 0 && wege.every((s) => istLautAnbieter(s, t.streams ?? [])) }
  })
}
