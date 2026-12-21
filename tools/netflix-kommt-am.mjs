/**
 * Das Merkmal „bei uns angekündigt“ je Netflix-Adresse der Erweiterungsliste (21.12.2026).
 *
 * Zeigt eine Netflix-Titelseite nur „Erinnern“ ohne Datum, muss die Erweiterung wissen, ob wir den Titel als abrufbar
 * (dann ist es ein Abgang, Sonic X: The Metarex Saga) oder als angekündigt führen (dann wird er zurückgestellt).
 * Das Merkmal ist ein Netflix-Eintrag in `public/data/releases.json` mit Starttermin: der späteste Termin der Adresse
 * (Adresse der Verweisung oder Kennung eines ihrer Titel) steht als `kommtAm`. Die Erweiterung vergleicht ihn mit dem Tag von heute,
 * der Bau kennt keinen. Ohne lesbare Releases (`releases === null`) bleibt `kommtAm` ganz weg: Merkmal unbekannt, nie raten.
 */

/** Die Kennung aus einer Netflix-Adresse (`/title/…` oder `/watch/…`). */
const adressKennung = (url) => /\/(?:title|watch)\/(\d+)/.exec(String(url ?? ''))?.[1]

/**
 * Ergänzt jeden Eintrag von `offen` (Kennung → `{ staffeln: [{ id }] }`) um `kommtAm`: `null`, wenn kein Netflix-Release der Adresse
 * einen Termin hat, sonst der späteste Termin (`YYYY-MM-DD`). `releases`: Inhalt von `releases.json` oder `null`, wenn nicht lesbar.
 */
export function ergaenzeKommtAm(offen, releases) {
  if (!Array.isArray(releases)) return offen
  const spaetest = new Map()
  const jeTitel = new Map()
  const merken = (schluessel, karte, tag) => {
    if (schluessel !== undefined && tag > (karte.get(schluessel) ?? '')) karte.set(schluessel, tag)
  }
  for (const r of releases) {
    const tag = r?.schedule?.firstEpisodeDate
    if (r?.platform !== 'netflix' || typeof tag !== 'string') continue
    merken(adressKennung(r.platformUrl), spaetest, tag)
    merken(r.titleId, jeTitel, tag)
  }
  for (const [id, eintrag] of Object.entries(offen)) {
    const tage = [spaetest.get(id), ...(eintrag.staffeln ?? []).map((s) => jeTitel.get(s.id))].filter(Boolean)
    eintrag.kommtAm = tage.length ? tage.sort().at(-1) : null
  }
  return offen
}
