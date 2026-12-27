import type { Vorschlag } from './meldungen.ts'
import { norm } from './titel-name-trifft.ts'

/** Wörter für eine Neufassung: ein eigenes Werk neben der alten Serie. */
const NEUFASSUNG = /reboot|remake|neuauflage|neuadaption|neuverfilmung/i
/** „… mit dem Titel »THE ONE PIECE« …“ */
const EIGENER_NAME = /(?:mit|unter) dem (?:Titel|Namen) »([^«]+)«/

/**
 * **Eine Neufassung mit eigenem Namen ist nicht die alte Serie** (27.12.2026): „Netflix enthüllt Termin des »One Piece«-Reboots“ (Anime2You 1080122) hing
 * am Titel von 1999, der Satz mit dem Tag nennt »THE ONE PIECE«, das Werk von 2027. Der Name aus dem Satz mit dem Tag gilt dann statt dem der Überschrift.
 * Liefert ihn nur, wenn die Meldung das Werk eine Neufassung nennt und beide Namen verschieden sind.
 */
export function nameDerNeufassung(v: Pick<Vorschlag, 'articleTitle' | 'dates'>, tag: string): string | undefined {
  const satz = v.dates?.find((d) => d.iso === tag)?.context ?? ''
  if (!NEUFASSUNG.test(`${v.articleTitle} ${satz}`)) return undefined
  const name = EIGENER_NAME.exec(satz)?.[1]
  const kopf = /»([^«]+)«/.exec(v.articleTitle)?.[1]
  return name && norm(name) !== norm(kopf ?? '') ? name : undefined
}
