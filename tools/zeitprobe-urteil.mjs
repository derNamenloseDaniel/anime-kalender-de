/**
 * Urteil der Zeitprobe (`tools/zeitprobe.mjs`): Was ist an einem künftigen Tag rot, das heute im selben Klon noch grün ist? Der Lauf mit der Uhr von heute
 * nimmt heraus, was nur am Ersatz-Cache, am fehlenden Netz oder am Bestand selbst liegt. Rein, ohne Dateien und Uhr.
 *
 * Ein Zeitpunkt: `{ name, iso, erg: { [pruefung]: { schritt, status, zeilen } } }` (`fahrePunkt`).
 */

/** Angaben, die sich mit jedem Tag ändern, ohne dass der Befund ein anderer ist: Daten, Uhrzeiten, „seit 5 Tagen“. Kennungen und Mengen bleiben. */
const WANDERT = /\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z?)?|\b\d{1,2}\.\d{1,2}\.(?:\d{4})?|\b\d{1,2}:\d{2}(?::\d{2})?\b|\b\d+(?:[.,]\d+)?(?= (?:Tag|Stunde|Std|Minute|Woche))/g

const schluessel = (zeile) => zeile.replace(WANDERT, '#')

const TAG_MS = 86_400_000
const GRUEN = { status: 0, zeilen: [] }

/** Befunde eines Zeitpunkts, die `heute` nicht hat: `[{ pruefung, schritt, schluessel, zeile }]`. Eine neu rote Prüfung ohne eigene Zeile bekommt eine. */
function neueBefunde(heute, punkt) {
  return Object.entries(punkt.erg).flatMap(([pruefung, e]) => {
    const h = heute.erg[pruefung] ?? GRUEN
    const bekannt = new Set(h.zeilen.map(schluessel))
    const neu = e.zeilen.filter((z) => !bekannt.has(schluessel(z)))
    if (!neu.length && e.status !== 0 && h.status === 0) neu.push(`rot (Exit ${e.status}) ohne lesbare Meldung`)
    return neu.map((zeile) => ({ pruefung, schritt: e.schritt, schluessel: schluessel(zeile), zeile }))
  })
}

/**
 * Alle Befunde über die Zeitpunkte, je Befund der erste Tag und der letzte Tag davor, an dem dieselbe Prüfung ohne ihn lief
 * (`check:logic` läuft nicht an jedem Zeitpunkt). `gewollt`: `[{ pruefung, muster, abTagen, grund }]`; ein Treffer bekommt den Grund statt als Fehler zu
 * gelten, aber erst `abTagen` Tage voraus: Eine Frist, die ein Sammler sonst laufend erneuert, ist nächste Woche fällig ein Fehler, in drei Monaten nicht.
 */
export function urteile(heute, punkte, gewollt = []) {
  const befunde = new Map()
  /** Je Schritt der letzte Zeitpunkt, an dem er lief. */
  const gelaufen = new Map()
  const merke = (punkt) => Object.values(punkt.erg).forEach((e) => gelaufen.set(e.schritt, punkt.iso))
  merke(heute)
  for (const punkt of [...punkte].sort((a, b) => a.iso.localeCompare(b.iso))) {
    for (const b of neueBefunde(heute, punkt)) {
      const id = `${b.pruefung}|${b.schluessel}`
      if (befunde.has(id)) continue
      const voraus = (Date.parse(punkt.iso) - Date.parse(heute.iso)) / TAG_MS
      const grund = gewollt.find((g) => b.pruefung === g.pruefung && voraus >= g.abTagen && new RegExp(g.muster).test(b.zeile))?.grund
      befunde.set(id, { pruefung: b.pruefung, zeile: b.zeile, ab: punkt.iso, zuletztGruen: gelaufen.get(b.schritt) ?? heute.iso, ...(grund ? { grund } : {}) })
    }
    merke(punkt)
  }
  const alle = [...befunde.values()]
  return { fehler: alle.filter((b) => !b.grund), gewollt: alle.filter((b) => b.grund) }
}

const kurz = (iso) => `${iso.slice(0, 16).replace('T', ' ')} UTC`

/** Der Bericht, je Prüfung ein Block mit höchstens `hoechstens` Zeilen. */
export function bericht({ fehler, gewollt }, hoechstens = 5) {
  const block = (liste, zusatz) =>
    [...new Set(liste.map((b) => b.pruefung))].flatMap((pruefung) => {
      const eigene = liste.filter((b) => b.pruefung === pruefung)
      const mehr = eigene.length > hoechstens ? [`    … und ${eigene.length - hoechstens} weitere`] : []
      return [`  ${pruefung}`, ...eigene.slice(0, hoechstens).map((b) => `    ab ${kurz(b.ab)} (grün ${kurz(b.zuletztGruen)}): ${b.zeile}${zusatz(b)}`), ...mehr]
    })
  return [
    fehler.length ? `Zeitprobe: ${fehler.length} Befunde kommen allein durch Zeitablauf:` : 'Zeitprobe: Kein Befund kommt allein durch Zeitablauf.',
    ...block(fehler, () => ''),
    ...(gewollt.length ? [`Gewollt (tools/zeitprobe-gewollt.json): ${gewollt.length}`, ...block(gewollt, (b) => ` [${b.grund}]`)] : []),
  ]
}
