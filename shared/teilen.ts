/** Pfad der Teilen-Seite eines Titels: Der Knopf (Web) und der Seitenbau (Pipeline) nennen dieselbe Adresse. */
export function teilenPfad(slug: string | number): string {
  return `t/${slug}/`
}

/**
 * Der Slug, den der Teilen-Knopf nennt — oder nichts, wenn der Titel keine Teilen-Seite hat (statt eines toten Links).
 * Seiten gibt es für den Hauptbestand und die Cartoons (`pipeline/build-share-pages.ts`), nicht für den Katalog ohne Synchro.
 */
export function teilbarerSlug(titel: { slug?: string; ohneSynchro?: boolean } | undefined): string | undefined {
  return titel?.slug && !titel.ohneSynchro ? titel.slug : undefined
}

/**
 * Was der Teilen-Knopf nennt, relativ zur Wurzel der Seite: die Teilen-Seite, sonst (Katalog ohne Synchro, keine Seite) die Adresse, die
 * das Panel des Titels öffnet. So hat jeder Titel einen Knopf (Daniel 27.11.2026), und keiner führt auf die 404.
 */
export function teilenZiel(titel: { id: number; slug?: string; ohneSynchro?: boolean }): string {
  const slug = teilbarerSlug(titel)
  /* Leere Adresse: die Kennung steht dann als `t=` im Hash (`titelHash`). */
  return slug ? teilenPfad(slug) : titelHash(titel.id, '')
}

/**
 * Wohin ein eigener Link auf den Titel `ak` führt, relativ zur Wurzel: auf seine Titelseite, wenn es sie sicher gibt (`hatSeite`; sie steht in unter
 * einer Sekunde da und hat eine Vorschau), sonst auf sein Panel. Keine Seite haben Titel ohne Synchro; Cartoons tragen dort ihren Namen statt der Kennung.
 */
export const titelZiel = (ak: number, hatSeite: boolean, ansicht: 'datenbank' | 'woche' | 'news' = 'datenbank'): string =>
  hatSeite ? teilenPfad(ak) : `#/${ansicht}?t=${ak}`

/** Cartoon mit belegter deutscher Synchro: ein Weg mit `dub: true`, nicht nur abgeleitet. „Laut JustWatch“ (`dubHinweis`) reicht für die Sitemap nicht. */
export function cartoonMitSynchroBeleg(titel: { originalDeutsch?: true; streams?: Array<{ dub?: boolean; dubAbgeleitet?: string }> }): boolean {
  if (titel.originalDeutsch) return true
  return (titel.streams ?? []).some((s) => s.dub === true && !s.dubAbgeleitet)
}

/**
 * Der Hash einer Titelseite. Steht die Kennung schon im Pfad `/t/<ak>/`, kommt sie nicht noch einmal als `t=` hinein;
 * ein Namens-Pfad (`/t/<name>-<id>/`) trägt sie nicht, und `titelAusPfad` liest keine negative Kennung (Cartoons): beide brauchen `t=`.
 */
export function titelHash(ak: number, adresse: string | number, datum?: string): string {
  const params = new URLSearchParams()
  if (datum) params.set('d', datum)
  if (ak < 0 || String(adresse) !== String(ak)) params.set('t', String(ak))
  const query = params.toString()
  return `#/woche${query ? `?${query}` : ''}`
}

/** Pfad und Hash der Titelseite, relativ zur Wurzel der Seite. */
export function titelAdresse(ak: number, adresse: string | number, datum?: string): string {
  return `${teilenPfad(adresse)}${titelHash(ak, adresse, datum)}`
}
