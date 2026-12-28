/**
 * **Eine wieder freie Staffel muss ihre Sperre aufheben können, auch wenn die Meldung wortgleich ist** (27.12.2026).
 *
 * `neueBelegBloecke()` vergleicht ohne `checkedAt` und verwirft, was schon dasteht. Ist eine Prime-Staffel erst deutsch, dann gesperrt
 * (`staffelseiteGesperrt`) und danach wieder deutsch, gleicht die dritte Meldung oft der ersten: Sie fiele weg, und die Sperre bliebe das
 * jüngste Wort. An Seiten mit einer Sperre rückt deshalb das Datum des gleichen Belegs vor (wie `erneuereNeinDatum`); eine erneute Sperre
 * ebenso. Seiten ohne Sperre bleiben unberührt.
 */
import { adressKern, belegSchluessel } from './dub-confirmed.ts'
import { anfaenge, ersetzeDatum, lies } from './nein-datum-erneuern.ts'

type Block = { start: number; zeilen: string[] }

const MARKE = 'staffelseiteGesperrt: true'

const bloeckeVon = (zeilen: string[]): Block[] => {
  const von = anfaenge(zeilen)
  return von.map((start, n) => ({ start, zeilen: zeilen.slice(start, von[n + 1] ?? zeilen.length) }))
}

/** „Titel|Adresse“ eines Blocks aus seinem Text; ohne beides leer. YAML liest nur, was danach infrage kommt (die Datei hat rund 9000 Blöcke). */
function seiteVon(b: Block): string {
  const id = /^- anilistId: (-?\d+)/.exec(b.zeilen[0] ?? '')?.[1]
  const url = b.zeilen.map((z) => /^\s+url: ['"]?(\S+?)['"]?$/.exec(z)?.[1]).find(Boolean)
  return id && url ? `${id}|${adressKern(url)}` : ''
}

const tag = (b: Record<string, unknown>): string => String(b.checkedAt ?? '').slice(0, 10)

/** Gibt den Text mit den vorgerückten Daten und ihre Zahl zurück. `zeilen` sind die neu erzeugten Belege. */
export function erneuereStaffelseiten(alt: string, zeilen: string[]): { text: string; erneuert: number } {
  if (!alt.includes(MARKE)) return { text: alt, erneuert: 0 }
  const text = alt.split('\n')
  const bestand = bloeckeVon(text)
  const gesperrt = new Set(bestand.filter((b) => b.zeilen.some((z) => z.trim() === MARKE)).map(seiteVon).filter(Boolean))
  const neu = new Map<string, string>()
  for (const b of bloeckeVon(zeilen).filter((x) => gesperrt.has(seiteVon(x)))) {
    const beleg = lies(b.zeilen)
    if (beleg && tag(beleg) > (neu.get(belegSchluessel(beleg)) ?? '')) neu.set(belegSchluessel(beleg), tag(beleg))
  }
  if (!neu.size) return { text: alt, erneuert: 0 }
  let erneuert = 0
  for (const b of bestand.filter((x) => gesperrt.has(seiteVon(x)))) {
    const beleg = lies(b.zeilen)
    const datum = beleg ? neu.get(belegSchluessel(beleg)) : undefined
    if (!beleg || !datum || datum <= tag(beleg)) continue
    text.splice(b.start, b.zeilen.length, ...ersetzeDatum(b.zeilen, datum))
    erneuert++
  }
  return { text: text.join('\n'), erneuert }
}
