/**
 * Seiten-Detektiv DD-59 (23.12.2026): Der Weg nennt weniger deutsche Folgen, als eine Vollmeldung belegt. Anlass Durarara!! bei ADN: „Deutsch Fg. 12“ an der
 * Pille, obwohl die Meldung „Folgen 1–24 mit deutschem Ton“ sagt. Liest die Zeilen aus `data/dub-confirmed.yaml` selbst, nicht das verschmolzene Ergebnis,
 * das den Fehler enthielt. Ein Nein derselben Seite vom selben Tag oder später geht vor.
 * Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-vollmeldung.md`.
 */
import { adressKern } from '../../shared/adresse-kern.ts'
import { anbieterName, type PlatformId, type StreamLink } from '../../shared/types.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

/** Eine Zeile der Handbelege, wie sie in der Datei steht. */
export interface BelegZeile { anilistId: number; platform: PlatformId; url?: string; dub?: boolean; dubRanges?: { from: number; to: number; dub: boolean }[]; checkedAt?: string; note?: string }

const VOLL = /^Folgen 1–(\d+) mit deutschem Ton(?: —|$)/

const schluessel = (id: number, platform: string, url: string | undefined): string => `${id}|${platform}|${adressKern(url)}`

/** Je Seite die jüngste Vollmeldung, die kein Nein vom selben Tag oder später neben sich hat. */
function vollmeldungen(zeilen: BelegZeile[]): Map<string, number> {
  const neinAm = new Map<string, string>()
  const voll = new Map<string, { am: string; bis: number }>()
  for (const z of zeilen) {
    const k = schluessel(z.anilistId, z.platform, z.url)
    const am = String(z.checkedAt ?? '')
    if (z.dub === false || z.dubRanges?.some((r) => !r.dub)) {
      if (am > (neinAm.get(k) ?? '')) neinAm.set(k, am)
      continue
    }
    const bis = z.dub === true && !z.dubRanges?.length ? VOLL.exec(z.note ?? '')?.[1] : undefined
    if (bis && am >= (voll.get(k)?.am ?? '')) voll.set(k, { am, bis: Number(bis) })
  }
  return new Map([...voll].filter(([k, v]) => v.am > (neinAm.get(k) ?? '')).map(([k, v]) => [k, v.bis]))
}

const deutscheFolgen = (s: StreamLink): number => (s.dubRanges ?? []).filter((r) => r.dub).reduce((n, r) => n + r.to - r.from + 1, 0)

export function wegUnterVollmeldung(b: Bestand): Regel {
  const voll = vollmeldungen(b.belegZeilen ?? [])
  let geprueft = 0
  const treffer: Treffer[] = []
  for (const t of b.titles) {
    for (const s of t.streams ?? []) {
      const bis = voll.get(schluessel(t.id, s.platform, s.url))
      if (!bis || !s.dubRanges?.length) continue
      geprueft++
      const zahl = deutscheFolgen(s)
      if (zahl < bis) treffer.push({ schluessel: `${t.id}|${s.platform}`, text: `${t.titleDe ?? t.titleEn}, ${anbieterName(s.platform)}: ${zahl} deutsche Folgen am Weg, die Meldung belegt ${bis}` })
    }
  }
  return regel('DD-59', 'Weg nennt weniger deutsche Folgen als belegt', 'Besucher sieht „Deutsch Fg. 12“, obwohl alle Folgen deutsch sind', geprueft, treffer)
}
