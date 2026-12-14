/**
 * Wie viele deutsche Folgen Crunchyroll zu einer Serie zeigt — aus der frischesten Quelle im Repo.
 *
 * Anlass (14.12.2026): Psyren stand mit „Folge 7, 2 Folgen verfügbar“ in `termine-verpasst.json`, dabei lagen Folge 1–6
 * auf Deutsch vor. `crunchyroll-dub.json` führt eine Serie unter mehreren Adressen (219 von 774 Serienkennungen; bei
 * Psyren `…/series/GT00371866/psyren` vom 02.11. und `…/series/GT00371866` vom 07.12.); `find` nahm den ersten, den alten.
 * Dazu ist der Dub-Bestand bei laufenden Serien bis zu der Frist alt, die der Lauf ihnen lässt.
 *
 * Regel: Je Serienkennung zählt der **frischeste** Dub-Eintrag, dazu die deutschen Folgen (`…DEDE`) des Katalogs
 * `crunchyroll-neu.json`; das Maximum gilt. Ein Dub-Eintrag, der älter als `MAX_ALTER_TAGE` ist, zählt ohne
 * Katalogbeleg nicht — dann null statt einer veralteten Zahl.
 */
export const MAX_ALTER_TAGE = 14

export interface DubEintrag {
  url?: string
  seriesId?: string
  geprueftAm?: string
  staffeln?: Array<{ deutscheFolgen?: Array<{ nummer: number }> }>
}

export interface KatalogFolge {
  serieId?: string
  guid?: string
  nummer?: number | null
}

function hoechsteNummer(zahlen: Array<number | null | undefined>): number | null {
  /* Folgen ohne Nummer (Specials) ergäben sonst NaN — so stand „NaN Folgen“ in der Liste (13.09.2026). */
  const gueltig = zahlen.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
  return gueltig.length ? Math.max(...gueltig) : null
}

/** `adresse` ist die Serienadresse der Veröffentlichung; `jetzt` der Zeitpunkt des Laufs. */
export function folgenBeimAnbieter(adresse: string | undefined, dub: DubEintrag[], katalog: KatalogFolge[], jetzt: Date): number | null {
  if (!adresse) return null
  const kennung = /\/series\/([A-Z0-9]+)/.exec(adresse)?.[1]
  const eintraege = dub.filter((d) => (kennung ? d.seriesId === kennung : d.url === adresse))
  const frischester = eintraege.reduce<DubEintrag | undefined>((a, b) => (!a || (b.geprueftAm ?? '') > (a.geprueftAm ?? '') ? b : a), undefined)
  const grenze = new Date(jetzt.getTime() - MAX_ALTER_TAGE * 864e5).toISOString().slice(0, 10)
  const ausDub =
    frischester && (frischester.geprueftAm ?? '') >= grenze
      ? hoechsteNummer((frischester.staffeln ?? []).flatMap((s) => (s.deutscheFolgen ?? []).map((f) => f.nummer)))
      : null
  const ausKatalog = kennung ? hoechsteNummer(katalog.filter((f) => f.serieId === kennung && f.guid?.endsWith('DEDE')).map((f) => f.nummer)) : null
  const alle = [ausDub, ausKatalog].filter((n): n is number => n != null)
  return alle.length ? Math.max(...alle) : null
}

/** Ein Vermerk, wie `termine-pruefen.ts` ihn führt (nur die Felder, die hier zählen). */
export interface VermerkMitZahl {
  slug: string
  folgenVerfuegbar?: number | null
  erschienenAm?: string | null
  gestrichen?: boolean
}

/**
 * Führt die Zahl bei **offenen** Vermerken nach (nicht erschienen, nicht gestrichen). Nur eine bekannte, andere Zahl überschreibt;
 * `null` (keine frische Quelle) lässt den Wert stehen. Gibt die Zahl der geänderten Vermerke zurück.
 */
export function folgenNachfuehren(vermerke: VermerkMitZahl[], zahlJeSlug: (slug: string) => number | null): number {
  let geaendert = 0
  for (const v of vermerke) {
    if (v.erschienenAm || v.gestrichen) continue
    const jetzt = zahlJeSlug(v.slug)
    if (jetzt != null && jetzt !== v.folgenVerfuegbar) {
      v.folgenVerfuegbar = jetzt
      geaendert++
    }
  }
  return geaendert
}

/** Die Verdrahtung aus `termine-pruefen.ts` an einer geprüften Stelle: Adresse je Slug, Dub-Bestand, Katalog und Zeitpunkt gehen hier in genau dieser Reihenfolge in `folgenBeimAnbieter`. */
export function folgenNachfuehrenAusQuellen(
  vermerke: VermerkMitZahl[],
  adresseJeSlug: Map<string, string | undefined>,
  dub: DubEintrag[],
  katalog: KatalogFolge[],
  jetzt: Date,
): number {
  return folgenNachfuehren(vermerke, (slug) => folgenBeimAnbieter(adresseJeSlug.get(slug), dub, katalog, jetzt))
}
