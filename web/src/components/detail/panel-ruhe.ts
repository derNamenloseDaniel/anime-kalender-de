import { useEffect, useState } from 'react'
import type { Title } from '@shared/types.ts'
import { ohneStreamingWeg } from '@shared/ohne-weg.ts'
import { loadNews, loadSynopsis } from '../../lib/data.ts'
import { loadDiscAusgaben, loadGeschichte, loadKinoZuletzt } from '../../lib/data-panel.ts'
import { holeVerzeichnis } from './folgen-bereich.tsx'
import { loadOhneWeg } from './ohne-weg.ts'

/** Hängt eine der Dateien, stehen nach dieser Zeit trotzdem alle Abschnitte da (sie rücken dann, wenn sie noch kommt). */
export const RUHE_FRIST_MS = 3000

/** Was im Panel schon feststeht: nichts, der Antwortkasten, oder auch Handlung und Neuigkeiten. */
export type Ruhe = 'offen' | 'kasten' | 'alles'

/** Die Dateien, die den Antwortkasten wachsen lassen (Disc, Folgenkarte, Zeilen darunter), und die für Handlung und Neuigkeiten. Alle fragt das Panel ohnehin ab. */
export interface RuheAbrufe {
  kasten: () => Promise<unknown>[]
  darunter: () => Promise<unknown>[]
}

/** Meldet die Stufen der Reihe nach; `darunter` zählt erst nach dem Kasten. Ein gescheiterter Abruf zählt als fertig. Gibt die Aufräumfunktion zurück. */
export function warteAufRuhe(a: RuheAbrufe, melde: (r: Ruhe) => void): () => void {
  let fertig = false
  const auf = (r: Ruhe): void => {
    if (fertig) return
    fertig = r === 'alles'
    melde(r)
  }
  const uhr = setTimeout(() => auf('alles'), RUHE_FRIST_MS)
  const kasten = Promise.allSettled(a.kasten())
  void kasten.then(() => auf('kasten'))
  void Promise.allSettled([kasten, ...a.darunter()]).then(() => {
    clearTimeout(uhr)
    auf('alles')
  })
  return () => {
    fertig = true
    clearTimeout(uhr)
  }
}

/**
 * **Ein Abschnitt erscheint erst, wenn über ihm nichts mehr dazukommt.** Handlung, Neuigkeiten, Disc-Ausgaben und Folgenliste kommen aus eigenen Dateien;
 * jede schob beim Eintreffen die schon sichtbaren Abschnitte darunter weg (CLS bis 0,12 je Titel, 25.12.2026). Bis dahin sind sie unsichtbar, aber an ihrem Platz;
 * die Abrufe selbst ändern sich nicht. `kino`: der Kasten fragt nach dem letzten Kinostart.
 */
export function usePanelRuhe(title: Title, kino: boolean): Ruhe {
  const [stand, setStand] = useState<{ id: number; ruhe: Ruhe }>({ id: title.id, ruhe: 'offen' })
  const { id } = title
  const ohneWeg = ohneStreamingWeg(title)
  /* Mit der Handlung kommen die Kauf- und Leihwege in den Kasten (`film-wege.ts`). */
  const film = Boolean(title.westlich) && title.format === 'MOVIE'
  useEffect(
    () =>
      warteAufRuhe(
        {
          kasten: () => [loadDiscAusgaben(id), holeVerzeichnis(), ...(kino ? [loadKinoZuletzt(id)] : []), ...(ohneWeg ? [loadOhneWeg(id)] : []), ...(film ? [loadSynopsis(id)] : [])],
          darunter: () => [loadSynopsis(id), loadNews(), loadGeschichte(id)],
        },
        /* Startet der Effekt im selben Titel neu (`kino`, `ohneWeg`), meldet er wieder „kasten“: Gezeigtes bleibt stehen. */
        (ruhe) => setStand((alt) => (alt.id === id && alt.ruhe === 'alles' ? alt : { id, ruhe })),
      ),
    [id, kino, ohneWeg, film],
  )
  return stand.id === id ? stand.ruhe : 'offen'
}

/** Hülle eines Abschnitts: ohne eigene Fläche (`contents`), unsichtbar bis zur Stufe. */
export const ruheKlasse = (ruhe: Ruhe, ab: Exclude<Ruhe, 'offen'>): string => (ruhe === 'alles' || ruhe === ab ? 'contents' : 'invisible contents')
