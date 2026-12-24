import type { GeschichteEintrag, NewsEintrag, NewsMeldung, Release } from '@shared/types.ts'
import { ankuendigungFrisch, omuLetzterTag } from '@shared/ankuendigung.ts'

export interface Zeile {
  am: string
  m: NewsMeldung
  /** Der Teil der Reihe, den die Meldung betrifft. */
  teilId: number
}

/** Meldungen, die einen Termin nennen — sie veralten mit ihm. */
const TERMIN_ARTEN = new Set<NewsMeldung['art']>(['angekuendigt', 'rhythmus', 'disc', 'kino'])

/** Eine angekündigte Synchro ist auch nach dem Start des Originaltons die Nachricht, solange die Ankündigung gilt (60 Tage, Rayearth 26.10.2026). */
const synchroAnkuendigungGilt = (m: NewsMeldung, heute: string): boolean =>
  m.omu === 'synchro-angekuendigt' && m.datum !== undefined && ankuendigungFrisch(m.datum, heute)

/**
 * Was das Panel an News zeigt: **nur der eigene Titel** — bei Pokémon standen
 * Meldungen zu „Reisen" und „Horizonte" im Panel von „Generationen" —, **kein vorbeigegangener
 * Termin**. Ein **kommender** Termin bleibt: Die Pille nennt den Tag, die Meldung dazu nennt die Quelle
 * (Daniel, 04.10.2026: „News-Einträge fehlen im Panel"). Neueste zuerst.
 */
export function meldungenImPanel(
  liste: NewsEintrag[],
  titelId: number,
  heute: string,
  laeuft: (releaseSlug?: string) => boolean = () => false,
): Zeile[] {
  const zeilen: Zeile[] = []
  for (const e of liste)
    for (const m of e.meldungen) {
      const teilId = m.teilId ?? e.titelId
      if (teilId !== titelId) continue
      /*
        Eine **angekündigte** Staffel bleibt sichtbar — sie ist noch kein Termin,
        den das Panel schon zeigt, sondern die Nachricht selbst.
      */
      if (TERMIN_ARTEN.has(m.art) && m.datum && omuLetzterTag(m.datum) < heute && !laeuft(m.release) && !synchroAnkuendigungGilt(m, heute)) continue
      zeilen.push({ am: e.am, m, teilId })
    }
  return zeilen.sort((a, b) => b.am.localeCompare(a.am))
}

/** Eine Zeile der Zeitleiste: eine Meldung oder ein Eintrag der belegten Geschichte (Issue 7938). */
export type Posten = { am: string; meldung: Zeile; eintrag?: never } | { am: string; eintrag: GeschichteEintrag; meldung?: never }

const belegAdressen = (m: NewsMeldung): string[] => [m.quelle, ...(m.belege ?? []).map((b) => b.url)].filter((u): u is string => Boolean(u))

/**
 * Meldungen (neueste zuerst) und Geschichte (bereits geordnet, Messung unter ihrem Eintrag) zu einer Zeitleiste.
 * Eine Meldung, deren Quelle schon ein Eintrag der Geschichte ist, entfällt: dieselbe Auskunft stünde doppelt da.
 */
export function mitGeschichte(zeilen: Zeile[], geschichte: GeschichteEintrag[]): Posten[] {
  const belegt = new Set(geschichte.map((g) => g.beleg.url))
  const offen = zeilen.filter((z) => !belegAdressen(z.m).some((u) => belegt.has(u)))
  const posten: Posten[] = []
  for (const eintrag of geschichte) {
    const platz = eintrag.widerlegt ?? eintrag.am
    while (offen.length && offen[0]!.am > platz) posten.push({ am: offen[0]!.am, meldung: offen.shift()! })
    posten.push({ am: eintrag.am, eintrag })
  }
  return [...posten, ...offen.map((meldung) => ({ am: meldung.am, meldung }))]
}

/** Läuft die Serie des Termins noch (letzte Folge heute oder später)? Dann bleibt der Start samt Quellen stehen (Avatar: Die sieben Häfen, 11.10.2026). */
export function laeuftNoch(r: Release | undefined, heute: string): boolean {
  const letzte = r?.schedule?.lastEpisodeDate
  return Boolean(letzte && letzte >= heute)
}

/** Die Antwort auf „läuft das Release dieser Meldung noch?" — ein unbekannter Slug läuft nicht. */
export function laeuftFuerSlug(releaseBySlug: Map<string, Release>, heute: string): (releaseSlug?: string) => boolean {
  return (slug) => laeuftNoch(releaseBySlug.get(slug ?? ''), heute)
}

/** Zurückgezogen oder ersetzt: die Meldung gilt nicht mehr und steht im Panel eingeklappt. */
export const istUeberholt = (z: Zeile): boolean => Boolean(z.m.ersetzt || z.m.zurueckgezogen)

/** Teilt die Zeilen in geltende und überholte; die Reihenfolge bleibt. */
export function trenneUeberholte(zeilen: Zeile[]): { gueltig: Zeile[]; ueberholt: Zeile[] } {
  return { gueltig: zeilen.filter((z) => !istUeberholt(z)), ueberholt: zeilen.filter(istUeberholt) }
}
