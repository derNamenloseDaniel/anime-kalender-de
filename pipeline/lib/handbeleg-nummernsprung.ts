/**
 * Nummernsprung in Netflix' Zählung (N-808, Anlass Black Clover 97940): Netflix beziffert die Folgen 1–171, die Serie hat 170, weil Nummer 103 fehlt
 * (`data/anbieter-staffeln.json`, Adresse 80238012: 51 + 51 + 52 + 16 mit ersten Nummern 1, 52, 104, 156). Ein Handbeleg, der seine Bereiche in
 * Netflix-Nummern nennt, liegt über dem Sprung um 1 daneben. Die Prüfung meldet jeden Handbeleg mit Bereichen über einem Sprung, der keinen
 * Umrechnungsvermerk (`Umrechnung:` in der `note`, wie bei `findeAnbieterZaehlung`) trägt.
 *
 * Ein Sprung ist eine Lücke zwischen zwei aufeinanderfolgenden Staffeln (Staffelnummern lückenlos, sonst fehlen Staffeln im Katalog, und Netflix zählt dort in
 * der Serienzählung, One Piece 1–130 und 1089 ff.): die erste Nummer der Folgestaffel liegt über dem Ende der vorigen. Nur der Titel, der die ganze Liste trägt
 * (unsere Folgenzahl mindestens die Summe der Liste), zählt in Netflix' Gesamtnummern; ein Titel je Staffel (Boku no Hero Academia) zählt für sich.
 */
import type { DubCheck } from './dub-confirmed.ts'
import { UMRECHNUNGS_VERMERK, netflixKennung } from './handbeleg-anbieter-zaehlung.ts'

export type NummernStaffel = { seq: number; name?: string; folgen: number; erste?: number }
export type NummernListen = Record<string, { staffeln?: NummernStaffel[] } | undefined>

/** `fehlt` ist die erste Nummer, die Netflix auslässt, `bis` die letzte ausgelassene. */
export type Nummernsprung = { fehlt: number; bis: number }

export type NummernsprungFund = { anilistId: number; kennung: string; text: string }

type Beleg = Pick<DubCheck, 'anilistId' | 'title' | 'platform' | 'url' | 'dubRanges' | 'note'>

/** Die Lücken zwischen aufeinanderfolgenden Staffeln einer Netflix-Liste; Staffeln ohne Nummern oder mit fehlender Staffelnummer dazwischen erzeugen keinen Sprung. */
export function findeSpruenge(staffeln: readonly NummernStaffel[] | undefined): Nummernsprung[] {
  const nach = [...(staffeln ?? [])].sort((a, b) => a.seq - b.seq)
  const spruenge: Nummernsprung[] = []
  for (let i = 0; i + 1 < nach.length; i++) {
    const [a, b] = [nach[i]!, nach[i + 1]!]
    if (b.seq !== a.seq + 1 || typeof a.erste !== 'number' || typeof b.erste !== 'number') continue
    const ende = a.erste + a.folgen
    if (b.erste > ende) spruenge.push({ fehlt: ende, bis: b.erste - 1 })
  }
  return spruenge
}

/** Summe der Folgen aller Staffeln und die höchste Netflix-Nummer der Liste (letzte erste Nummer plus Folgen minus 1). */
export function summeUndHoechste(staffeln: readonly NummernStaffel[]): { summe: number; hoechste: number } {
  const summe = staffeln.reduce((s, x) => s + x.folgen, 0)
  const hoechste = Math.max(0, ...staffeln.map((x) => (typeof x.erste === 'number' ? x.erste + x.folgen - 1 : 0)))
  return { summe, hoechste }
}

/** Je Handbeleg ohne Umrechnungsvermerk mit einem Bereich, der die erste ausgelassene Nummer erreicht oder überschreitet, ein Fund. */
export function findeNummernsprung(
  belege: Beleg[],
  listen: NummernListen,
  adressenVon: (anilistId: number) => string[],
  folgenJeTitel?: ReadonlyMap<number, number>,
): NummernsprungFund[] {
  const funde: NummernsprungFund[] = []
  for (const b of belege) {
    if (b.platform !== 'netflix' || !b.dubRanges?.length || b.note?.includes(UMRECHNUNGS_VERMERK)) continue
    const eigene = netflixKennung(b.url)
    for (const kennung of eigene ? [eigene] : adressenVon(b.anilistId)) {
      const staffeln = listen[kennung]?.staffeln ?? []
      const spruenge = findeSpruenge(staffeln)
      if (!spruenge.length) continue
      const { summe, hoechste } = summeUndHoechste(staffeln)
      const folgen = folgenJeTitel?.get(b.anilistId)
      if (folgen !== undefined && folgen > 0 && folgen < summe) continue
      const darueber = b.dubRanges.filter((r) => spruenge.some((s) => r.to >= s.fehlt))
      if (!darueber.length) continue
      const bereiche = darueber.map((r) => `${r.from}–${r.to}`).join(', ')
      const luecken = spruenge.map((s) => (s.fehlt === s.bis ? `${s.fehlt}` : `${s.fehlt}–${s.bis}`)).join(', ')
      funde.push({
        anilistId: b.anilistId,
        kennung,
        text: `${b.title ?? b.anilistId} (${b.anilistId}): Bereich ${bereiche} an Netflix ${kennung} über dem Nummernsprung (Netflix lässt ${luecken} aus, zählt bis ${hoechste}, die Liste summiert ${summe}), ohne Umrechnung`,
      })
    }
  }
  return funde
}
