import { providerName } from '../../shared/mappings-anbieter.ts'

type Angebot = { anbieter: string; url?: string }
export type Staffel = { nr?: number; folgen?: number; angebote?: Angebot[] }
export type MitStaffeln = { staffeln?: Staffel[] }

/**
 * Die JustWatch-Staffeln, die dieser Titel sein kann. Genau eine, wenn die Staffelnummer des Titels in seiner Reihe (`staffelDesTitels`) bei JustWatch
 * dieselbe Folgenzahl trägt wie der Titel (Goblin Slayer, Chaika, Last Exile); sonst alle: Eine Folgenzahl ohne Gegenstück, ein Cour oder eine Reihe ohne
 * Nummer bestimmen keine Staffel, und eine Lücke der Staffelliste (leere Sonderstaffeln mit 1 bis 6 Folgen) widerlegt keinen Weg (11.11.2026).
 */
export function moeglicheStaffeln(e: MitStaffeln, episodes: number | null | undefined, nummer: number | undefined): Staffel[] {
  const alle = e.staffeln ?? []
  const eigene = nummer && episodes ? alle.find((s) => s.nr === nummer && s.folgen === episodes) : undefined
  return eigene ? [eigene] : alle
}

/** So viele Folgen darf JustWatchs Zählung von der des Titels abweichen, ohne dass die Staffel eine andere ist (Sonderfolge, Recap: Chaika 11 gegen 10). */
export const FOLGEN_ABWEICHUNG = 2

/**
 * Die Staffel, die bei JustWatch **dieselbe Nummer** trägt wie der Titel und nur eine Sonderfolge mehr oder weniger zählt (Chaika Staffel 2: 11 gegen 10,
 * Clannad After Story 25 gegen 24). Sie bestimmt die Staffel des Titels, wo `moeglicheStaffeln` mangels gleicher Folgenzahl alle nennt: Sonst reichte
 * das Angebot einer anderen Staffel (Crunchyroll Staffel 1 mit japanischem Ton) für Staffel 2. Gilt nur mit Angeboten und ungleicher Zahl
 * (gleiche Zahl ist der Treffer von `moeglicheStaffeln`); Staffeln ohne Angebote, ohne Folgenzahl oder weiter weg (Cardcaptor Sakura 70, JW-Zählung
 * Slime 24 für 12) widerlegen nichts und bleiben bei „alle“.
 */
export function staffelNachNummer(e: MitStaffeln, episodes: number | null | undefined, nummer: number | undefined): Staffel | undefined {
  if (!nummer || !episodes) return undefined
  return (e.staffeln ?? []).find((s) => s.nr === nummer && !!s.folgen && s.folgen !== episodes && Math.abs(s.folgen - episodes) <= FOLGEN_ABWEICHUNG && !!s.angebote?.length)
}

/**
 * Die Staffel, die bei JustWatch **dieselbe Folgenzahl** trägt wie der Titel, auch unter anderer Nummer (Yu-Gi-Oh! GX: 180 Folgen, JustWatch führt die
 * eigene Serie als Staffel 1, die Reihe zählt sie als 2; Naruto Shippuden 500 als JW 1). Gilt nur, wenn genau eine JustWatch-Staffel diese Zahl trägt und
 * Angebote führt (eine zweite mit gleicher Zahl ohne Angebote widerlegt nichts) und kein Geschwister des Titels in der Reihe (`geschwisterZahlen`) dieselbe Folgenzahl hat (Tokyo Ghoul:re 12 und 12 gegen JW 30/12:
 * die Zahl trennt die beiden nicht). Staffeln ohne Angebote widerlegen nichts und bleiben bei „alle“.
 */
export function staffelNachFolgenzahl(e: MitStaffeln, episodes: number | null | undefined, geschwisterZahlen: ReadonlyArray<number | null | undefined>): Staffel | undefined {
  if (!episodes || geschwisterZahlen.includes(episodes)) return undefined
  const gleich = (e.staffeln ?? []).filter((s) => s.folgen === episodes && !!s.angebote?.length)
  return gleich.length === 1 ? gleich[0] : undefined
}

/**
 * Warum ein offener Rückfall (alle JustWatch-Staffeln, keine bestimmt) einen Handbeleg verdient, als kurzer Text für die Prüfliste im Baulog; `undefined`, wo
 * nichts Auffälliges vorliegt. Zwei Gründe: Genau eine JustWatch-Staffel liegt innerhalb von `FOLGEN_ABWEICHUNG` der Folgenzahl, trägt aber eine andere Nummer
 * (ohne gleiche Nummer ist ein Abstand von zwei Folgen auch Zufall, Yuna & Stitch), oder ein Abo-/Gratis-Angebot steht nur unter einer Staffel anderer Nummer
 * (Pluto TV bei Zexal, Aniverse Amazon Channel bei Tales of Zestiria the X 2). Keine Datenänderung: Der Weg bleibt, die Zeile nennt ihn zur Entscheidung.
 */
export function rueckfallGrund(e: MitStaffeln & { angebote?: (Angebot & { art?: string })[] }, episodes: number | null | undefined, nummer: number | undefined): string | undefined {
  const gruende: string[] = []
  const staffeln = e.staffeln ?? []
  const nah = episodes ? staffeln.filter((s) => !!s.folgen && Math.abs(s.folgen - episodes) <= FOLGEN_ABWEICHUNG) : []
  if (nah.length === 1 && nah[0].nr !== nummer) gruende.push(`eine Staffel nahe der Folgenzahl, aber Nummer ${nah[0].nr}`)
  const eigene = staffeln.filter((s) => s.nr === nummer)
  const fremd = (e.angebote ?? []).filter((a) => !['BUY', 'RENT'].includes(a.art ?? '') && !eigene.some((s) => staffelFuehrt(s, a)) && staffeln.some((s) => s.nr !== nummer && staffelFuehrt(s, a)))
  if (fremd.length) gruende.push(`Abo/Gratis nur an anderer Staffel: ${[...new Set(fremd.map((a) => a.anbieter))].join(', ')}`)
  return gruende.length ? gruende.join('; ') : undefined
}

/** Führt die Staffel das Angebot: dieselbe Adresse oder derselbe Anbieter (die Adresse ist bei Crunchyroll je Staffel eine andere)? */
export function staffelFuehrt(staffel: Staffel, angebot: Angebot): boolean {
  const name = providerName(angebot.anbieter)
  return (staffel.angebote ?? []).some((a) => a.url === angebot.url || (!!name && providerName(a.anbieter) === name))
}

/**
 * Die Staffelwahl eines Titels: `alle` sind die nach Nummer und Folgenzahl möglichen (`moeglicheStaffeln`), `moegliche` die nach der nahen Nummer
 * (`staffelNachNummer`) auf eine verengten; `bestimmt` sagt, dass die nahe Nummer verengt hat (Chaika Staffel 2: sonst zählte das Crunchyroll-Angebot der Staffel 1).
 */
export function waehleStaffeln(e: MitStaffeln, episodes: number | null | undefined, nummer: number | undefined): { alle: Staffel[]; moegliche: Staffel[]; bestimmt: boolean } {
  const alle = moeglicheStaffeln(e, episodes, nummer)
  const nah = alle.length === 1 ? undefined : staffelNachNummer(e, episodes, nummer)
  return { alle, moegliche: nah ? [nah] : alle, bestimmt: !!nah }
}

/**
 * **Amazon vergibt je Staffel eine eigene Seite** (`gti`). Nennt JustWatch die Adresse nur an Staffeln, die nicht zum Titel gehören, ist sie die Seite
 * einer anderen Staffel (Sonic X, The Metarex Saga: die Seite der JustWatch-Staffel 1; Jujutsu Kaisen Staffel 2 ebenso). `eigene` leer heißt: nicht gewusst.
 */
export function fremdeAmazonSeite(e: MitStaffeln, url: string | undefined, eigene: Staffel[]): boolean {
  if (!eigene.length || !url?.startsWith('https://watch.amazon.de/detail?gti=')) return false
  const fuehrend = (e.staffeln ?? []).filter((s) => (s.angebote ?? []).some((a) => a.url === url))
  return fuehrend.length > 0 && !fuehrend.some((s) => eigene.includes(s))
}
