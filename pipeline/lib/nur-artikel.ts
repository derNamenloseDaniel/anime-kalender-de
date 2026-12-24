/**
 * Wächter zum Feld `nurArtikel` in `data/dub-confirmed.yaml` (24.12.2026, Heidi bei RTL+: ein übernommener Artikel stand als „Von Hand geprüft“ da).
 * Entschieden wird überall am Feld, nie am Notiztext; hier steht nur, dass Feld und Notiz dasselbe sagen. Aufruf: `check:handbelege`.
 */
import type { DubCheck } from './dub-confirmed.ts'
import { NOTIZ_MARKE } from './synchro-beleg-auswahl.ts'

type Zeile = Pick<DubCheck, 'anilistId' | 'platform' | 'dub' | 'note' | 'nurArtikel'>

/** Sagt die Notiz selbst, dass das Ja aus einem Artikel stammt und die Seite des Anbieters ungelesen ist? */
const nenntNurArtikel = (note: string): boolean =>
  note.startsWith(NOTIZ_MARKE) || (/Aussage de[sr] Artikel/.test(note) && /nicht (?:geprüft|abgerufen)/.test(note))

/** Zeilen, bei denen Feld und Notiz auseinandergehen: Artikel ohne Feld, oder das Feld an einem Nein oder einer gelesenen Tonspur. */
export function artikelMarkeFehler(zeilen: readonly Zeile[]): string[] {
  return zeilen.flatMap((z) => {
    const note = z.note ?? ''
    const wer = `${z.anilistId} ${z.platform}`
    if (z.dub === true && !z.nurArtikel && nenntNurArtikel(note)) return [`${wer}: die Notiz zitiert nur einen Artikel, „nurArtikel: true“ fehlt`]
    if (z.nurArtikel && (z.dub !== true || /Tonspuren:/.test(note))) return [`${wer}: „nurArtikel“ gehört nur an ein Ja, das allein ein Artikel nennt`]
    return []
  })
}
