/* global randMelden:readonly, akRandAusfall:readonly */
/*
  **Grenzsuche statt Volllauf: die letzte deutsche Folge mit wenigen Messungen finden** (Daniel, 20.12.2026)

  Ausgangslage: Erste Folge Deutsch, letzte nicht. Bisher maß der nächste Anlauf jede Folge (Black Clover: 170).
  Jetzt wird die Grenze gesucht. Voraussetzung wie bisher: Die deutschen Folgen bilden einen zusammenhängenden
  Anfang; zwischen zwei gemessenen deutschen Folgen gilt Deutsch als angenommen.

  Reihenfolge (Daniels Reihenfolge):
  1. Das Ende jeder früheren Staffel, von hinten nach vorn (S3, S2, S1). Das erste deutsche Ende ist die untere Grenze L.
  2. Nach jedem deutschen Treffer x zuerst x+1: Ist es nicht deutsch, ist die Grenze x. Ist es deutsch, geht es mit
     der Mitte von (L, U) weiter.
  3. Ohne deutsches Staffelende (auch bei einer Staffel): die Mitte von (Folge 1, U). War die Mitte nicht deutsch,
     solange nur Folge 1 deutsch ist, zuerst Folge 2 (sonst ist nur Folge 1 deutsch).
  4. Ende, sobald U = L+1.
  Die Messungen bleiben bei Staffeln + log2(Folgen). Gerechnet wird mit Plätzen in der Liste, nicht mit Nummern:
  Netflix lässt Nummern aus (Black Clover hat keine 103).

  Läuft eine Messung nicht zu Ende (keine Tonspur, fremde Reihe) oder widersprechen sich die Messungen, bleibt es
  beim alten Weg (Volllauf im Sammeldurchgang, Grenzfeld von Hand); der Grund steht im Protokoll.
*/

/** Die Plätze, an denen eine Staffel endet und eine andere beginnt (ohne das Listenende). */
globalThis.akNetflixStaffelEnden = (folgen) => {
  const enden = []
  for (let i = 0; i < folgen.length - 1; i++) {
    if (String(folgen[i].seasonId ?? '') !== String(folgen[i + 1].seasonId ?? '')) enden.push(i)
  }
  return enden
}

/**
 * Der nächste Schritt aus den bisherigen Messungen. `gemessen`: Platz → deutsch (Wahrheitswert); Platz 0 muss
 * deutsch, der letzte Platz nicht deutsch sein. Antwort: `{ messen: Platz }`, `{ fertig: true, grenze: Platz }`
 * (Deutsch gilt bis einschließlich `grenze`), `{ widerspruch: Text }` oder `{ ungeeignet: Text }`.
 */
globalThis.akNetflixGrenzeSchritt = (folgen, gemessen) => {
  const n = folgen.length
  if (n < 2 || gemessen.get(0) !== true || gemessen.get(n - 1) !== false) return { ungeeignet: 'Ränder nicht deutsch/nicht deutsch' }
  let unten = 0
  let oben = n - 1
  for (const [platz, deutsch] of gemessen) {
    if (deutsch && platz > unten) unten = platz
    if (!deutsch && platz < oben) oben = platz
  }
  for (const [platz, deutsch] of gemessen) {
    if ((deutsch && platz >= oben) || (!deutsch && platz <= unten)) return { widerspruch: `Platz ${platz + 1} ${deutsch ? 'deutsch' : 'nicht deutsch'} gegen Platz ${deutsch ? oben + 1 : unten + 1}` }
  }
  if (oben === unten + 1) return { fertig: true, grenze: unten }
  const enden = globalThis.akNetflixStaffelEnden(folgen)
  /* 1. Staffelenden von hinten nach vorn, soweit sie noch zwischen den Grenzen liegen. */
  for (let i = enden.length - 1; i >= 0; i--) {
    if (enden[i] > unten && enden[i] < oben && !gemessen.has(enden[i])) return { messen: enden[i] }
  }
  /* 2. Nach einem deutschen Treffer zuerst der Nachfolger — außer er war selbst der Nachfolger eines deutschen. */
  if (unten > 0 && gemessen.get(unten - 1) !== true) return { messen: unten + 1 }
  /* 3. Nur Folge 1 deutsch und eine Mitte war schon nicht deutsch: zuerst Folge 2. */
  if (unten === 0 && oben !== n - 1 && !enden.includes(oben)) return { messen: 1 }
  return { messen: Math.floor((unten + oben) / 2) }
}

/** „S3F52" (bei mehreren Staffeln) oder „F12": Staffel nach Reihenfolge der Listen, Folge nach Platz in der Staffel. */
globalThis.akNetflixGrenzeName = (folgen, platz) => {
  const kennung = (f) => String(f.seasonId ?? '')
  const staffeln = [...new Set(folgen.map(kennung))]
  const inStaffel = folgen.slice(0, platz).filter((f) => kennung(f) === kennung(folgen[platz])).length + 1
  return (staffeln.length > 1 ? `S${staffeln.indexOf(kennung(folgen[platz])) + 1}` : '') + `F${inStaffel}`
}

/** Die Notiz, die die Grenze belegt: „Grenze gemessen: S3F52 Deutsch, S4F1 ohne". */
globalThis.akNetflixGrenzeNotiz = (folgen, grenze) =>
  `Grenze gemessen: ${globalThis.akNetflixGrenzeName(folgen, grenze)} Deutsch, ${globalThis.akNetflixGrenzeName(folgen, grenze + 1)} ohne`

/** Ins Protokoll — Messen darf nie stören. */
globalThis.akNetflixGrenzeProtokoll = (art, daten) => {
  try {
    globalThis.akProtokoll?.(art, daten)
  } catch {
    /* Das Protokoll ist Beiwerk. */
  }
}

/** Die Suche kommt nicht zu Ende: der Grund ins Protokoll, der alte Weg übernimmt. */
globalThis.akNetflixGrenzeRueckfall = (reihe, folgen, gemessen, grund) => {
  console.info(`[Anime-Kalender] Grenzsuche abgebrochen (${grund}) — alter Weg.`)
  globalThis.akNetflixGrenzeProtokoll('grenzsuche-rueckfall', { reihe: String(reihe), folgen: folgen.length, messungen: gemessen.size, grund })
  return { rueckfall: String(grund) }
}

/**
 * Die Suche selbst, nachdem erste und letzte Folge gemessen sind (`D.randErgebnis`). `w.messen(folge)` misst eine
 * weitere Folge und hängt ihr Ergebnis an `D.randErgebnis`. Antwort: `{ grenze }`, `{ abbruch: true }` oder
 * `{ rueckfall: Grund }`.
 */
globalThis.akNetflixGrenzsuche = async (D, w) => {
  const folgen = D.randprobe
  const gemessen = new Map()
  const aufnehmen = () => {
    for (const r of D.randErgebnis ?? []) {
      const platz = folgen.findIndex((f) => f.videoId === r.folge.videoId)
      if (platz >= 0) gemessen.set(platz, r.deutsch)
    }
  }
  aufnehmen()
  for (;;) {
    const schritt = globalThis.akNetflixGrenzeSchritt(folgen, gemessen)
    if (schritt.fertig) {
      globalThis.akNetflixGrenzeProtokoll('grenzsuche', { reihe: String(w.reihe), folgen: folgen.length, messungen: gemessen.size, grenze: schritt.grenze + 1 })
      return { grenze: schritt.grenze }
    }
    if (D.abbruch || D.stoerung) return { abbruch: true }
    if (schritt.messen === undefined) return globalThis.akNetflixGrenzeRueckfall(w.reihe, folgen, gemessen, schritt.widerspruch ?? schritt.ungeeignet)
    const vorher = D.randErgebnis.length
    D.gesamt = (D.gesamt ?? 0) + 1
    await w.messen(folgen[schritt.messen])
    if (D.abbruch || D.stoerung) return { abbruch: true }
    if (D.randErgebnis.length === vorher) {
      return globalThis.akNetflixGrenzeRueckfall(w.reihe, folgen, gemessen, `Folge ${folgen[schritt.messen].nummer} nicht gemessen`)
    }
    aufnehmen()
  }
}

/**
 * Die Sendungen des Ergebnisses als `[folgen, befund, gemessene Nummern]`: jede gemessene Folge mit ihrem eigenen
 * Befund (je Befund eine Gruppe), die Bereiche dazwischen als angenommen mit dem Befund der Messung an der Grenze
 * (so nah wie möglich an den Folgen dazwischen). Gemessene Nummern stehen nur dort, wo gemessen wurde.
 */
globalThis.akNetflixGrenzeSendungen = (D, grenze) => {
  const folgen = D.randprobe
  const messung = new Map()
  for (const r of D.randErgebnis) messung.set(folgen.findIndex((f) => f.videoId === r.folge.videoId), r)
  const gruppen = new Map()
  for (const r of messung.values()) {
    const schluessel = `${r.deutsch}|${r.echte.map((x) => x.code).sort().join(',')}`
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), r])
  }
  const sendungen = [...gruppen.values()].map((g) => {
    const fs = g.map((r) => r.folge).sort((a, b) => a.nummer - b.nummer)
    return [fs, g[0], fs.map((f) => f.nummer)]
  })
  for (const [von, bis, nahe] of [[0, grenze + 1, grenze], [grenze + 1, folgen.length, grenze + 1]]) {
    const angenommen = folgen.slice(von, bis).filter((_, i) => !messung.has(von + i))
    if (angenommen.length) sendungen.push([angenommen, messung.get(nahe), []])
  }
  return sendungen
}

/** Meldet das Ergebnis über `randMelden` (Stapel, Tageslimit); nach einem Abbruch folgt nichts mehr. */
globalThis.akNetflixGrenzeMelden = async (D, grenze) => {
  const notiz = globalThis.akNetflixGrenzeNotiz(D.randprobe, grenze)
  for (const [fs, befund, nummern] of globalThis.akNetflixGrenzeSendungen(D, grenze)) {
    akRandAusfall(D, await randMelden(fs, befund, null, nummern, notiz))
    if (D.abbruch) break
  }
}

/**
 * Der Einstieg aus `randprobeAuswerten`: erste Folge deutsch, letzte nicht → Grenze suchen, melden, Knopf füllen.
 * `true`, wenn damit alles erledigt ist (auch nach Abbruch oder Störung: dann wird nichts gemeldet und nichts
 * nachgemessen); `false`, wenn der alte Weg übernehmen muss (anderes Muster oder Rückfall).
 */
globalThis.akNetflixGrenzeVersuchen = async (D, { reihe, ersteFolge, letzteFolge, messen }) => {
  if (!ersteFolge.deutsch || letzteFolge.deutsch) return false
  const ergebnis = await globalThis.akNetflixGrenzsuche(D, { reihe, messen })
  if (ergebnis.abbruch) return true
  if (ergebnis.rueckfall !== undefined) return false
  await globalThis.akNetflixGrenzeMelden(D, ergebnis.grenze)
  const folgen = D.randprobe
  const gemessen = new Set(D.randErgebnis.map((r) => Number(r.folge.nummer)))
  /* Die Annahme gehört an den Knopf (siehe `randprobeAuswerten`). */
  D.angenommen = {
    gemessen: [...gemessen].sort((a, b) => a - b),
    rest: folgen.map((f) => Number(f.nummer)).filter((n) => !gemessen.has(n)),
    deutsch: true,
    grenze: globalThis.akNetflixGrenzeNotiz(folgen, ergebnis.grenze).replace(/^Grenze gemessen: /, ''),
    reihe: String(reihe),
    seasonId: String(ersteFolge.folge.seasonId ?? ''),
  }
  D.randOffen = null
  return true
}
