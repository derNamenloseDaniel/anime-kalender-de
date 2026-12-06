/**
 * Reine Rechenfunktionen der Wochenmessung „Freigabe in Runde 1“ (kein gh, kein Dateizugriff): `tools/wochen-pruefer-messen.mjs` holt und schreibt.
 *
 * Zählweise wie `tools/tageskennzahlen-pruefung.mjs` (Runde 1 = erstes Prüfer-Urteil ist ok, `qualitaet`) und wie der Bericht
 * `daniel-zum-abarbeiten/berichte/2026-12/ziele-messung-2026-12-05.md`: nur gemergte PRs von Hand (Autor kein App-Konto, `istBot`) mit mindestens einem Urteil.
 * Woche = ISO-Kalenderwoche (Montag bis Sonntag) nach dem Berlin-Tag von `mergedAt`.
 *
 * „Ohne Mangel“: im bestehenden Code gibt es dafür keine eigene Zahl (nur „Prüfer findet keinen Mangel“ im Zielplan). Hier: ALLE Urteile des PR sind ok,
 * es gab also nie ein „aendern“, auch nicht nach der ersten Freigabe. Das ist strenger als Runde 1 (ein „aendern“ nach dem ersten ok bleibt dort unberücksichtigt).
 */
import { nachbesserungsrunden } from './tageskennzahlen-pruefung.mjs'
import { istBot, tagBerlin, tagPlus } from './tageskennzahlen-rechnen.mjs'

const rund1 = (x) => Number(x.toFixed(1))

/** ISO-Woche zu einem Tag `YYYY-MM-DD`: { kw: '2026-W49', von: Montag, bis: Sonntag }. */
export function isoWoche(tag) {
  const [j, m, d] = tag.split('-').map(Number)
  const wochentag = (new Date(Date.UTC(j, m - 1, d)).getUTCDay() + 6) % 7 // Montag = 0
  const von = tagPlus(tag, -wochentag)
  const donnerstag = tagPlus(von, 3)
  const jahr = Number(donnerstag.slice(0, 4))
  const ersterDonnerstag = tagPlus(`${jahr}-01-04`, 3 - ((new Date(Date.UTC(jahr, 0, 4)).getUTCDay() + 6) % 7))
  const nummer = 1 + Math.round((Date.parse(donnerstag) - Date.parse(ersterDonnerstag)) / (7 * 86_400_000))
  return { kw: `${jahr}-W${String(nummer).padStart(2, '0')}`, von, bis: tagPlus(von, 6) }
}

/** Woche zu einer Kennung `2026-W49`. */
export function wocheVonKennung(kw) {
  const treffer = /^(\d{4})-W(\d{2})$/.exec(kw)
  if (!treffer) throw new Error(`Wochenkennung „${kw}“ nicht lesbar (erwartet 2026-W49)`)
  const woche = isoWoche(`${treffer[1]}-01-04`) // der 4. Januar liegt immer in KW 1
  const von = tagPlus(woche.von, (Number(treffer[2]) - 1) * 7)
  const ergebnis = isoWoche(von)
  if (ergebnis.kw !== kw) throw new Error(`Woche ${kw} gibt es nicht`)
  return ergebnis
}

/** Vorwoche zu `heute` (Tag): die zuletzt abgeschlossene ISO-Woche. */
export function vorwoche(heute) {
  return isoWoche(tagPlus(isoWoche(heute).von, -1))
}

/**
 * Kennzahlen einer Woche. `prs`: [{ number, author, mergedAt }] (gemergt), `urteile`: Map PR -> [{ kopf, ok }] aus `urteileJePr`.
 * Ohne einen PR mit Urteil sind beide Prozente `null` (nie 0 und nie geschätzt).
 */
export function messeWoche(woche, prs, urteile, gemessenAm) {
  const inWoche = prs.filter((p) => {
    if (!p.mergedAt || istBot({ author: p.author })) return false
    const tag = tagBerlin(p.mergedAt)
    return tag >= woche.von && tag <= woche.bis && urteile.has(p.number)
  })
  const prozent = (anzahl) => (inWoche.length === 0 ? null : rund1((anzahl / inWoche.length) * 100))
  const runde1 = inWoche.filter((p) => nachbesserungsrunden(urteile.get(p.number)) === 0).length
  const ohneMangel = inWoche.filter((p) => urteile.get(p.number).every((u) => u.ok)).length
  return { kw: woche.kw, von: woche.von, bis: woche.bis, prs: inWoche.length, runde1Prozent: prozent(runde1), ohneMangelProzent: prozent(ohneMangel), gemessenAm }
}

/** Eintrag einsetzen oder ersetzen, nach `kw` sortiert; bleibt der Inhalt gleich, bleibt auch `gemessenAm` (idempotent). */
export function setzeEin(liste, eintrag) {
  const alt = liste.find((e) => e.kw === eintrag.kw)
  const neu = alt && JSON.stringify({ ...alt, gemessenAm: 0 }) === JSON.stringify({ ...eintrag, gemessenAm: 0 }) ? alt : eintrag
  return [...liste.filter((e) => e.kw !== eintrag.kw), neu].sort((a, b) => a.kw.localeCompare(b.kw))
}

export const dateiText = (liste) => `${JSON.stringify(liste, null, 2)}\n`
