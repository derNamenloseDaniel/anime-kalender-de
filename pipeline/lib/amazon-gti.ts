/**
 * **Welche Amazon-Adresse JustWatch für einen Prime-Verweis nennt** (17.09.2026).
 *
 * Der Proof of Concept in `docs/poc-justwatch-amazon.md` hat belegt: Die gti in
 * JustWatchs Adresse (`watch.amazon.de/detail?gti=…`) ist genau die `catalogId`
 * der Amazon-Seite (8 von 8), und bei einer toten Seite leitet sie auf die neu
 * angelegte weiter (Afro Samurai). Daniel hat entschieden, alle Amazon-Verweise
 * mit JustWatch-Angebot auf diese Adresse zu stellen.
 *
 * Diese Funktion wählt nur aus, sie ändert nichts. Die Regeln:
 *
 * 1. Kennt JustWatch **genau eine** gti, gilt sie. Nur dieser Fall ist belegt.
 * 2. Kennt JustWatch mehrere (Kanal, Kauf, Prime — gemessen 64 von 268), gibt es
 *    **keine Wahl**. Der Trockenlauf wählte dort die Ausgabe mit deutschem Ton und
 *    stellte damit z. B. Mushi-Shi von einer Kaufseite auf den Aniverse-Kanal um —
 *    eine andere Ausgabe mit anderem Zugang. Erst nach eigener Gegenprobe.
 * 3. Trägt der Verweis `dub: true`, muss die Ausgabe Deutsch führen oder ihren Ton
 *    gar nicht nennen. Sonst zeigte ein „DE ✓" auf eine Ausgabe, die JustWatch nur
 *    mit anderem Ton kennt.
 */

import { adressKern } from '../../shared/adresse-kern.ts'
import type { JwDateiAngebot, JwDateiTeil } from './jw-eintrag.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'

export type JwAngebot = JwDateiTeil<JwDateiAngebot, 'anbieter', 'art' | 'audio' | 'url'>

export interface GtiWahl {
  gti: string
  url: string
  /** Alle JustWatch-Angebote dieser Ausgabe, z. B. „Aniverse Amazon Channel/FLATRATE". */
  angebote: string[]
  audio: string[]
}

const GTI = /[?&]gti=(amzn1\.dv\.gti\.[0-9a-f-]{36})/

export function gtiAus(url: string | undefined): string | undefined {
  return GTI.exec(url ?? '')?.[1]
}

/** Die gti, die die Erweiterung auf der Seite gelesen und in die Notiz geschrieben hat. */
export const gtiAusNotiz = (notiz: string | null | undefined): string | undefined => /\bgti=(amzn1\.dv\.gti\.[0-9a-f-]{36})/.exec(notiz ?? '')?.[1]

/** `amazon.de/dp/amzn1.dv.gti.…`: So kommt eine Meldung an, deren Seitenkennung selbst die gti ist. */
const GTI_IM_PFAD = /\/(amzn1\.dv\.gti\.[0-9a-f-]{36})(?=[/?#]|$)/

/** Die gti einer Prime-Adresse: aus der Adresse selbst, sonst über die belegte Seitenkennung (`data/amazon-gti-belegt.json`). */
export function gtiDerAdresse(url: string, belegt: GtiBelegt): string | undefined {
  return gtiAus(url) ?? GTI_IM_PFAD.exec(url)?.[1] ?? belegt[adressKern(url)]
}

export function amazonGtiWahl(angebote: JwAngebot[], dub: boolean | undefined): GtiWahl | undefined {
  const jeGti = new Map<string, GtiWahl>()
  for (const a of angebote) {
    const gti = gtiAus(a.url)
    if (!gti) continue
    const w = jeGti.get(gti) ?? { gti, url: `https://watch.amazon.de/detail?gti=${gti}`, angebote: [], audio: [] }
    w.angebote.push(`${a.anbieter}/${a.art ?? ''}`)
    for (const s of a.audio ?? []) if (!w.audio.includes(s)) w.audio.push(s)
    jeGti.set(gti, w)
  }
  if (jeGti.size !== 1) return undefined
  const wahl = [...jeGti.values()][0]!
  if (dub === true && wahl.audio.length && !wahl.audio.includes('de')) return undefined
  return wahl
}
