/**
 * **Die Staffel einer Streaming-Zeile** (N155, 27.12.2026): „»Goblin Slayer« – Staffel 2 Episoden: 12 (komplett)“ und „Die zweite Staffel von »The Ramparts of Ice«
 * umfasst insgesamt 13 Episoden“. Der Bestand führt beide Staffeln als eigene Titel, die Übernahme fand nur den ohne Zahl und verwarf die Zeile als `ohneTeil`.
 *
 * Gesucht wird mit `discTitel` in der Reihe, wie bei den Discs. Anbieter zählen Staffeln aber oft selbst (Shaman King „Staffel 4“ bei aniverse sind die Folgen
 * 49 bis 64 einer Serie). Darum gilt ein Treffer nur, wenn auch die Folgenzahl der Zeile genau die des Titels ist (`folgenGleich`); ohne Folgenzahl kein Titel.
 */
import type { Title } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import type { DiscZeile } from './anime2you-disc-zeile.ts'
import { teilZahlen } from './anime2you-teil.ts'

type Zeile = Pick<GespeicherterVorschlag, 'titel' | 'zitat' | 'plattform'>

const KEIN_STREAM = new Set(['disc', 'tv', 'kino', 'unbekannt'])
/** Ein Abschnitt einer Staffel ist nicht die Staffel. */
const ABSCHNITT = /\b(?:part|cour|teil)\b/i
/** Hinter dem Titel: „ – Staffel 2“, aber nicht „ – Staffel 2 und 3“ oder „ – Staffel 2–4“. */
const DAHINTER = /^\s*[–-]\s*Staffel\s0?\d{1,2}(?!\d|\s*(?:bis|und|&|,|\/|[–-])\s*\d)/i
/** Vor dem Titel: „Die zweite Staffel von “, „2. Staffel von “, aber nicht „ersten und zweiten Staffel von “. */
const DAVOR = /(?<!(?:und|bis|oder|&|,)\s)(?<!\d)(?:\d{1,2}\.|\b(?:zweite|dritte|vierte|fünfte|sechste|siebte|achte)[nr]?)\s+Staffel\s+von\s+$/i

/** Steht die Staffel im Zitat an diesem Titel? In einem Satz über zwei Werke gehört sie sonst dem anderen. */
function staffelAmTitel(kopf: string, zitat: string): boolean {
  const such = `»${kopf}«`
  for (let i = zitat.indexOf(such); i >= 0; i = zitat.indexOf(such, i + such.length)) {
    if (DAHINTER.test(zitat.slice(i + such.length)) || DAVOR.test(zitat.slice(0, i))) return true
  }
  return false
}

/** Werk und Staffel einer Streaming-Zeile ab Staffel 2; `undefined`, wenn das Zitat mehrere Staffeln, einen Part oder die Staffel eines anderen Titels nennt. */
export function streamStaffel(v: Zeile): DiscZeile | undefined {
  if (!v.plattform || KEIN_STREAM.has(v.plattform) || ABSCHNITT.test(`${v.titel} ${v.zitat}`)) return undefined
  const zahlen = new Set(teilZahlen(`${v.titel} ${v.zitat}`))
  const [staffel] = zahlen
  const kopf = v.titel.replace(/\s+[–-]\s+Staffel\s\d{1,2}$/i, '').trim()
  if (zahlen.size !== 1 || staffel! < 2 || !kopf || !staffelAmTitel(kopf, v.zitat)) return undefined
  return { name: v.titel, kopf, staffel: staffel! }
}

/** Nennt die Zeile genau die Folgenzahl des Titels („12“, „12 (komplett)“)? Fehlt eine der beiden, ist die Staffelzählung des Anbieters nicht belegt. */
export const folgenGleich = (v: Pick<GespeicherterVorschlag, 'folgen'>, t: Title): boolean => {
  const n = /^(\d+)(?: \(komplett\))?$/.exec(v.folgen ?? '')?.[1]
  return n !== undefined && t.episodes === Number(n)
}
