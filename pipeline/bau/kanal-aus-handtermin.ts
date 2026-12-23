import type { Release, StreamLink, Title } from '../../shared/types.ts'
import { seitenKern } from '../../shared/adresse-kern.ts'

/** Von Hand gepflegt; automatisch ergänzte Termine tragen `automatisch` oder einen Slug mit `auto-`. */
const vonHand = (r: Release): boolean => !r.automatisch && !r.slug.startsWith('auto-')
/** Nennt der Termin eine Seite, muss es die des Wegs sein (Shaman King: der Kanal-Termin zeigt auf eine andere Prime-Seite). */
const zurSeite = (r: Release, s: StreamLink): boolean => !r.platformUrl || seitenKern(r.platformUrl) === seitenKern(s.url)
const istAbo = (s: StreamLink): boolean => s.platform === 'primevideo' && (s.zugang ?? 'abo') === 'abo'

/**
 * **Der Prime-Weg trägt den Kanal, den die von Hand gepflegten Termine nennen** (Daniel, 22.12.2026, Berserk: „nur mit Aniverse-Kanal anschaubar,
 * nicht mit Prime-Abo“). Nur wo es eindeutig ist: genau ein Prime-Abo-Weg, jeder Prime-Termin des Titels von Hand und mit demselben Kanal.
 * Automatisch übernommene Termine zählen nicht, ihre Zuordnung zur Seite ist kein Beleg. Gibt die gesetzten Titel zurück.
 */
export function kanalAusHandtermin(titel: Title[], releases: Release[]): string[] {
  const jeTitel = new Map<number, Release[]>()
  for (const r of releases) if (r.platform === 'primevideo' && r.releaseType !== 'disc') jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
  const gesetzt: string[] = []
  for (const t of titel) {
    const termine = jeTitel.get(t.id)
    const wege = (t.streams ?? []).filter(istAbo)
    if (!termine || wege.length !== 1 || wege[0]!.kanal || wege[0]!.kanaele?.length) continue
    const kanal = termine[0]!.kanal
    if (!kanal || !termine.every((r) => vonHand(r) && r.kanal === kanal && zurSeite(r, wege[0]!))) continue
    wege[0]!.kanal = kanal
    gesetzt.push(`${t.id} ${kanal}`)
  }
  return gesetzt
}
