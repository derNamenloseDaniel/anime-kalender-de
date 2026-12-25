import type { Title } from '@shared/types.ts'
import { kopfGiltHeute } from '@shared/datenbank-kopf.ts'
import { loadAllTitles, loadCartoons, loadDatenbankKopfStart, loadSynonyme, type DatenbankStart, type Dataset } from './data.ts'
import { istVorgabe } from './datenbank-kopf-start.ts'
import { ecchiZeigen } from './ecchi.ts'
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

/**
 * Plant die großen Dateien bei offenem Panel: nach den Bildern der Liste, solange `liste` (die erste Seite aus der Kopfdatei) kommt. Kommt keine (andere Sortierung,
 * Suche, veraltete Kopfdatei), gibt es keine Bilder, auf die zu warten wäre: Dann geht es sofort los. Vorher verstrich die ganze Frist von `plane` (6 s), die Liste
 * kam nach der Ladefrist des Platzhalters (8 s), und der inzwischen gezeigte Fuß sprang (CLS 0,27). Hängt die Kopfdatei, bleibt es bei der Frist von `plane`.
 */
export function planeNachListe(liste: Promise<unknown> | undefined, los: () => void, plane: (los: () => void) => () => void): () => void {
  let fertig = false
  const einmal = (): void => {
    if (fertig) return
    fertig = true
    los()
  }
  const abbau = plane(einmal)
  void (liste ?? Promise.resolve()).then((k) => {
    if (k || fertig) return
    abbau()
    einmal()
  })
  return () => {
    fertig = true
    abbau()
  }
}

/** Die beiden Schalter der Datenbank, die ihre Vorgabe mitbestimmen (wie `DbSchalterLage` in `start-daten.ts`). */
interface KopfListeSchalter {
  grouped: boolean
  zeigeOhneSynchro: boolean
}

/**
 * Ob hinter dem offenen Panel die erste Seite der Liste aus der Kopfdatei stehen darf (N-640): Das Panel kennt seinen Titel (`kopfZuerst`), und die Liste
 * ist die Vorgabe, die `datenbank-kopf.json` trägt. Sonst steht die Liste erst mit `titles.json`. Die Liste hinter dem Panel ist es, die vorher am Bild
 * der Seite hing: Ihre Kachelbilder gibt es erst, wenn `titles.json`, Synonyme und Cartoons (zusammen rund 1,3 MB gzip) da sind.
 */
export function kopfListeMoeglich(route: AppRoute, kopfZuerst: boolean, s: KopfListeSchalter): boolean {
  return kopfZuerst && istVorgabe({ view: route.view, filters: route.filters, sort: route.sort, grouped: s.grouped, zeigeOhneSynchro: s.zeigeOhneSynchro, ecchiZeigen: ecchiZeigen() })
}

/**
 * Die Kopfdatei (rund 30 KB gzip) nach dem Kopfbild des Panels. Gilt sie heute nicht (`kopfGiltHeute`) oder scheitert der Abruf, kommt nichts:
 * Die Liste wartet dann auf `titles.json` wie vorher.
 */
export function ladeKopfListe(heute: string, lade: () => Promise<DatenbankStart> = loadDatenbankKopfStart): Promise<DatenbankStart | undefined> {
  return nachKopfBild()
    .then(lade)
    .then((k) => (kopfGiltHeute(k, heute) ? k : undefined), () => undefined)
}
