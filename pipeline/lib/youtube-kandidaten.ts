/**
 * Die Kandidaten des YouTube-Sammlers (`pipeline/check-youtube.mjs`).
 *
 * Zwei Kreise: erstens die YouTube-Wege aus `public/data/titles.json` ohne
 * Sprachangabe (`dub === undefined`), zweitens die Handwege aus
 * `data/watch-links.yaml` und `data/verweise-von-hand.yaml`, für die es noch
 * keinen Befund gibt. Handwege stehen in titles.json nie ohne Befund (der Bau
 * nimmt einen YouTube-Weg nur mit Befund an), also holte der Sammler ihren
 * Befund nie. Der Befund bleibt Kanal und Tonangabe aus dem Abruf; hier wird
 * nur gewählt, wen der Abruf betrifft.
 */

export interface KandidatTitel {
  id: number
  titleDe?: string
  titleEn?: string
  titleRomaji?: string
  streams?: { platform?: string; url?: string; dub?: boolean }[]
}

export interface HandWeg {
  id: number
  url: string
}

export interface Kandidat {
  id: number
  titel: string
  url: string
}

export function youtubeKandidaten(
  titel: readonly KandidatTitel[],
  hand: readonly HandWeg[],
  bestand: Readonly<Record<string, unknown>>,
): Kandidat[] {
  const offen: Kandidat[] = []
  const gesehen = new Set<string>()
  for (const t of titel) {
    for (const s of t.streams ?? []) {
      if (s.platform !== 'youtube' || s.dub !== undefined || !s.url) continue
      offen.push({ id: t.id, titel: t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id), url: s.url })
      gesehen.add(s.url)
    }
  }
  const namen = new Map(titel.map((t) => [t.id, t.titleDe ?? t.titleEn ?? t.titleRomaji] as const))
  for (const h of hand) {
    if (!h.id || gesehen.has(h.url) || h.url in bestand) continue
    gesehen.add(h.url)
    offen.push({ id: h.id, titel: namen.get(h.id) ?? String(h.id), url: h.url })
  }
  return offen
}
