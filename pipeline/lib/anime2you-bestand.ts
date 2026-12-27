/**
 * Der Bestand der Claude-Extraktion (`data/proposals/anime2you-extraktion.json`): welche Artikel gelesen sind und welche Vorschläge daraus kamen.
 * Er speist den Bau über `anime2you-uebernahme.ts` (belastbare Vorschläge, seit 05.12.2026); alles andere wird erst durch einen Handeintrag zum Termin.
 */
import { addDays } from '../../shared/time.ts'
import type { GepruefterVorschlag } from './anime2you-vorschlag.ts'
import { hatSendezeit, sendungsSchluessel, widersprechende } from './anime2you-widerspruch.ts'

export interface GelesenerArtikel {
  am: string
  vorschlaege: number
  /** Gesetzt, wenn der Artikel nicht an Claude ging (kein Deutschland-Bezug). */
  uebersprungen?: string
  /** `regel`, wenn der Router den Artikel der Regel überlassen hat und Claude ihn nicht gelesen hat. */
  durch?: 'regel'
  /** Bei 0 Vorschlägen: warum, wie Claude es nennt (`grund` der Antwortdatei); fehlt er, nennt der Bericht den Artikel „ohne Grund“. */
  grund?: string
}

export interface GespeicherterVorschlag extends GepruefterVorschlag {
  artikelId: string
  artikel: string
  /** Die Adresse des Artikels – der Beleg, vom Skript gesetzt, nie vom Modell. */
  quelle: string
  veroeffentlicht: string
  gelesenAm: string
  /** Gesetzt, wo der Vorschlag aus einer Leser-Aussage (`anime2you-leser.ts`) stammt, nicht aus Claudes Lesung. */
  leser?: true
  /** Der Prime-Link des Artikels führt auf einen Kanal: dessen Anbieter, aus der Stream-Zeile gelesen (`anime2you-prime-kanal.ts`), nie vom Modell. */
  kanal?: string
  /** Kanal-Link ohne eindeutigen Anbieter daneben: kein Kanal geraten. */
  kanalUnklar?: true
}

export interface Bestand {
  gelesen: Record<string, GelesenerArtikel>
  vorschlaege: GespeicherterVorschlag[]
}

/** So lange bleibt ein gelesener Artikel im Bestand – länger reicht kein Feed zurück. */
export const AUFBEWAHREN_TAGE = 90

const schluessel = (v: GespeicherterVorschlag): string => [v.artikelId, v.titel, v.art, v.datum ?? '', v.plattform ?? v.anbieter ?? ''].join('|')

/** Neue Vorschläge an den Bestand hängen (gleicher Artikel, Titel, Art, Tag und Weg nur einmal) und Altes nach `AUFBEWAHREN_TAGE` entfernen. */
export function ergaenzeBestand(alt: Bestand, neu: GespeicherterVorschlag[], gelesen: Record<string, GelesenerArtikel>, heute: string): Bestand {
  const grenze = addDays(heute, -AUFBEWAHREN_TAGE)
  const vorhanden = new Set(alt.vorschlaege.map(schluessel))
  const dazu = neu.filter((v) => !vorhanden.has(schluessel(v)))
  return {
    gelesen: Object.fromEntries(Object.entries({ ...alt.gelesen, ...gelesen }).filter(([, g]) => g.am >= grenze)),
    vorschlaege: [...alt.vorschlaege, ...dazu].filter((v) => v.gelesenAm >= grenze),
  }
}

const UHRZEIT_WARNUNG = 'Uhrzeit widerspricht '

/**
 * Geben zwei Artikel derselben Sendung verschiedene Uhrzeiten, trägt jeder der beiden Vorschläge eine Warnung und wird kein Termin (YAIBA am 05.11.2026: 18:25
 * im eigenen Artikel, 18:30 im Schwesterartikel zu One Piece). Was dieselbe Sendung ist, sagt `anime2you-widerspruch.ts`. Gespeicherte Warnungen dieser Art
 * werden neu gerechnet, nicht ergänzt: eine überholte sperrte den Termin sonst, bis der Artikel aus dem Bestand fällt.
 */
export function mitWiderspruechen(liste: GespeicherterVorschlag[]): GespeicherterVorschlag[] {
  const jeWeg = new Map<string, GespeicherterVorschlag[]>()
  for (const v of liste.filter(hatSendezeit)) {
    const k = sendungsSchluessel(v)
    jeWeg.set(k, [...(jeWeg.get(k) ?? []), v])
  }
  return liste.map((v) => {
    const uebrig = v.warnungen.filter((w) => !w.startsWith(UHRZEIT_WARNUNG))
    const andere = hatSendezeit(v) ? widersprechende(v, jeWeg.get(sendungsSchluessel(v))!) : []
    if (!andere.length) return uebrig.length === v.warnungen.length ? v : { ...v, warnungen: uebrig }
    return { ...v, warnungen: [...uebrig, `${UHRZEIT_WARNUNG}${andere.map((w) => `${w.uhrzeit} (Artikel ${w.artikelId})`).join(', ')} – gegenlesen`] }
  })
}
