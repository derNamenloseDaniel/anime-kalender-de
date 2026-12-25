/**
 * Titel-Links der Patch Notes (`link: '#/datenbank?t=<ak>'`): Führt jeder zu einem Titel, und zu dem, den der Text nennt?
 *
 * Die Seite kennt unter `t=` nur die eigene Kennung (`data/kennungen.json`), `public/data/` trägt die AniList-Kennung. Am 25.12.2026
 * nannten alle 20 Links die AniList-Kennung: 17 leere Panels, 3 fremde Anime (`t=223` „Dragon Ball“ öffnete „Haré+Guu Deluxe“).
 */
import { anzeigeName } from '../../shared/titles.ts'
import type { KennungsZeile } from './ausgabe-kennung.ts'
import type { TitelNamen } from './patchnotes-titel.ts'

export interface LinkEintrag {
  name: string
  text: string
  link?: string
  /** Begründung, warum der Text den verlinkten Titel nicht nennt (Feld `linkGrund` der Datei, wird nicht ausgeliefert). */
  linkGrund?: string
}

export interface LinkBefund {
  name: string
  /** `kennung`: keine eigene Kennung (bleibt für immer falsch); `bestand`/`titel`: hängt am Bestand von heute. */
  art: 'kennung' | 'bestand' | 'titel'
  meldung: string
}

const TITEL_IM_LINK = /[?&]t=(-?\d+)(?!\d)/

/** Eintrag der Datei als Prüfling: Text und Untertitel zusammen, weil beide in „Neu auf der Webseite“ stehen. */
export function linkEintrag(name: string, roh: Record<string, unknown>): LinkEintrag {
  const feld = (k: string): string | undefined => (typeof roh[k] === 'string' ? (roh[k] as string) : undefined)
  return { name, text: `${feld('text') ?? ''} | ${feld('untertitel') ?? ''}`, link: feld('link'), linkGrund: feld('linkGrund') }
}

/** „Season“ und „Staffel“, Doppelpunkt und Jahreszusatz „(2026)“ unterscheiden keine Titel. */
const glatt = (s: string): string => s.replace(/\s*\(\d{4}\)/g, '').replace(/\bSeason\b/g, 'Staffel').replace(/:/g, '').replace(/\s+/g, ' ').trim()

const namenVon = (t: TitelNamen): string[] =>
  [...new Set([anzeigeName(t), t.titleDe, t.titleEn, t.titleRomaji].filter((n): n is string => !!n).map(glatt))].filter(Boolean)

const maskiere = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Der Name als ganzes Wort (auch gegenüber Ziffern), Großschreibung wörtlich. */
const alsWort = (name: string): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])${maskiere(name)}(?![\\p{L}\\p{N}])`, 'gu')

/**
 * Nennt der Text den verlinkten Titel? Zuerst verschwinden längere Namen anderer Titel, die einen eigenen Namen enthalten: Wer
 * „Beyblade X“ schreibt und auf „Beyblade“ verlinkt, nennt „Beyblade“ nicht. `laenger` ist der Name, der den Treffer verdeckt hat.
 */
function nennung(text: string, eigene: string[], alle: string[]): { genannt: boolean; laenger?: string } {
  let rest = glatt(text)
  let laenger: string | undefined
  const eigen = new Set(eigene)
  const verdeckend = alle.filter((a) => !eigen.has(a) && eigene.some((n) => a.length > n.length && a.includes(n)) && rest.includes(a))
  for (const a of verdeckend.sort((x, y) => y.length - x.length)) {
    const ohne = rest.replace(alsWort(a), '|')
    if (ohne !== rest) laenger ??= a
    rest = ohne
  }
  return { genannt: eigene.some((n) => alsWort(n).test(rest)), laenger }
}

interface Nachschlag {
  akBekannt: Set<number>
  nachfolger: Map<number, number>
  alVon: Map<number, number>
  titel: Map<number, TitelNamen>
  namen: string[]
}

function nachschlag(titel: TitelNamen[], kennungen: KennungsZeile[]): Nachschlag {
  const titelVon = new Map<number, TitelNamen>()
  for (const t of titel) if (!titelVon.has(t.id)) titelVon.set(t.id, t)
  return {
    akBekannt: new Set(kennungen.map((z) => z[0])),
    nachfolger: new Map(kennungen.flatMap((z): [number, number][] => (z[3] === undefined ? [] : [[z[0], z[3]]]))),
    /* Zusammengeführte Zeilen zählen nicht: Ihre AniList-Kennung zeigt auf den Nachfolger. */
    alVon: new Map(kennungen.filter((z) => z[3] === undefined).map((z) => [z[0], z[1]])),
    titel: titelVon,
    namen: [...new Set([...titelVon.values()].flatMap(namenVon))],
  }
}

function befund(e: LinkEintrag, n: Nachschlag): LinkBefund | undefined {
  const gefunden = TITEL_IM_LINK.exec(e.link ?? '')
  if (!gefunden) return undefined
  const t = Number(gefunden[1])
  const melde = (art: LinkBefund['art'], satz: string): LinkBefund => ({ name: e.name, art, meldung: `${e.name}: Link t=${t} ${satz}` })
  /* Cartoons (negativ) haben keine Zeile in den Kennungen; ihre Kennung ist die des Bestands. */
  if (t >= 0 && !n.akBekannt.has(t)) return melde('kennung', 'ist keine eigene Kennung aus data/kennungen.json (AniList-Kennung?)')
  const titel = n.titel.get(t < 0 ? t : (n.alVon.get(n.nachfolger.get(t) ?? t) ?? NaN))
  if (!titel) return melde('bestand', 'trifft keinen Titel im Bestand')
  const { genannt, laenger } = nennung(e.text, namenVon(titel), n.namen)
  if (genannt || e.linkGrund?.trim()) return undefined
  const stattdessen = laenger ? `, der Text nennt „${laenger}“` : ''
  return melde('titel', `öffnet „${anzeigeName(titel)}“, der Text nennt diesen Namen nicht${stattdessen} (richtigen Titel verlinken oder linkGrund angeben)`)
}

/** Befunde aller Einträge mit `t=` im Link. `titel` in AniList-Kennungen (`public/data/`), `kennungen` aus `data/kennungen.json`. */
export function linkBefunde(eintraege: LinkEintrag[], titel: TitelNamen[], kennungen: KennungsZeile[]): LinkBefund[] {
  if (!eintraege.some((e) => TITEL_IM_LINK.test(e.link ?? ''))) return []
  const n = nachschlag(titel, kennungen)
  return eintraege.flatMap((e) => befund(e, n) ?? [])
}

/** Rot: eine falsche Kennung immer, Befunde am Bestand nur bei neuen oder geänderten Einträgen (`neu`); der Rest wird gewarnt. */
export function teileBefunde(befunde: LinkBefund[], neu: Set<string>): { rot: LinkBefund[]; warnung: LinkBefund[] } {
  const istRot = (b: LinkBefund): boolean => b.art === 'kennung' || neu.has(b.name)
  return { rot: befunde.filter(istRot), warnung: befunde.filter((b) => !istRot(b)) }
}
