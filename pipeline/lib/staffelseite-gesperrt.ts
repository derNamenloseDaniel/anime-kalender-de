/**
 * **Eine gesperrte Staffelseite nimmt nur sich selbst weg, nicht den Weg der Serie** (27.12.2026, Naruto Shippuden bei Prime:
 * 19 Staffelseiten „in dieser Region nicht mehr verfügbar“, die übrigen auf Deutsch).
 *
 * `available: false` lesen viele Stellen je Titel und Anbieter; an einer Serie mit vielen Staffelseiten striche es den ganzen Weg.
 * Die Zeile trägt deshalb `staffelseiteGesperrt: true`, ohne `dub` und ohne `available`, und der Lader (`ladeHandbelege`) gibt sie
 * nicht mit den übrigen Belegen heraus. Wer genau eine Adresse fragt, holt sie hier ab (`gesperrteStaffelseiten`); dort trägt sie
 * `available: false`, denn für diese eine Adresse stimmt es.
 *
 * - Ein **älteres** Ja derselben Seite fällt weg, ein jüngeres oder gleich altes Urteil (Ja, Nein, Kanal-Messung) hebt die Sperre auf.
 * - Nennt ein älterer Beleg derselben Seite eine **andere Staffel**, führt die Adresse mehrere Staffeln (Kuroko's Basketball,
 *   B09ZJW8HGH: Staffel 1 und 2). Dann sagt die Sperre nichts über den Weg und wirkt nicht.
 */
import { belegeZurAdresse } from './belege-je-adresse.ts'
import type { DubCheck } from './dub-confirmed.ts'

const jeListe = new WeakMap<readonly DubCheck[], readonly DubCheck[]>()

/** Merkt zu einer Belegliste die gesperrten Seiten, die der Lader aus ihr herausgenommen hat; gibt die Liste zurück. */
export function merkeGesperrte(belege: DubCheck[], gesperrt: readonly DubCheck[]): DubCheck[] {
  jeListe.set(belege, gesperrt)
  return belege
}

/** Die gesperrten Staffelseiten zu einer Belegliste des Laders, je mit `available: false`. Nur mit der Adresse vergleichen, nie je Titel oder Anbieter. */
export const gesperrteStaffelseiten = (belege: readonly DubCheck[]): readonly DubCheck[] => jeListe.get(belege) ?? []

/** Die Sperre genau dieser Seite des Titels, sonst nichts. */
export const seiteGesperrt = (belege: readonly DubCheck[], titelId: number, plattform: string, adresse: string | null | undefined): DubCheck | undefined =>
  belegeZurAdresse(gesperrteStaffelseiten(belege), plattform, adresse).find((c) => c.anilistId === titelId)

/** Die Belegliste samt gesperrter Seiten, für Leser, die nur Adressen vergleichen. */
export function mitGesperrten(belege: DubCheck[]): DubCheck[] {
  const gesperrt = gesperrteStaffelseiten(belege)
  return gesperrt.length ? [...belege, ...gesperrt] : belege
}

/** Hat die Zeile auf der Seite etwas gemessen (Ton oder Verfügbarkeit)? */
const hatUrteil = (c: DubCheck): boolean => c.dub !== undefined || c.available !== undefined || c.kanalMessung !== undefined || c.kanalOhneBeleg === true || Boolean(c.dubRanges?.length)

/** Die Staffel, die ein Beleg nennt: das Feld einer Sperre, sonst „laut Adresse Staffel N“ aus der Notiz der Erweiterung. */
const staffelVon = (c: DubCheck): number | undefined => {
  if (c.staffel !== undefined) return c.staffel
  const n = /laut Adresse Staffel (\d+)/.exec(c.note ?? '')?.[1]
  return n ? Number(n) : undefined
}

/** Wirkt die Sperre `s` gegen die übrigen Zeilen derselben Seite und desselben Titels? */
function wirkt(s: DubCheck, andere: readonly DubCheck[]): boolean {
  const nr = staffelVon(s)
  return !andere.some((c) => (hatUrteil(c) && (c.checkedAt ?? '') >= (s.checkedAt ?? '')) || (nr !== undefined && staffelVon(c) !== undefined && staffelVon(c) !== nr))
}

/**
 * Die wirksamen Sperren aus den Zeilen der Datei, je Schlüssel die jüngste. `schluessel` bildet Titel, Anbieter und Adresse ab (wie der
 * Lader verschmilzt); `zaehlt` nimmt Zeilen aus, die nichts gemessen haben (Ladefehler).
 */
export function wirksameSperren(zeilen: readonly DubCheck[], schluessel: (c: DubCheck) => string, zaehlt: (c: DubCheck) => boolean): Map<string, DubCheck> {
  const juengste = new Map<string, DubCheck>()
  for (const s of zeilen) {
    if (!s?.staffelseiteGesperrt || !s.url) continue
    const k = schluessel(s)
    if ((s.checkedAt ?? '') >= (juengste.get(k)?.checkedAt ?? '')) juengste.set(k, { ...s, available: false })
  }
  if (!juengste.size) return juengste
  const jeSeite = new Map<string, DubCheck[]>()
  for (const z of zeilen) {
    if (!z || z.staffelseiteGesperrt || !zaehlt(z)) continue
    const k = schluessel(z)
    if (juengste.has(k)) jeSeite.set(k, [...(jeSeite.get(k) ?? []), z])
  }
  for (const [k, s] of juengste) if (!wirkt(s, jeSeite.get(k) ?? [])) juengste.delete(k)
  return juengste
}
