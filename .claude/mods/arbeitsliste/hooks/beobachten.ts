// Bereich „Beobachten“ (Daniel, 13.12.2026): je `*.md` in daniel-zum-abarbeiten/beobachten/ (außer README.md) ein Knopf „↗ <erste #-Überschrift>“,
// Dateiname aufsteigend. Fehlt der Ordner oder steht dort nur die README, entfällt der Bereich. Titel wie bei den Berichten (berichte.ts).
import { berichtTitel } from './berichte'

export const BEOBACHTEN_ORDNER = 'C:/code/ai/anime-kalender-de/daniel-zum-abarbeiten/beobachten'

export type Beobachtung = { titel: string; pfad: string }
type Dateien = { list: (p: string) => Promise<{ name: string; kind: string }[]>; read: (p: string) => Promise<string> }

export async function ladeBeobachten(d: Dateien, ordner: string = BEOBACHTEN_ORDNER): Promise<Beobachtung[]> {
  const eintraege = await d.list(ordner).catch(() => [])
  const namen = eintraege.filter(e => e.kind === 'file' && /\.md$/i.test(e.name) && !/^readme\.md$/i.test(e.name)).map(e => e.name).sort()
  return Promise.all(
    namen.map(async name => {
      const pfad = `${ordner}/${name}`
      const text = await d.read(pfad).catch(() => '')
      return { titel: berichtTitel(text, name), pfad }
    }),
  )
}
