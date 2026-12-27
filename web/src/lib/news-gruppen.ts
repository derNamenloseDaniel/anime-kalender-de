import type { NewsArt, NewsMeldung } from '@shared/types.ts'

/** Wonach die News-Seite Pillen und Filter bildet: die Art, dazu der neue Anbieter getrennt von „Neu auf Deutsch". */
export type NewsGruppe = NewsArt | 'neuBei'

export const gruppeVon = (m: Pick<NewsMeldung, 'art' | 'weiterer'>): NewsGruppe => (m.art === 'neu' && m.weiterer ? 'neuBei' : m.art)

export const artDerGruppe = (g: NewsGruppe): NewsArt => (g === 'neuBei' ? 'neu' : g)

/**
 * Die Reihenfolge ist **fest**, nicht nach Häufigkeit — sonst springen die
 * Chips von Tag zu Tag an eine andere Stelle, und das Auge findet nichts
 * wieder. Sie ist zugleich die Rangfolge: Was hier vorn steht, formuliert die
 * Satzzeile der Übersicht.
 */
export const ARTEN = ['neu', 'neuBei', 'angekuendigt', 'nachgetragen', 'verspaetet', 'nachgereicht', 'rhythmus', 'takt', 'offiziell', 'aktion', 'kino', 'disc', 'folgen'] as const satisfies readonly NewsGruppe[]

/* Fehlt eine `NewsGruppe` in `ARTEN`, ist diese Zuweisung ein Typfehler (sonst ohne Chip und mit Rang -1). */
const _artenVollstaendig: Exclude<NewsGruppe, (typeof ARTEN)[number]> extends never ? true : never = true
void _artenVollstaendig

/** Wie viele Tage „Ältere News" je Klick zurückgeht. */
export const AELTERE_SCHRITT_TAGE = 14
