/**
 * **Was die Joyn-Pille über die abrufbaren Folgen sagt** (22.09.2026).
 *
 * Die Fenster sind aus den ProSieben-MAXX-Terminen gerechnet; „≈“ steht nur bei einem geschätzten offenen Fenster
 * (Daniel, 26.11.2026: MAXX → Joyn nach der Sendung ist bestätigt). Die Ablaufwarnung nennt das errechnete Ende ohne „≈“:
 * Sendetag + 29 um 23:59 stimmt mit der Joyn-Seite überein (Yaiba, 01.12. und 04.12.2026).
 * Gerechnet wird beim Anzeigen: Bei Dragon Ball Super kamen täglich zwei Folgen dazu und zwei fielen
 * heraus, der Datensatz ist bis zu einem Tag alt.
 */
import type { FolgenFenster } from '@shared/types.ts'
import { diffDays } from '@shared/time.ts'
import { jetztBerlin } from './toggo.ts'

/** Folgennummern als Bereiche: „126–127, 130“. */
function bereichsText(nrs: number[]): string {
  const bereiche: [number, number][] = []
  for (const nr of [...nrs].sort((a, b) => a - b)) {
    const l = bereiche[bereiche.length - 1]
    if (l && nr === l[1] + 1) l[1] = nr
    else bereiche.push([nr, nr])
  }
  return bereiche.map(([a, b]) => (a === b ? a : `${a}–${b}`)).join(', ')
}

/** „≈ Fg. 126–127 · Fg. 128 ab 17:05", „Fg. 130 ab 23.09." — `undefined` ohne bekanntes Fenster. */
export function joynAngabe(fenster: FolgenFenster[] | undefined, jetzt = jetztBerlin()): string | undefined {
  if (!fenster?.length) return undefined
  const offeneFenster = fenster.filter((f) => f.ab <= jetzt && jetzt < f.ende)
  const bereiche = bereichsText(offeneFenster.map((f) => f.nr))
  const naechste = fenster.filter((f) => f.ab > jetzt).sort((a, b) => a.ab.localeCompare(b.ab))[0]
  const wann = naechste
    ? naechste.ab.slice(0, 10) === jetzt.slice(0, 10)
      ? naechste.ab.slice(11, 16)
      : `${naechste.ab.slice(8, 10)}.${naechste.ab.slice(5, 7)}.`
    : undefined
  const teile = [
    bereiche ? `${offeneFenster.some((f) => f.geschaetzt) ? '≈ ' : ''}Fg. ${bereiche}` : undefined,
    naechste ? `Fg. ${naechste.nr} ab ${wann}` : undefined,
  ].filter(Boolean)
  return teile.length ? teile.join(' · ') : undefined
}

/** Ab so vielen Tagen vor dem Ende warnt das Panel (Joyn zeigt „Noch 7 Tage“ selbst, Yaiba-Seite 01.12.2026). */
export const JOYN_WARNUNG_TAGE = 7

/** Relativer Tag hinter dem Datum: 1 → „ (morgen)“, 2 → „ (übermorgen)“, sonst nichts. */
const naheTag = (tage: number): string => (tage === 1 ? ' (morgen)' : tage === 2 ? ' (übermorgen)' : '')

/**
 * **Welche Folgen als Nächste bei Joyn herausfallen** — die offenen Folgen mit dem frühesten Endtag, wenn der innerhalb von
 * `JOYN_WARNUNG_TAGE` liegt. Gerechnet beim Anzeigen gegen `jetzt`, nie im Bau (abgelaufene Folgen fallen ohne neuen Lauf heraus).
 * Fenster mit `geschaetzt` zählen nicht: ihr Ende ist nur eine obere Grenze. `bis` ist der Tag („04.12.“), am Endtag selbst „heute 17:30“,
 * die zwei Tage davor mit „(morgen)“/„(übermorgen)“ (Daniel, 16.12.2026).
 */
export function joynAblauf(fenster: FolgenFenster[] | undefined, jetzt = jetztBerlin()): { bereich: string; bis: string; mehrere: boolean } | undefined {
  const offen = (fenster ?? []).filter((f) => !f.geschaetzt && f.ab <= jetzt && jetzt < f.ende)
  if (!offen.length) return undefined
  const tag = offen.map((f) => f.ende.slice(0, 10)).sort()[0]
  const grenze = new Date(Date.parse(`${jetzt.slice(0, 10)}T12:00:00Z`) + JOYN_WARNUNG_TAGE * 86_400_000).toISOString().slice(0, 10)
  if (tag > grenze) return undefined
  const dran = offen.filter((f) => f.ende.slice(0, 10) === tag)
  const bis = tag === jetzt.slice(0, 10) ? `heute ${dran[0].ende.slice(11, 16)}` : `${tag.slice(8, 10)}.${tag.slice(5, 7)}.${naheTag(diffDays(jetzt.slice(0, 10), tag))}`
  return { bereich: bereichsText(dran.map((f) => f.nr)), bis, mehrere: dran.length > 1 }
}
