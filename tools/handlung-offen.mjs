/**
 * **Titel, zu denen die Suche nach der Handlung nichts ergab** (Handdatei `data/handlung-offen.json`, Daniel 26.12.2026: „auf mangelliste setzen,
 * sobald infos existieren … ki-zusammenfassung schreiben“): Kennung → Titel, Suchdatum, gesuchte Quellen, Grund. Der Mangel `handlung-satz` bleibt
 * offen; die Datei sagt nur, wann erneut gesucht wird: bei einer Meldung oder einem Start nach dem Suchdatum, spätestens nach 30 Tagen.
 *
 * Nur Bordmittel, weil `tools/maengel.mjs` ohne `npm ci` läuft. Leser: dort und `pipeline/check-handlung-offen-bestand.ts`.
 */
export const HANDLUNG_OFFEN_DATEI = 'data/handlung-offen.json'
export const WIEDER_NACH_TAGEN = 30

const istText = (x) => typeof x === 'string' && x.trim() !== ''
const istTag = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x))

/** Formfehler der Handdatei, je Eintrag und Feld eine Zeile; leer = in Ordnung. */
export function offenFehler(liste) {
  if (!liste || typeof liste !== 'object' || Array.isArray(liste)) return ['kein Objekt Kennung → Eintrag']
  const fehler = []
  for (const [kennung, e] of Object.entries(liste)) {
    if (!/^-?[1-9]\d*$/.test(kennung)) fehler.push(`${kennung}: keine Titel-Kennung`)
    if (!istText(e?.titel)) fehler.push(`${kennung}: titel fehlt`)
    if (!istTag(e?.gesuchtAm)) fehler.push(`${kennung}: gesuchtAm fehlt oder ist kein Datum (JJJJ-MM-TT)`)
    if (!Array.isArray(e?.gesucht) || !e.gesucht.length || !e.gesucht.every(istText)) fehler.push(`${kennung}: gesucht braucht mindestens eine Quelle`)
    if (!istText(e?.grund)) fehler.push(`${kennung}: grund fehlt`)
  }
  return fehler
}

const alterInTagen = (von, heute) => Math.round((Date.parse(heute) - Date.parse(von)) / 86_400_000)

function jeTitel(paare) {
  const je = new Map()
  for (const [id, tag] of paare) if (tag) (je.get(id) ?? je.set(id, []).get(id)).push(tag)
  return je
}

/** Kennung → Grund für jeden Eintrag, der heute erneut zu suchen ist. `releases` liefern die Starttage, `news` (`public/data/news.json`) die Meldungen. */
export function faelligeOffene(liste, heute, releases, news) {
  const starts = jeTitel(releases.map((r) => [r.titleId, r.schedule?.firstEpisodeDate]))
  const meldungen = jeTitel(news.map((n) => [n.titelId, n.am]))
  const faellig = new Map()
  for (const [kennung, { gesuchtAm }] of Object.entries(liste)) {
    const id = Number(kennung)
    const seither = (tage) => (tage.get(id) ?? []).filter((t) => t > gesuchtAm && t <= heute).sort().at(-1)
    const meldung = seither(meldungen)
    const start = seither(starts)
    if (meldung) faellig.set(id, `Meldung vom ${meldung}`)
    else if (start) faellig.set(id, `Start am ${start}`)
    else if (alterInTagen(gesuchtAm, heute) >= WIEDER_NACH_TAGEN) faellig.set(id, `gesucht am ${gesuchtAm}`)
    else if (gesuchtAm > heute) faellig.set(id, `Suchdatum ${gesuchtAm} liegt in der Zukunft`)
  }
  return faellig
}

/** Kennungen, bei denen die Suche ruht (nicht fällig). */
export function ruhendeOffene(liste, heute, releases, news) {
  const faellig = faelligeOffene(liste, heute, releases, news)
  return new Set(Object.keys(liste).map(Number).filter((id) => !faellig.has(id)))
}
