import { istSammelKern, seitenKern } from './adresse-kern.ts'

/** Warum ein Weg nicht zu diesem Titel gehört: `adresse` = hängt belegt an einem anderen Titel der Reihe, `staffel` = der Pfad nennt eine andere Staffel. */
export type FremderWeg = 'adresse' | 'staffel'

/** Ein anderer Titel derselben Reihe: seine Adressen, und welche davon ein Katalog- oder Handbeleg trägt (`streams`). */
export interface Geschwister {
  id: number
  /** Seitenkerne (`seitenKern`) aller Adressen des Geschwisters (`streams` und `watchLinks`). */
  adressen: ReadonlySet<string>
  /** Seitenkerne der Verweise (`streams`) des Geschwisters: dort hat ein Sammler die Folgen geprüft. */
  verweise: ReadonlySet<string>
}

/**
 * Seitenkerne der Verweise mit Folgenbereichen (`dubRanges`: Katalog oder Handbeleg nennt je Folge die Sprache). Nur dort steht fest,
 * welche Folgen die Seite trägt; ein Verweis ohne Bereiche sagt nur „es gibt Deutsch“ und schließt keinen anderen Titel aus.
 */
export const belegteVerweisKerne = (streams: readonly { url: string; dubRanges?: unknown[] }[]): Set<string> =>
  seitenKerne(streams.filter((s) => s.dubRanges?.length).map((s) => s.url))

/** Seitenkerne einer Adressliste ohne Such-, Start- und Länderseiten. */
export const seitenKerne = (urls: readonly (string | undefined)[]): Set<string> =>
  new Set(urls.filter((u): u is string => Boolean(u)).map(seitenKern).filter((k) => !istSammelKern(k)))

/**
 * Die Staffelnummer, die der Name des Titels selbst nennt („Black Clover: Staffel 2“, „Black Clover Season 2“, „2nd Season“);
 * ohne Zahl im Namen `undefined`, dann gilt die Staffelregel nicht. Eine Zählung aus der Reihe gibt es an dieser Stelle des Baus noch nicht.
 */
export function staffelAusName(t: { titleDe?: string; titleEn?: string; titleRomaji?: string }): number | undefined {
  for (const n of [t.titleDe, t.titleEn, t.titleRomaji]) {
    const m = n && (/(?:staffel|season)\s+(\d{1,2})\b/i.exec(n) ?? /\b(\d{1,2})(?:st|nd|rd|th)\s+season\b/i.exec(n))
    if (m) return Number(m[1])
  }
  return undefined
}

/**
 * Die Staffel, die ein Pfad selbst nennt: `/season/2/`, `/staffel-2`, `season-2`, `s02e01`; sonst nichts (Raten über fremde Adressen
 * gibt es nicht). Pluto TV führt Staffel 1 Folge 1 als `…/season/1/episode/…-1-1`.
 */
export function staffelImPfad(url: string): number | undefined {
  const pfad = (() => {
    try {
      return decodeURIComponent(new URL(url).pathname).toLowerCase()
    } catch {
      return url.toLowerCase()
    }
  })()
  /* Nur die Pfadform `/season/2/` und `s02e01`: „Season-22“ bei Akibapass heißt Staffel 2 Teil 2, nicht Staffel 22. */
  const treffer = /\/(?:season|staffel)\/(\d{1,2})(?=\/|$)/.exec(pfad) ?? /[/_-]s(\d{1,2})e\d{1,3}(?=$|[/_-])/.exec(pfad)
  return treffer ? Number(treffer[1]) : undefined
}

/**
 * **Gehört dieser Weg zu einem anderen Titel der Reihe?** (19.12.2026, Black Clover Staffel 2: Netflix, Pluto TV und Amazon Video
 * zeigten Staffel-1-Inhalt als „Sprache offen“, weil JustWatch die Serie als einen Eintrag führt und jede Staffel dessen Angebote bekommt.)
 *
 * 1. `staffel`: Der Pfad nennt eine andere Staffel als die dieses Titels (`eigeneStaffel`, wo die Reihe sie zählt).
 * 2. `adresse`: Dieselbe Seite steht als Verweis mit Folgenbereichen (`streams[].dubRanges`) an einem anderen Titel der Reihe, dieser Titel hat dort keinen Verweis:
 *    Der Sammler hat den Katalog gelesen und diesen Titel dort nicht gefunden. Nur ein Weg mit gleicher Adresse bei einem Geschwister
 *    ohne Verweis (beide offen) bleibt: ob die Seite die Folgen dieses Titels trägt, sagt dann keine Quelle.
 *
 * Nie der Haken des Geschwisters: Wer hier `undefined` bekommt, behält den Weg, wie er ist.
 */
export function wegVonAnderemTitel(
  url: string,
  eigeneVerweise: ReadonlySet<string>,
  eigeneStaffel: number | undefined,
  geschwister: readonly Geschwister[],
): FremderWeg | undefined {
  const pfadStaffel = staffelImPfad(url)
  if (pfadStaffel !== undefined && eigeneStaffel !== undefined && pfadStaffel !== eigeneStaffel) return 'staffel'
  const kern = seitenKern(url)
  if (istSammelKern(kern) || eigeneVerweise.has(kern)) return undefined
  return geschwister.some((g) => g.verweise.has(kern)) ? 'adresse' : undefined
}
