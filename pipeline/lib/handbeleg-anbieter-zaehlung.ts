/**
 * Handbelege zählen in **unseren** Folgennummern. Netflix zählt je Staffel neu und führt manchmal nur spätere Staffeln
 * (`data/anbieter-staffeln.json` ohne Staffel 1): Beyblade X trug "Folgen 2–48" aus Netflix-Staffel 2, unsere Folge 52 ff.
 * Ein Bereich an einer solchen Adresse braucht den Vermerk der Umrechnung in der `note`, sonst ist er ungeprüft.
 */
import type { DubCheck } from './dub-confirmed.ts'
import type { Title } from '../../shared/types.ts'
import { nurHalbierteZaehlweisePasst } from './maengel-staffel.ts'

export const UMRECHNUNGS_VERMERK = 'Umrechnung:'

export type StaffelListen = Record<string, { staffeln?: { seq: number; folgen: number }[] } | undefined>

type Beleg = Pick<DubCheck, 'anilistId' | 'title' | 'platform' | 'url' | 'dubRanges' | 'note'>

export function netflixKennung(url: string | undefined): string | undefined {
  return /netflix\.com\/(?:[a-z-]+\/)?title\/(\d+)/i.exec(url ?? '')?.[1]
}

/** Die Netflix-Kennungen aller Verweise eines Titels. */
export function netflixKennungen(streams: { platform?: string; url?: string }[] | undefined): string[] {
  const kennungen = (streams ?? []).filter((s) => s.platform === 'netflix').map((s) => netflixKennung(s.url))
  return kennungen.filter((k): k is string => !!k)
}

/**
 * Je Handbeleg mit Bereichen an einer Netflix-Adresse, deren Staffelliste nur zur halbierten Zählweise der Titel passt (Kurzserien, Titipo: Netflix 13 + 13, bei uns 26 + 26),
 * der keinen Umrechnungsvermerk trägt, eine Zeile: Der Bereich stünde in Netflix-Nummern („1–13“) neben unserer Folgenzahl („26“), die Anzeige mischte zwei Zählweisen.
 */
export function findeHalbierteZaehlung(belege: Beleg[], listen: StaffelListen, adressenVon: (anilistId: number) => string[], titelAnAdresse: (kennung: string) => Title[]): string[] {
  const treffer: string[] = []
  for (const b of belege) {
    if (b.platform !== 'netflix' || !b.dubRanges?.length || b.note?.includes(UMRECHNUNGS_VERMERK)) continue
    const eigene = netflixKennung(b.url)
    for (const kennung of eigene ? [eigene] : adressenVon(b.anilistId)) {
      const folgen = (listen[kennung]?.staffeln ?? []).map((s) => s.folgen)
      if (!nurHalbierteZaehlweisePasst(titelAnAdresse(kennung), folgen)) continue
      treffer.push(`${b.title ?? b.anilistId} (${b.anilistId}): Bereich ${b.dubRanges.map((r) => `${r.from}–${r.to}`).join(', ')} an Netflix ${kennung} in Netflix-Zählung (Liste ${folgen.join(' + ')}), unsere Folgenzahl ist doppelt so hoch`)
    }
  }
  return treffer
}

/** Je Handbeleg mit Bereichen an einer Netflix-Adresse, deren Staffelliste nicht bei Staffel 1 beginnt und die keinen Umrechnungsvermerk trägt, eine Zeile. */
export function findeAnbieterZaehlung(belege: Beleg[], listen: StaffelListen, adressenVon: (anilistId: number) => string[]): string[] {
  const treffer: string[] = []
  for (const b of belege) {
    if (b.platform !== 'netflix' || !b.dubRanges?.length) continue
    if (b.note?.includes(UMRECHNUNGS_VERMERK)) continue
    const eigene = netflixKennung(b.url)
    const kennungen = eigene ? [eigene] : adressenVon(b.anilistId)
    for (const kennung of kennungen) {
      const staffeln = listen[kennung]?.staffeln
      if (!staffeln?.length || staffeln.some((s) => s.seq === 1)) continue
      const erste = Math.min(...staffeln.map((s) => s.seq))
      const bereiche = b.dubRanges.map((r) => `${r.from}–${r.to}`).join(', ')
      treffer.push(`${b.title ?? b.anilistId} (${b.anilistId}): Bereich ${bereiche} an Netflix ${kennung}, dessen Liste bei Staffel ${erste} beginnt`)
    }
  }
  return treffer
}
