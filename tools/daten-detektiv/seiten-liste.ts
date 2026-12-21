/** Die Regeln des Seiten-Detektivs in einer Liste (`tools/seiten-detektiv.ts`, der volle Daten-Detektiv `tools/daten-detektiv.ts`). Neue Invariante: hier eintragen. */
import type { Bestand } from './laden.ts'
import type { Regel } from './regel.ts'
import { aboWegOhneBeleg, alleFolgenOhneGesehenBis, erstausgabeAmSelbenTag, katalogBelegWirktNicht, wegIstSuchadresse } from './regeln-seite.ts'
import { reiterGegenKasten } from './regeln-seite-reiter.ts'

/** Kennungen, die nur messen (Bestandsliste, kein Urteil): sie stehen im Sammel-Issue, lösen aber keine Meldung aus. */
export const MESSUNG = new Set(['DD-30'])

export const regelnSeite = (b: Bestand): Regel[] => [alleFolgenOhneGesehenBis(b), reiterGegenKasten(b), wegIstSuchadresse(b), aboWegOhneBeleg(b), katalogBelegWirktNicht(b), erstausgabeAmSelbenTag(b)]
