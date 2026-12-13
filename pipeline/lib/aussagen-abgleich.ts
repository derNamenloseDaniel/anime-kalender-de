/**
 * **Aussagen dem Bestand zuordnen und abgleichen** — geteilt von PoC (`sammelartikel-poc.ts`) und Vorschlagslauf
 * (`fetch-sammelartikel.ts`). Liest nur `public/data/*`, schreibt nichts.
 */
import { Katalog, namenVon, normName, ordneZu, type KatalogTitel, type Offen, type Zuordnung } from './aussagen-zuordnung.ts'
import type { Aussage } from './aussagen.ts'
import { ausschlussFuer, type Ausserhalb } from './ausserhalb-umfang.ts'
import { readJson } from './util.ts'

export interface Bestand {
  /** Was der Kalender zu diesem Titel und Anbieter schon führt. */
  /** `nicht-abgeglichen`: Disc- und TV-Aussagen (noch) ohne Vergleich mit dem Bestand — kein „neu“, das wäre behauptet. */
  status: 'neu' | 'bekannt' | 'abweichend' | 'ohne-zuordnung' | 'nicht-abgeglichen'
  release?: { slug: string; firstEpisodeDate?: string }
  ankuendigung?: { omuAb: string; synchro: string }
  hatSynchroBelege?: boolean
}

export interface Ergebnis extends Aussage {
  zuordnung?: Zuordnung
  offen?: Offen
  /** Gesetzt, wenn ein Eintrag in `data/ausserhalb-umfang.yaml` den Titel trifft (Art des Titels): nie zugeordnet, braucht keinen Menschen. */
  ausserhalb?: string
  bestand: Bestand
}

export interface AusgabeTitel extends KatalogTitel { ankuendigung?: { omuAb: string; synchro: string }; ohneSynchro?: boolean }

/**
 * Cartoons (TMDB, negative Kennung) als Katalogtitel: „nicht bei AniList“ ist kein Grund, einen Titel nicht zu kennen (Bass X Machina,
 * 22.10.2026: `offen: kein Titel mit diesem Namen`, obwohl `cartoons.json` ihn seit 12.09. führte). Ein Cartoon, dessen Name auch ein
 * Anime trägt, bleibt draußen — der Anime gewinnt, sonst würde aus einem Treffer „2 Titel mit diesem Namen“.
 */
export function cartoonsOhneAnimeNamen(cartoons: AusgabeTitel[], anime: AusgabeTitel[]): AusgabeTitel[] {
  const belegt = new Set(anime.flatMap((t) => namenVon(t).map(normName)))
  return cartoons.filter((c) => !namenVon(c).some((n) => belegt.has(normName(n))))
}

/**
 * Katalog aus den veröffentlichten Dateien: Titel mit Synchro plus Katalog ohne. `jpStart` trägt nur der
 * Katalog; für Titel mit Synchro steht er in `franchises.json` (Reihen-Sortierung). Im Bau selbst läge
 * beides in der `jpStart`-Karte aus `bau/02-titel.ts`.
 */
export function katalogLaden(): { katalog: Katalog; titel: Map<number, AusgabeTitel> } {
  const mit = Object.values(readJson<Record<string, AusgabeTitel>>('public/data/titles.json', {}))
  const ohne = readJson<AusgabeTitel[]>('public/data/ohne-synchro.json', [])
  const cartoons = cartoonsOhneAnimeNamen(readJson<AusgabeTitel[]>('public/data/cartoons.json', []), [...mit, ...ohne])
  const synonyme = readJson<Record<string, string[]>>('public/data/synonyme.json', {})
  const reihen = readJson<Record<string, { id: number; jpStart?: string }[]>>('public/data/franchises.json', {})
  const startAusReihe = new Map<number, string>()
  for (const glieder of Object.values(reihen)) for (const g of glieder) if (g.jpStart && g.jpStart.length === 10) startAusReihe.set(g.id, g.jpStart)
  const titel = new Map<number, AusgabeTitel>()
  for (const t of [...mit, ...ohne, ...cartoons]) {
    const alt = titel.get(t.id)
    const jpStart = t.jpStart ?? alt?.jpStart ?? startAusReihe.get(t.id)
    titel.set(t.id, { ...alt, ...t, ...(jpStart ? { jpStart } : {}), ohneSynchro: alt ? alt.ohneSynchro && t.ohneSynchro : t.ohneSynchro, synonyme: synonyme[String(t.id)] ?? [] })
  }
  return { katalog: new Katalog([...titel.values()]), titel }
}

/**
 * Was der Kalender schon weiß: Ein Start mit Tag ist `bekannt`, wenn ein Release des Titels beim Anbieter
 * denselben Tag trägt, `abweichend` bei anderem Tag. Eine Synchro-Ankündigung und ein OmU-Start sind
 * `bekannt`, wenn der Titel eine Ankündigung, ein Crunchyroll-Release oder Synchro-Belege hat.
 */
export function bestandZu(a: Aussage, z: Zuordnung | undefined, titel: Map<number, AusgabeTitel>, releases: BestandRelease): Bestand {
  if (!z) return { status: 'ohne-zuordnung' }
  if (a.art === 'disc' || a.art === 'disc-verschoben' || a.art === 'tv') return discTvBestand(a, z, releases)
  const t = titel.get(z.anilistId)
  const passend = releases.filter((r) => r.titleId === z.anilistId && a.plattformen.includes(r.platform))
  const gleich = passend.find((r) => !a.datum || r.schedule?.firstEpisodeDate === a.datum)
  const r = gleich ?? passend[0]
  const hatSynchroBelege = Boolean(t && !t.ohneSynchro)
  const status: Bestand['status'] =
    a.art === 'synchro-angekuendigt' || a.art === 'omu-start'
      ? t?.ankuendigung || passend.length || (a.deutsch !== 'nein' && hatSynchroBelege) ? 'bekannt' : 'neu'
      : gleich ? 'bekannt' : passend.length ? 'abweichend' : 'neu'
  return {
    status,
    ...(r ? { release: { slug: r.slug, ...(r.schedule?.firstEpisodeDate ? { firstEpisodeDate: r.schedule.firstEpisodeDate } : {}) } } : {}),
    ...(t?.ankuendigung ? { ankuendigung: { omuAb: t.ankuendigung.omuAb, synchro: t.ankuendigung.synchro } } : {}),
    hatSynchroBelege,
  }
}


export interface BestandReleaseZeile {
  slug: string
  titleId: number
  platform: string
  /** TV: der Sender des Releases. */
  sender?: string
  schedule?: { firstEpisodeDate?: string; observed?: Record<string, string> }
  /** TV: einzelne Sendungen mit Beginn „JJJJ-MM-TTThh:mm“. */
  sendungen?: { start: string }[]
}
export type BestandRelease = BestandReleaseZeile[]

const senderSchluessel = (s: string | undefined): string => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

/** Alle Tage, an denen ein Release laut Bestand erscheint oder gesendet wurde (Starttag, beobachtete Folgen, Sendungen). */
function releaseTage(r: BestandReleaseZeile): Set<string> {
  const tage = new Set<string>()
  if (r.schedule?.firstEpisodeDate) tage.add(r.schedule.firstEpisodeDate)
  for (const t of Object.values(r.schedule?.observed ?? {})) tage.add(t)
  for (const s of r.sendungen ?? []) tage.add(s.start.slice(0, 10))
  return tage
}

/**
 * Disc und TV gegen den Bestand: Ein Release desselben Titels mit derselben Plattform (`disc`, `tv`) am selben Tag trägt die Aussage —
 * beim Fernsehen zusätzlich derselbe Sender. Der Tag muss genau stimmen (±1 Tag ist kein Treffer); ohne Treffer bleibt die Aussage
 * `nicht-abgeglichen` (nie „neu“). Die Disc-Tabelle nennt kein Produkt, das der Bestand führt, nur Titel und Tag: der Zusatz („Komplettbox“)
 * wird nicht verglichen.
 */
export function discTvBestand(a: Aussage, z: Zuordnung, releases: BestandRelease): Bestand {
  const treffer = releases.find((r) =>
    r.titleId === z.anilistId && a.plattformen.includes(r.platform) && Boolean(a.datum) && releaseTage(r).has(a.datum!) &&
    (a.art !== 'tv' || (senderSchluessel(r.sender) !== '' && senderSchluessel(r.sender) === senderSchluessel(a.sender))))
  if (!treffer) return { status: 'nicht-abgeglichen' }
  return { status: 'bekannt', release: { slug: treffer.slug, ...(treffer.schedule?.firstEpisodeDate ? { firstEpisodeDate: treffer.schedule.firstEpisodeDate } : {}) } }
}

/**
 * Die Aussage eines Titels außerhalb des Umfangs: ohne Zuordnung, ohne Bestandsvergleich, `offen` nennt den Grund. Ein bereits gespeichertes
 * Ergebnis verliert dabei seine alte Zuordnung (Auffrischen in `frischeAusschlussAuf`).
 */
export function alsAusserhalb<T extends Aussage & { zuordnung?: Zuordnung; offen?: Offen; bestand?: Bestand; ausserhalb?: string }>(e: T, art: string): Omit<T, 'zuordnung' | 'bestand'> & { offen: Offen; ausserhalb: string; bestand: Bestand } {
  const { zuordnung: _zuordnung, bestand: _bestand, ...rest } = e
  return { ...rest, offen: { grund: `außerhalb des Umfangs: ${art}`, kandidaten: [] }, ausserhalb: art, bestand: { status: 'ohne-zuordnung' } }
}

/** Aussagen → Ergebnisse (Zuordnung oder Grund fürs Offenbleiben, dazu Abgleich mit dem Bestand). Ein Titel mit Ausschluss-Eintrag wird nie zugeordnet. `ausschluss` ist Pflicht (kein Vorgabewert, N-332): jeder Aufrufer entscheidet, `[]` nur bewusst. */
export function ergebnisseZu(aussagen: Aussage[], katalog: Katalog, titel: Map<number, AusgabeTitel>, releases: BestandRelease, ausschluss: Ausserhalb[]): Ergebnis[] {
  return aussagen.map((a): Ergebnis => {
    const aus = ausschlussFuer(a.titel, ausschluss)
    if (aus) return alsAusserhalb(a, aus.art)
    const { zuordnung, offen } = ordneZu(a, katalog)
    return { ...a, ...(zuordnung ? { zuordnung } : {}), ...(offen ? { offen } : {}), bestand: bestandZu(a, zuordnung, titel, releases) }
  })
}

/** Die veröffentlichten Releases, wie `bestandZu` sie braucht. */
export function releasesLaden(): BestandRelease {
  return readJson<BestandRelease>('public/data/releases.json', [])
}
