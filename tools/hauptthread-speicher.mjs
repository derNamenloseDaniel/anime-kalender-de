/**
 * Reine Logik für `--speicher <datei.json>` in tools/hauptthread-messen.mjs (kein Browser, keine Dateizugriffe): prüft den Text einer
 * Speicher-Datei (Schlüssel → Wert als Text, so wie `localStorage` ihn hält) und liefert die Paare, die vor dem ersten Laden gesetzt
 * werden. Schlüssel mit `_` am Anfang sind Anmerkungen und werden nicht gesetzt. Fehler als Text, nie geworfen.
 */
const MAX_PAARE = 200
const MAX_WERT = 200_000

/** Text einer Speicher-Datei → `{ paare: [[schluessel, wert], …] }` oder `{ fehler }`. `name` steht nur in der Meldung. */
export function speicherPruefen(text, name = 'Speicher-Datei') {
  let roh
  try {
    roh = JSON.parse(text)
  } catch (e) {
    return { fehler: `${name}: kein gültiges JSON (${e.message})` }
  }
  if (typeof roh !== 'object' || roh === null || Array.isArray(roh)) return { fehler: `${name}: erwartet ein Objekt „Schlüssel → Wert“` }
  const paare = []
  for (const [k, v] of Object.entries(roh)) {
    if (k.startsWith('_')) continue
    if (k === '') return { fehler: `${name}: leerer Schlüssel` }
    if (typeof v !== 'string') return { fehler: `${name}: Wert von „${k}“ muss ein Text sein (JSON als Text eingeben), bekam ${v === null ? 'null' : typeof v}` }
    if (v.length > MAX_WERT) return { fehler: `${name}: Wert von „${k}“ ist zu groß (${v.length} Zeichen, höchstens ${MAX_WERT})` }
    paare.push([k, v])
  }
  if (paare.length === 0) return { fehler: `${name}: kein Schlüssel zu setzen` }
  if (paare.length > MAX_PAARE) return { fehler: `${name}: ${paare.length} Schlüssel, höchstens ${MAX_PAARE}` }
  return { paare }
}

/** Für die Ausgabe: womit gemessen wurde (`null` = leerer Speicher). */
export function speicherBeschreibung(datei, paare) {
  if (!paare) return null
  return { datei, schluessel: paare.map(([k]) => k) }
}

/** In der Seite (addInitScript): setzt jedes Paar, das noch fehlt – ein Neuladen überschreibt also nichts, was die App geschrieben hat. */
export function speicherSetzen(paare) {
  try {
    for (const [k, v] of paare) if (localStorage.getItem(k) === null) localStorage.setItem(k, v)
  } catch {
    /* gesperrter Speicher: dann bleibt er leer */
  }
}
