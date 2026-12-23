import { adressKern, istSammelKern } from '../../shared/adresse-kern.ts'
import { ohneSprache } from './fremde-adressen.ts'
import { amazonTitelAdresse } from './amazon-adresse.ts'
import type { BelegAdresse } from './handbeleg-fremde-adresse.ts'

export interface ZuordnungEintrag {
  titleId: number
  plattform?: string
  seite?: string | null
}

export interface FremdZugeordnet {
  titleId: number
  adresse: string
  /** Die Besitzer der Adresse: `Datei:Kennung` (Cartoon, Titel ohne Synchro) oder `Handbeleg:Kennung`. */
  besitzer: string[]
}

/** Die Adresse, die der Bau (`09-3-prime.ts`) für den Eintrag prüft: die Seite der Rohfolge (Migration 030), wo sie vorliegt, sonst die gemeldete. */
function adresseDesEintrags(schluessel: string, e: ZuordnungEintrag): string {
  return e.plattform === 'primevideo' && e.seite ? amazonTitelAdresse(e.seite) : schluessel.split('#')[0]!
}

const KERNE = new Map<string, string>()
/** `adressKern` je Adresse einmal gerechnet: `fetch-pruefungen.ts` fragt je Beleg zweimal alle Zuordnungen und Handbelege ab. */
function kernVon(adresse: string | undefined): string {
  if (!adresse) return ''
  let kern = KERNE.get(adresse)
  if (kern === undefined) KERNE.set(adresse, (kern = adressKern(adresse)))
  return kern
}

/** Kennungen der Handbelege je Adresskern, in Belegreihenfolge; ein leerer Kern gleicht keiner Adresse (wie `adressGleich`). */
function belegeJeKern(belege: readonly BelegAdresse[]): Map<string, BelegAdresse['anilistId'][]> {
  const je = new Map<string, BelegAdresse['anilistId'][]>()
  for (const b of belege) {
    const kern = kernVon(b.url)
    if (!kern) continue
    const liste = je.get(kern)
    if (liste) liste.push(b.anilistId)
    else je.set(kern, [b.anilistId])
  }
  return je
}

/**
 * **Zuordnungen (`data/*-zugeordnet.json`) an einer Adresse, die einem anderen Eintrag gehört** (29.10.2026): einem Cartoon
 * oder Titel ohne Synchro (`streams`, Besitzer `Datei:Kennung`) oder einem Handbeleg einer anderen Kennung. Der Zuordner
 * wählt den Titel über Namen und Folgenzahl, nicht über die Adresse; der Bau überspringt solche Einträge nur still.
 * Hat die Kennung selbst einen Handbeleg an der Adresse oder ist sie der Besitzer, gilt die Adresse als ihre.
 * Such- und Startseiten (`istSammelKern`) zeigen auf keinen Titel und zählen nicht.
 */
export function findeFremdZugeordnete(
  zugeordnet: readonly [string, ZuordnungEintrag][],
  streams: ReadonlyMap<string, string[]>,
  belege: readonly BelegAdresse[],
): FremdZugeordnet[] {
  const treffer: FremdZugeordnet[] = []
  const jeKern = belegeJeKern(belege)
  for (const [schluessel, e] of zugeordnet) {
    const adresse = adresseDesEintrags(schluessel, e)
    const kern = kernVon(adresse)
    if (istSammelKern(kern)) continue
    const anAdresse = jeKern.get(kern) ?? []
    if (anAdresse.includes(e.titleId)) continue
    const besitzer = [
      ...(streams.get(ohneSprache(adresse)) ?? []).filter((b) => !b.endsWith(`:${e.titleId}`)),
      ...anAdresse.map((id) => `Handbeleg:${id}`),
    ]
    if (besitzer.length) treffer.push({ titleId: e.titleId, adresse, besitzer: [...new Set(besitzer)] })
  }
  return treffer
}
