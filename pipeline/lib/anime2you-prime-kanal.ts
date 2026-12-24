/**
 * **Führt der Prime-Link eines Artikels auf einen Kanal, ist der Kanal gemeint, nicht das Prime-Abo** (Issue 8047, 24.12.2026).
 *
 * Anime2You 1077491 nennt je Titel „Stream: RTL+, Prime Video“, und „Prime Video“ verlinkt `amazon.de/gp/video/channel/…`: der RTL+-Kanal bei Prime.
 * Ohne diese Auskunft stand ein Start „bei Prime Video“ im Kalender, und die Prüfliste öffnete Kaufseiten.
 *
 * Gelesen wird die Stream-Zeile (Listenpunkt) unter der Überschrift des Titels. Kanal ist der eine Anbieter daneben; steht dort keiner, mehr als
 * einer oder ein unbekannter, bleibt der Fund ohne Kanal und wird gemeldet, nicht geraten.
 */
import { decodeEntities, stripHtml } from './feed.ts'
import { kanalNameAusText } from './amazon-adresse.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'

export interface PrimeKanalFund {
  /** Die Überschrift über der Stream-Zeile; leer, wenn keine davorsteht. */
  titel: string
  kanal?: string
  /** Die Anbieter neben dem Prime-Link, wie der Artikel sie schreibt. */
  daneben: string[]
  /** Kanal-Link in Fließtext statt in einer Stream-Zeile: keinem Termin zuzuordnen, nur gemeldet. */
  ausserhalb?: true
}

const KANAL_LINK = /amazon\.de\/(?:-\/[a-z]+\/)?gp\/video\/channel\//i
const JEDER_KANAL_LINK = new RegExp(KANAL_LINK.source, 'gi')
const ABSCHNITT = /<(h[2-4])\b[^>]*>([\s\S]*?)<\/\1>|<li\b[^>]*>([\s\S]*?)<\/li>/gi
const LINK = /<a\b[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi

const lesbar = (html: string): string => decodeEntities(stripHtml(html)).replace(/\s+/g, ' ').trim()

function fundAus(titel: string, punkt: string): PrimeKanalFund {
  const daneben = [...punkt.matchAll(LINK)].filter((m) => !KANAL_LINK.test(m[1]!)).map((m) => lesbar(m[2]!)).filter((n) => !/prime video/i.test(n))
  const kanal = daneben.length === 1 ? kanalNameAusText(daneben[0]!) : undefined
  return { titel, ...(kanal ? { kanal } : {}), daneben }
}

/** Jede Stream-Zeile des Artikels, deren Prime-Link auf einen Kanal führt; dazu je Kanal-Link außerhalb solcher Zeilen ein Fund ohne Kanal. */
export function primeKanaeleImArtikel(html: string): PrimeKanalFund[] {
  const funde: PrimeKanalFund[] = []
  let titel = ''
  for (const m of html.matchAll(ABSCHNITT)) {
    if (m[1]) titel = lesbar(m[2]!)
    else if (KANAL_LINK.test(m[3]!) && /^Stream\b/i.test(lesbar(m[3]!))) funde.push(fundAus(titel, m[3]!))
  }
  const ausserhalb = (html.match(JEDER_KANAL_LINK)?.length ?? 0) - funde.length
  for (let i = 0; i < ausserhalb; i++) funde.push({ titel: '', daneben: [], ausserhalb: true })
  return funde
}

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Der Prime-Vorschlag mit dem Kanal seiner Stream-Zeile; ohne eindeutigen Kanal trägt er `kanalUnklar`. */
export function mitPrimeKanal(v: GespeicherterVorschlag, funde: readonly PrimeKanalFund[]): GespeicherterVorschlag {
  if (v.plattform !== 'primevideo') return v
  const fund = funde.find((f) => glatt(f.titel) === glatt(v.titel))
  if (!fund) return v
  return fund.kanal ? { ...v, kanal: fund.kanal } : { ...v, kanalUnklar: true }
}

/** Kanal-Links, aus denen kein Termin einen Kanal bekommt: ohne eindeutigen Anbieter oder ohne Prime-Vorschlag zum Titel. */
export function offenePrimeKanaele(funde: readonly PrimeKanalFund[], vorschlaege: readonly GespeicherterVorschlag[]): string[] {
  const vergeben = new Set(vorschlaege.filter((v) => v.kanal).map((v) => glatt(v.titel)))
  return funde
    .filter((f) => !vergeben.has(glatt(f.titel)))
    .map((f) => (f.ausserhalb ? 'Kanal-Link außerhalb einer Stream-Zeile' : `${f.titel || '(ohne Überschrift)'}: daneben ${f.daneben.join(', ') || 'kein Anbieter'}`))
}
