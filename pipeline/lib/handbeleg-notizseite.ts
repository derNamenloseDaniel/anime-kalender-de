/**
 * Handbeleg-Block (Prime) gegen den Besitzer seiner Seite (02.11.2026, Anlass PR 2701 und 2704: Haganai, Classroom of the
 * Elite 4, K: Return of Kings, Yashahime). Eine Seite des Blocks (Adresse oder „Amazon-Seite X“ in der Notiz) gilt als fremd,
 * wenn im Bestand genau ein anderer Titel sie besitzt. Besitz: nur die Adresse eines Prime-Wegs in `titles.json` (`url`, `seite`)
 * und die Adressen in `prime-zugeordnet.json` (bei Staffelreitern `…#n` die gemessene `seite`) — nie ein aus der Meldung gelesener Kennungswert (`asin`), der von der Adresse
 * abweichen kann. Seiten mit `sharedWith` und Seiten mit mehr als einem Besitzer (pendelnde Zuordnung) zählen nicht. Blöcke mit `dub: false` zählen mit (eine fremde Seite ist auch als Nein-Beleg falsch).
 * Geteilt ist auch eine Seite, die mindestens zwei Titel selbst gemessen haben (`kanalMessung: ja`, Staffelseite mit mehreren Teilen).
 * Eigen ist auch eine Seite mit derselben belegten gti wie eine Seite des Titels: gleiche gti heißt dieselbe Ausgabe (28.12.2026, Tokyo Ghoul
 * 20605 führt B0CHZ951SV, gelesen wurde B0GVJFZD1W; der Bestandsbau stellte den Beleg zurück, sobald eine Meldung die zweite Seite trug).
 * Hinweis: Das Urteil hängt am Besitz, nicht nur am Block — ein unveränderter Block wird neu rot, wenn eine Seite von zwei auf
 * einen Besitzer fällt oder eine besitzerlose Seite einen bekommt; das ist gewollt (dann Beleg entfernen oder Besitz klären).
 */
import { gtiDerAdresse } from './amazon-gti.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'

export interface BlockSeite {
  anilistId?: number
  platform?: string
  url?: string
  note?: string
  dub?: boolean
  kanalMessung?: string
}
export interface PrimeWeg {
  platform?: string
  url?: string
  seite?: string
  sharedWith?: number
}
export interface BesitzTitel {
  id: number
  streams?: PrimeWeg[]
}
export interface Besitz {
  besitzer: Map<string, Set<number>>
  geteilt: Set<string>
  /** Seite → Titel, deren Block sie selbst gemessen hat (`kanalMessung: ja`); hängt nicht an `titles.json`, also nicht an der Quarantäne. */
  gemessen?: Map<string, Set<number>>
  /** Seite → gti (`data/amazon-gti-belegt.json`) und je gti die Titel, die eine Seite dieser Ausgabe besitzen. */
  ausgaben?: { belegt: GtiBelegt; titel: Map<string, Set<number>> }
}

export function asinsAus(text: string | undefined): string[] {
  return (text ?? '').match(/\bB[0-9A-Z]{9}\b/g) ?? []
}

/** Die Kennung hinter „Amazon-Seite“ in der Notiz (die gemessene Seite), sonst nichts. */
export function notizSeiteVon(note: string | undefined): string | undefined {
  return (note ?? '').match(/Amazon-Seite (B[0-9A-Z]{9})\b/)?.[1]
}

export function blockSeiten(b: BlockSeite): string[] {
  const aus = notizSeiteVon(b.note)
  return [...new Set([...asinsAus(b.url).slice(0, 1), ...(aus ? [aus] : [])])]
}

export function baueBesitz(titel: BesitzTitel[], zugeordnet: Record<string, { titleId: number; seite?: string | null }>, belege: BlockSeite[] = [], belegt: GtiBelegt = {}): Besitz {
  const gemessen = new Map<string, Set<number>>()
  for (const b of belege) {
    if (b.platform !== 'primevideo' || b.kanalMessung !== 'ja' || typeof b.anilistId !== 'number') continue
    for (const a of blockSeiten(b)) (gemessen.get(a) ?? gemessen.set(a, new Set()).get(a)!).add(b.anilistId)
  }
  const besitzer = new Map<string, Set<number>>()
  const geteilt = new Set<string>()
  const trage = (asin: string, id: number): void => void (besitzer.get(asin) ?? besitzer.set(asin, new Set()).get(asin)!).add(id)
  for (const t of titel) {
    for (const s of t.streams ?? []) {
      if (s.platform !== 'primevideo') continue
      for (const a of [...asinsAus(s.url), ...asinsAus(s.seite)]) {
        trage(a, t.id)
        if (s.sharedWith) geteilt.add(a)
      }
    }
  }
  /* Schlüssel `…#n` ist ein Staffelreiter: die Adresse ist der Einstieg, gemessen wurde `seite` (28.12.2026: `…B0D4KNHDMT#1` → B0FTGLMFP3 nahm Staffel 2 ihre Seite). */
  for (const [adresse, z] of Object.entries(zugeordnet)) for (const a of asinsAus(adresse.includes('#') && z.seite ? z.seite : adresse)) trage(a, z.titleId)
  return { besitzer, geteilt, gemessen, ausgaben: { belegt, titel: titelJeAusgabe(besitzer, belegt) } }
}

const seitenGti = (asin: string, belegt: GtiBelegt): string | undefined => gtiDerAdresse(`https://www.amazon.de/dp/${asin}`, belegt)

function titelJeAusgabe(besitzer: Besitz['besitzer'], belegt: GtiBelegt): Map<string, Set<number>> {
  const je = new Map<string, Set<number>>()
  for (const [asin, ids] of besitzer) {
    const gti = seitenGti(asin, belegt)
    if (gti) je.set(gti, new Set([...(je.get(gti) ?? []), ...ids]))
  }
  return je
}

/** Besitzt der Titel eine andere Seite derselben Ausgabe? */
function eigeneAusgabe(besitz: Besitz, seite: string, id: number): boolean {
  const gti = besitz.ausgaben && seitenGti(seite, besitz.ausgaben.belegt)
  return gti !== undefined && besitz.ausgaben!.titel.get(gti)?.has(id) === true
}

/**
 * Staffelseite (14.12.2026, Issue 4420): Messen mindestens zwei Titel dieselbe Seite (`kanalMessung: ja`) und gehört der Block dazu,
 * ist die Seite geteilt — auch wenn `titles.json` nur einen Besitzer kennt, weil der andere in Quarantäne fehlt (Kreis bei 99147).
 */
function geteiltGemessen(besitz: Besitz, seite: string, id: number): boolean {
  const g = besitz.gemessen?.get(seite)
  return g !== undefined && g.size >= 2 && g.has(id)
}

/** Schlüssel `<Kennung>@<Seite>` der Blöcke, deren Seite genau einem anderen Titel gehört. */
export function findeFremdeNotizseiten(belege: BlockSeite[], besitz: Besitz): string[] {
  const treffer = new Set<string>()
  for (const b of belege) {
    if (b.platform !== 'primevideo' || b.anilistId === undefined) continue
    for (const a of blockSeiten(b)) {
      const o = besitz.besitzer.get(a)
      if (!o || besitz.geteilt.has(a) || o.size !== 1 || o.has(b.anilistId) || geteiltGemessen(besitz, a, b.anilistId) || eigeneAusgabe(besitz, a, b.anilistId)) continue
      treffer.add(`${b.anilistId}@${a}`)
    }
  }
  return [...treffer].sort()
}

/** Die Titelkennung vor dem „@“ eines Treffers. */
export const trefferTitel = (treffer: string): number => Number(treffer.split('@')[0])

/**
 * Die neuen Treffer ohne die zurückgestellter Titel (Quarantäne): Der Block bleibt in den Belegen, der Titel fehlt dem Bestand und
 * wird dort nicht ausgeliefert; ein zweiter roter Lauf würde die Rückstellung wirkungslos machen (13.12.2026, Lauf 49137830634).
 */
export function offeneTreffer(neu: readonly string[], zurueckIds: ReadonlySet<number>): string[] {
  return neu.filter((t) => !zurueckIds.has(trefferTitel(t)))
}

/** Die Treffer, die nicht als Altfall der Ratsche stehen. */
export function neueTreffer(treffer: readonly string[], altfaelle: readonly string[]): string[] {
  return treffer.filter((t) => !altfaelle.includes(t))
}
