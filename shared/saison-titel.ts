/**
 * Was die Saison-Ansicht, ihre Kopfdatei und der Bau über einen Titel fragen. Eigene Datei, weil `saison.ts` im Startbündel steht:
 * Mit diesen Regeln und der Ankündigung wüchse es, die Ansicht lädt sie erst beim Öffnen.
 */
import { synchroAngekuendigtBei } from './ankuendigung.ts'
import { deutscherTermin, istLautAnbieter, saisonVon, type Saison, type SaisonTag } from './saison.ts'
import type { PlatformId, Release, Title } from './types.ts'

/**
 * **Die Saison eines Titels**, eine Regel für „Aktuelle“, „Letzte“, „Ausblick“ und die Kopfdatei: laut AniList, sonst aus dem Japan-Start. Nennt AniList beides nicht,
 * gilt bei einem erschienenen Titel der deutsche Start, wenn er im selben Jahr liegt: sieben Serien standen sonst als „2026, Saison offen“ im Ausblick (28.12.2026).
 * Westliche Serien ohne Saison bleiben, wie sie sind: ob und wie sie hierher gehören, ist nicht entschieden.
 */
export function saisonDesTitels(t: Title, releases: Release[] | undefined, jpStart: string | undefined, heute: string): SaisonTag | undefined {
  if (t.jpYear && t.jpSeason) return { jahr: t.jpYear, saison: t.jpSeason as Saison }
  if (t.westlich) return undefined
  if (jpStart) return saisonVon(jpStart)
  const de = deutscherTermin(t, releases)
  return de && !de.geschaetzt && de.datum <= heute && Number(de.datum.slice(0, 4)) === t.jpYear ? saisonVon(de.datum) : undefined
}

/**
 * Wo die Synchro läuft — oder, wo sie nur angekündigt ist, der Anbieter der Ankündigung (nicht der des Untertitel-Starts allein).
 * Ein sicherer Termin im Kalender nennt seinen Anbieter auch dort, wo der Titel noch keinen Weg trägt (Tokyo Revengers, Tank Chair; Daniel, 11.10.2026).
 */
export function anbieterVon(t: Pick<Title, 'streams' | 'ankuendigung' | 'synchroAnkuendigung' | 'westlich'>, releases?: Release[]): PlatformId[] {
  const angekuendigt = synchroAngekuendigtBei(t) ?? []
  const ausTermin = (releases ?? []).filter((r) => !r.schedule?.estimated).map((r) => r.platform)
  return [...new Set([...(t.streams ?? []).filter((s) => s.dub === true).map((s) => s.platform).concat(angekuendigt), ...ausTermin])]
}

/** Ein Anbieter-Chip; `laut` = Deutsch nur aus abgeleitetem Weg: mindestens ein Tonspur-Weg dieses Anbieters, alle `dubAbgeleitet` (dieselbe Frage wie die Pille am Weg; Termine und Ankündigungen belegen die Tonspur nicht). */
export type AnbieterChip = { platform: PlatformId; laut: boolean }

export function anbieterChips(t: Parameters<typeof anbieterVon>[0], releases?: Release[]): AnbieterChip[] {
  const dub = (t.streams ?? []).filter((s) => s.dub === true)
  return anbieterVon(t, releases).map((platform) => {
    const wege = dub.filter((s) => s.platform === platform)
    return { platform, laut: wege.length > 0 && wege.every((s) => istLautAnbieter(s, t.streams ?? [])) }
  })
}
