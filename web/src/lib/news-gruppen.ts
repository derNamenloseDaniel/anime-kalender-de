import type { NewsArt, NewsEintrag, NewsMeldung } from '@shared/types.ts'

/** Wonach die News-Seite Pillen und Filter bildet: die Art, dazu der neue Anbieter getrennt von „Neu auf Deutsch". */
export type NewsGruppe = NewsArt | 'neuBei'

export const gruppeVon = (m: Pick<NewsMeldung, 'art' | 'weiterer'>): NewsGruppe => (m.art === 'neu' && m.weiterer ? 'neuBei' : m.art)

export const artDerGruppe = (g: NewsGruppe): NewsArt => (g === 'neuBei' ? 'neu' : g)

/** Ab so vielen „Neu bei …"-Einträgen an einem Tag werden sie unter einer Zeile eingeklappt (Joyn-Katalog: 20 bis 26 Einträge je Tag, 06.10.2026). */
export const GLEICHMELDER_AB = 4

/** Ein Eintrag, dessen Meldungen alle nur sagen „jetzt auch bei einem weiteren Anbieter". */
const istGleichmelder = (e: NewsEintrag): boolean => e.meldungen.length > 0 && e.meldungen.every((m) => gruppeVon(m) === 'neuBei')

/**
 * Trennt die Einträge eines Tages in die, die man liest, und die gleichförmigen „Neu bei …"-Meldungen.
 * Bleiben es weniger als `GLEICHMELDER_AB`, bleibt alles beisammen — eine Sammelzeile für zwei Einträge wäre mehr Bedienung als Gewinn.
 */
export function teileGleichmelder(liste: NewsEintrag[]): { normal: NewsEintrag[]; gleich: NewsEintrag[] } {
  const gleich = liste.filter(istGleichmelder)
  return gleich.length >= GLEICHMELDER_AB ? { normal: liste.filter((e) => !istGleichmelder(e)), gleich } : { normal: liste, gleich: [] }
}

/** Wie viele Tage „Ältere News" je Klick zurückgeht. */
export const AELTERE_SCHRITT_TAGE = 14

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
