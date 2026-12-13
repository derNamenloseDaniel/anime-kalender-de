// Bereich „Berichte“ (Daniel, 13.12.2026): je `*.md` in daniel-zum-abarbeiten/berichte/zum-lesen/ ein Knopf „↗ <erste #-Überschrift>“,
// Neuestes zuerst (Dateiname absteigend, Dateien beginnen mit JJJJ-MM-TT). Fehlt der Ordner oder ist er leer, entfällt der Bereich.
export const BERICHTE_ORDNER = 'C:/code/ai/anime-kalender-de/daniel-zum-abarbeiten/berichte/zum-lesen'

export type Bericht = { titel: string; pfad: string }
type Dateien = { list: (p: string) => Promise<{ name: string; kind: string }[]>; read: (p: string) => Promise<string> }

// Erste Überschrift der Ebene 1; ohne sie der Dateiname ohne `.md`.
export function berichtTitel(text: string, dateiname: string): string {
  for (const zeile of text.split(/\r?\n/)) {
    if (zeile.startsWith('# ')) {
      const t = zeile.slice(2).trim()
      if (t) return t
    }
  }
  return dateiname.replace(/\.md$/i, '')
}

export async function ladeBerichte(d: Dateien, ordner: string = BERICHTE_ORDNER): Promise<Bericht[]> {
  const eintraege = await d.list(ordner).catch(() => [])
  const namen = eintraege.filter(e => e.kind === 'file' && /\.md$/i.test(e.name)).map(e => e.name).sort().reverse()
  return Promise.all(
    namen.map(async name => {
      const pfad = `${ordner}/${name}`
      const text = await d.read(pfad).catch(() => '')
      return { titel: berichtTitel(text, name), pfad }
    }),
  )
}
