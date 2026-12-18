import type { Title } from '@shared/types.ts'
import { loadAllTitles, loadCartoons, loadSynonyme, type Dataset } from './data.ts'
import { nachKopfBild } from './kopf-bild-signal.ts'
import type { AppRoute } from './router.ts'

/**
 * Steht beim Laden ein Titel offen, den der Kern kennt, liegt das Panel über der Datenbank (am Handy über der ganzen Breite) und sein
 * Kopfbild ist das größte Bild: Die Datenbank-Dateien warten darauf (N-442). Ohne Panel, oder wenn das Panel selbst erst den Titel aus
 * diesen Dateien braucht (`useTitelNachladen`, direkt geöffneter Cartoon), laden sie sofort.
 */
export function kopfBildZuerst(route: AppRoute, voll: Dataset | undefined): boolean {
  return route.title !== undefined && !!voll?.titleById.has(route.title)
}

/** `titles.json` und `synonyme.json` (die Suche kennt die Synonyme erst danach); mit `kopfZuerst` erst nach dem Kopfbild. */
export function ladeDatenbankTitel(data: Dataset, kopfZuerst: boolean): Promise<Title[]> {
  return (kopfZuerst ? nachKopfBild() : Promise.resolve()).then(() => Promise.all([loadAllTitles(data), loadSynonyme()])).then(([alle]) => alle)
}

/** `cartoons.json`; mit `kopfZuerst` erst nach dem Kopfbild. */
export function ladeDatenbankCartoons(data: Dataset, kopfZuerst: boolean): Promise<Title[]> {
  return (kopfZuerst ? nachKopfBild() : Promise.resolve()).then(() => loadCartoons(data))
}
