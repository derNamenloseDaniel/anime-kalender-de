import type { Title } from '@shared/types.ts'
import { istOhneBelegteSynchro } from './titel-sortierung.ts'

/** Alle Titel, die die Datenbank gerade führt — vor dem Filter. */
export function titelQuelle(kern: Title[], alle: Title[] | undefined, ohneSynchro: Title[] | undefined, zeigeOhne: boolean, cartoons: Title[] | undefined): Title[] {
  const basis = (alle ?? kern).filter((t) => zeigeOhne || !istOhneBelegteSynchro(t))
  /* Eine Kennung steht nur einmal in der Liste: doppelte Schlüssel ließen Kacheln beim Filtern als Geister im Raster stehen (Beerus, Fool Night). */
  const bekannt = new Set(basis.map((t) => t.id))
  const mitOhne = zeigeOhne && ohneSynchro ? [...basis, ...ohneSynchro.filter((t) => !bekannt.has(t.id))] : basis
  return cartoons ? [...mitOhne, ...cartoons.filter((t) => !bekannt.has(t.id))] : mitOhne
}

/**
 * Die Quelle bleibt dieselbe Liste, wenn sich nur die Titelobjekte ändern, nicht aber die Kennungsfolge (N-614): Die Kachel-Datei trägt dieselben Titel in derselben
 * Reihenfolge wie `titles.json` und alles, was Liste, Filter und Suche lesen (`shared/datenbank-kacheln.ts`); eine neue Listenidentität rechnete die ganze Ansicht
 * ein zweites Mal. Ausnahme: Steht eine Suche, rechnet die volle Liste neu, denn mit ihr kommen die Synonyme, die die Suche vorher nicht kannte.
 */
export function stabileQuelle(alt: Title[] | undefined, neu: Title[], suchtGerade: boolean): Title[] {
  if (!alt || alt === neu || suchtGerade || alt.length !== neu.length) return neu
  for (let i = 0; i < neu.length; i++) if (alt[i]!.id !== neu[i]!.id) return neu
  return alt
}
