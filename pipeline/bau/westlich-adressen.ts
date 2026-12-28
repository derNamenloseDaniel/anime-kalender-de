/**
 * Die Adressen der westlichen Titel (Cartoons, Animationsfilme) bei ihren Anbietern: Sie kommen aus JustWatch, TMDB nennt nur den Anbieter.
 *
 * **Der Knopf öffnet den Anbieter, den er nennt** (28.12.2026): „RTL+ Max Amazon Channel“ beginnt mit „RTL+“ und führt zu Amazon.
 * 75 Filme und 26 Cartoons nannten „RTL+“ und öffneten Amazon. Der Kanal gilt darum nie als der Anbieter; gibt es nur ihn, heißt der
 * Weg Prime Video mit Kanalname, wie bei den Anime (`11-2-3-abo-wege.ts`).
 */
import { amazonKanal, amazonKanalName } from '../lib/amazon-kanal-name.ts'
import { anbieterSelbst, plattformVon } from '../lib/cartoons.ts'
import { adressePasst } from '../../shared/adresse-passt.ts'
import { stripAffiliate } from '../../shared/mappings-anbieter.ts'
import type { PlatformId, StreamLink, Title } from '../../shared/types.ts'

export type AngebotMitAdresse = { anbieter?: string; art?: string; url?: string }

/** Die Adresse des Anbieters unter den Angeboten eines Titels, Abonnement vor Kauf; `undefined`, wenn keines eine nennt. */
export function adresseBeim(platform: PlatformId, angebote: AngebotMitAdresse[]): string | undefined {
  const passt = (a: AngebotMitAdresse): boolean => Boolean(a.url) && anbieterSelbst(a.anbieter ?? '') === platform && adressePasst(a.url!, platform)
  return (angebote.find((a) => a.art === 'FLATRATE' && passt(a)) ?? angebote.find(passt))?.url
}

/** Trägt den Wegen ohne Adresse die des Anbieters nach und gibt ihre Zahl zurück. */
export function adressenAusJustwatch(titel: Title[], jw: Record<string, { angebote?: AngebotMitAdresse[] }>): number {
  let neu = 0
  for (const t of titel) {
    for (const s of t.streams) {
      if (s.url) continue
      const url = adresseBeim(s.platform, jw[String(t.id)]?.angebote ?? [])
      if (!url) continue
      s.url = url
      neu++
    }
  }
  return neu
}

/** Der Prime-Weg über den Kanal dieses Anbieters; ohne Kanal in den Quellen `undefined`. */
function kanalWeg(s: StreamLink, namen: string[], angebote: AngebotMitAdresse[]): StreamLink | undefined {
  const istKanal = (name: string): boolean => Boolean(amazonKanal(name)) && plattformVon(name) === s.platform
  const angebot = angebote.find((a) => a.url && istKanal(a.anbieter ?? '') && adressePasst(a.url, 'primevideo'))
  const name = angebot?.anbieter ?? namen.find(istKanal)
  if (!name) return undefined
  return { ...s, platform: 'primevideo', url: angebot?.url ? stripAffiliate(angebot.url) : '', kanal: amazonKanal(name)!, zugang: 'abo' }
}

/**
 * Wege ohne eigene Adresse, deren Anbieter nur als Amazon-Kanal vorliegt, werden Prime-Wege mit Kanalname. Nennt TMDB auch den Anbieter
 * selbst, bleibt sein Weg (ohne Adresse) stehen und der Kanal kommt dazu. Führt der Prime-Weg des Titels schon auf dieselbe Seite,
 * bekommt er den Kanal in `kanaele` statt einer zweiten Pille. Bezugswege mit Amazon-Adresse, deren Name den Kanal nicht als solchen
 * erkennen lässt („Die Biene Maja & Friends“), heißen danach wie bei den Anime „Amazon Prime (…)“.
 * Läuft nach den Bezugswegen (sie lassen den Kanal eines vorhandenen Anbieters aus) und vor den Handbelegen. Gibt die Zahl der Titel zurück.
 */
export function kanalStattAnbieter(titel: Title[], namenVon: (t: Title) => string[], angeboteVon: (t: Title) => AngebotMitAdresse[]): number {
  let betroffen = 0
  for (const t of titel) {
    for (const w of t.watchLinks ?? []) if (w.kind === 'stream' && !/amazon/i.test(w.name) && adressePasst(w.url, 'primevideo')) w.name = amazonKanalName(w.name)
    const namen = namenVon(t)
    let hier = false
    for (const s of [...t.streams]) {
      const kanal = s.url || s.kanal ? undefined : kanalWeg(s, namen, angeboteVon(t))
      if (!kanal) continue
      const selbstGenannt = namen.some((n) => anbieterSelbst(n) === s.platform)
      if (selbstGenannt && !kanal.url) continue
      const prime = kanal.url ? t.streams.find((x) => x.platform === 'primevideo' && x.url === kanal.url) : undefined
      if (prime) prime.kanaele = [...new Set([...(prime.kanaele ?? []), kanal.kanal!])]
      t.streams.splice(t.streams.indexOf(s), 1, ...(selbstGenannt ? [s] : []), ...(prime ? [] : [kanal]))
      hier = true
    }
    if (hier) betroffen++
  }
  return betroffen
}
