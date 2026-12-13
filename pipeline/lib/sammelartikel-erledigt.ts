import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from './util.ts'
import type { Vorschlag } from './sammelartikel-lauf.ts'

/**
 * **Ablage der entschiedenen Sammelartikel-Aussagen** (`data/sammelartikel-erledigt.json`, 12.12.2026): Der Vorschlagslauf kennt nur „offen/unklar“
 * (`offenOderUnklar`); hat ein Mensch eine Aussage entschieden, blieb sie sieben Tage lang in der Zahl der Wochenwache (47 gemeldet, 43 schon
 * durch PR 6582 entschieden). Die Ablage führt je Aussage-Kennung (`aussageId`) das Ergebnis und den Beleg; der Lauf setzt `offenOderUnklar`
 * für abgelegte Aussagen auf `false`, die Wochenwache liest nur dieses Feld.
 */
export type ErledigtErgebnis = 'uebernommen' | 'verworfen' | 'unklar'
export const ERLEDIGT_ERGEBNISSE: readonly ErledigtErgebnis[] = ['uebernommen', 'verworfen', 'unklar']
export const ERLEDIGT_DATEI = 'data/sammelartikel-erledigt.json'

export interface Erledigt {
  /** Kennung der Aussage (`aussageId` in `sammelartikel-lauf.ts`): Artikel-Adresse, Titel, Zusatz, Art, Anbieter. */
  id: string
  ergebnis: ErledigtErgebnis
  /** PR oder Doku-Abschnitt, in dem die Entscheidung mit ihrem Beleg steht. */
  beleg: string
  /** Tag der Entscheidung (JJJJ-MM-TT): Ändert sich die Aussage danach (`geaendert`), gilt die Entscheidung nicht mehr. */
  am: string
}

/** Die Ablage; fehlt die Datei, ist nichts abgelegt. Einträge ohne Kennung, Beleg oder bekanntes Ergebnis zählen nicht. */
export function ladeErledigt(wurzel: string = ROOT): Erledigt[] {
  const pfad = resolve(wurzel, ERLEDIGT_DATEI)
  if (!existsSync(pfad)) return []
  const roh = JSON.parse(readFileSync(pfad, 'utf8')) as { eintraege?: Partial<Erledigt>[] }
  return (roh.eintraege ?? []).filter((e): e is Erledigt => Boolean(e.id && e.beleg && e.am && e.ergebnis && ERLEDIGT_ERGEBNISSE.includes(e.ergebnis)))
}

/** Wirkt die Ablage auf diesen Vorschlag? Nur wenn die Aussage seit der Entscheidung nicht geändert wurde. */
export function istErledigt(v: Pick<Vorschlag, 'id' | 'geaendert'>, ablage: Erledigt[]): boolean {
  const e = ablage.find((x) => x.id === v.id)
  return Boolean(e) && !(v.geaendert && v.geaendert > e!.am)
}

/** Abgelegte Vorschläge zählen nicht mehr als offen/unklar. Alles andere bleibt dasselbe Objekt. */
export function wendeErledigtAn(liste: Vorschlag[], ablage: Erledigt[]): Vorschlag[] {
  return liste.map((v) => (v.offenOderUnklar && istErledigt(v, ablage) ? { ...v, offenOderUnklar: false } : v))
}
