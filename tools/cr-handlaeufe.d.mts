/** Ein Titel, der auf einen Handlauf wartet. */
export interface WartenderTitel {
  id: number
  titel: string
}
/** Quellen, deren Lauf nur aus Deutschland geht. */
export const HANDLAEUFE: string[]
/** Titel, die auf den Lauf warten, je Titel einmal. */
export function wartende(name: string, titles: object[], cr: { serien: object[] }, gefragt: { id: number }[]): WartenderTitel[]
/** Wie `wartende`, gelesen aus `wurzel`; `undefined`, wenn die Quelle kein Handlauf ist oder eine Datei fehlt. */
export function wartendeAus(name: string, wurzel: string): WartenderTitel[] | undefined
/** Text hinter der Meldung: wer wartet und welcher Befehl hilft. */
export function wartetText(name: string, titel: WartenderTitel[] | undefined): string
