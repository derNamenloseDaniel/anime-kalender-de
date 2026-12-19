/**
 * Reine Auswertung für tools/hauptthread-messen.mjs (kein Browser, keine Dateien): Long Tasks → TBT, Median/Spanne, Phasen,
 * V8-Profil → Eigenzeit je Funktion (mit Quellkarte), Precise Coverage → Aufrufzähler, Kommandozeile, Textbericht.
 * Zeiten in ms auf der Zeitleiste der Seite (performance.now), Long Tasks als [start, dauer].
 */

export const LONG_TASK_GRENZE_MS = 50

/** Blockierzeit eines Long Tasks (alles über 50 ms). */
export const blockZeit = (dauer) => Math.max(0, dauer - LONG_TASK_GRENZE_MS)

/** TBT: Summe der Blockierzeit aller Long Tasks, die in [von, bis) beginnen. */
export function tbt(langeAufgaben, von = 0, bis = Infinity) {
  return langeAufgaben.filter(([start]) => start >= von && start < bis).reduce((summe, [, dauer]) => summe + blockZeit(dauer), 0)
}

export function median(werte) {
  if (!werte.length) return 0
  const s = [...werte].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export const spanne = (werte) => (werte.length ? [Math.min(...werte), Math.max(...werte)] : [0, 0])

/**
 * Phasen nach der ersten Liste: „start“ = FCP bis zur ersten Liste (`grenze`), „nachladen“ = ab dann.
 * Ohne `grenze` (Liste nie erschienen) zählt alles als „start“.
 */
export function phasen(langeAufgaben, fcp, grenze) {
  const ende = grenze > 0 ? grenze : Infinity
  return { start: tbt(langeAufgaben, fcp, ende), nachladen: tbt(langeAufgaben, ende) }
}

/** Ein Lauf → Kennzahlen (TBT gesamt und je Phase, Anzahl und längster Long Task nach FCP). */
export function laufKennzahlen({ langeAufgaben, fcp, ersteListe }) {
  const nachFcp = langeAufgaben.filter(([start]) => start >= fcp)
  const ph = phasen(langeAufgaben, fcp, ersteListe)
  return {
    fcp,
    ersteListe: ersteListe > 0 ? ersteListe : null,
    tbt: tbt(langeAufgaben, fcp),
    start: ph.start,
    nachladen: ph.nachladen,
    anzahl: nachFcp.length,
    laengster: Math.max(0, ...nachFcp.map(([, dauer]) => dauer)),
  }
}

const FELDER = ['fcp', 'tbt', 'start', 'nachladen', 'anzahl', 'laengster']

/** Mehrere Läufe → Median und Spanne je Kennzahl. */
export function laeufeZusammen(laeufe) {
  const aus = {}
  for (const f of FELDER) {
    const werte = laeufe.map((l) => l[f])
    aus[f] = { median: median(werte), spanne: spanne(werte) }
  }
  return { laeufe: laeufe.length, ...aus }
}

/** Quelltext-Pfad aus einer Quellkarten-Quelle: „../“ weg, node_modules als „npm:“. */
export function quelleKurz(quelle) {
  return String(quelle).replace(/^(\.\.\/)+/, '').replace(/^.*node_modules\//, 'npm:')
}

/**
 * Funktion eines Profil-Knotens → „Datei:Zeile Name“. `nachschlagen(datei, zeile1, spalte)` liefert { source, line, name } aus der
 * Quellkarte des Pakets (zeile1 ab 1) oder null; ohne Karte bleibt die Bündel-Stelle stehen.
 */
export function funktionsName(callFrame, nachschlagen) {
  const { url = '', functionName = '', lineNumber = 0, columnNumber = 0 } = callFrame
  if (!url) return `(nativ) ${functionName || '(anonym)'}`
  const datei = url.replace(/^[a-z]+:\/\/[^/]+/, '').replace(/[?#].*$/, '')
  const o = /\.js$/.test(datei) ? nachschlagen(datei, lineNumber + 1, columnNumber) : null
  if (!o || !o.source) return `${datei.replace(/^.*\//, '')}:${lineNumber + 1} ${functionName || '(anonym)'}`
  return `${quelleKurz(o.source)}:${o.line} ${o.name || functionName || '(anonym)'}`
}

const LEERLAUF = /^\((idle|program|garbage collector|root)\)$/

/**
 * V8-Profil (Profiler.stop) → Eigenzeit je Funktion in ms im Fenster [von, bis) der Seitenzeitleiste.
 * `profilEndeMs` = Seitenzeit beim Stopp; das Profil endet dort (Anfang = Ende − Dauer, auf wenige ms genau).
 */
export function eigenzeiten(profil, profilEndeMs, nachschlagen, von = 0, bis = Infinity) {
  const knoten = new Map(profil.nodes.map((n) => [n.id, n.callFrame]))
  const dauerMs = (profil.endTime - profil.startTime) / 1000
  let t = 0
  const je = new Map()
  profil.samples.forEach((id, i) => {
    t += profil.timeDeltas[i] ?? 0
    const zeit = profilEndeMs - dauerMs + t / 1000
    const dt = (profil.timeDeltas[i + 1] ?? 1000) / 1000
    const cf = knoten.get(id)
    if (zeit < von || zeit >= bis || !cf || LEERLAUF.test(cf.functionName)) return
    const name = funktionsName(cf, nachschlagen)
    je.set(name, (je.get(name) ?? 0) + dt)
  })
  return je
}

/** Sortierte Spitzenliste [name, ms] aus einer Map. */
export const spitzen = (je, n) => [...je].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n)

/** Mehrere Profil-Maps → je Funktion der Median (fehlend = 0). */
export function profileMedian(maps) {
  const namen = new Set(maps.flatMap((m) => [...m.keys()]))
  return new Map([...namen].map((n) => [n, median(maps.map((m) => m.get(n) ?? 0))]))
}

/**
 * Precise Coverage (Profiler.takePreciseCoverage().result) → Aufrufe je gesuchter Funktion.
 * Treffer ist jede Funktion, deren Bündelname ODER Quellkartenname (hinter dem Leerzeichen von „Datei:Zeile Name“) dem gesuchten
 * Namen gleicht; Summe über alle Treffer, die Einzelstellen bleiben stehen. `stelle(url, offset)` → { line, column } oder null.
 */
export function aufrufZaehler(abdeckung, gesucht, nachschlagen, stelle) {
  const aus = new Map(gesucht.map((g) => [g, { name: g, aufrufe: 0, stellen: [] }]))
  for (const skript of abdeckung) {
    if (!skript.url) continue
    for (const f of skript.functions) {
      const r = f.ranges?.[0]
      if (!r?.count || !f.functionName) continue
      const st = stelle(skript.url, r.startOffset) ?? { line: 0, column: 0 }
      const ort = funktionsName({ url: skript.url, functionName: f.functionName, lineNumber: st.line, columnNumber: st.column }, nachschlagen)
      const quellName = ort.slice(ort.indexOf(' ') + 1)
      for (const g of gesucht) {
        if (f.functionName !== g && quellName !== g) continue
        const e = aus.get(g)
        e.aufrufe += r.count
        e.stellen.push({ ort, aufrufe: r.count })
      }
    }
  }
  return [...aus.values()]
}

/**
 * Coverage-Offset einer Funktionsdeklaration zeigt auf „function“, die Quellkarte kennt den Namen aber erst an der Kennung dahinter:
 * springt über „[async] function[*] “, sonst bleibt der Offset. Bei einer Pfeilfunktion zeigt er auf Parameter oder Klammer
 * (die Quellkarte hat dort keinen Namen): zurück zur Kennung vor „=“ oder „:“ (`const f = (x) =>`, `f: x =>`), sonst bleibt der Offset.
 */
export function nameOffset(text, offset) {
  const m = /^(?:async\s+)?function\*?\s*/.exec(text.slice(offset, offset + 24))
  return m ? offset + m[0].length : pfeilKennung(text, offset) ?? offset
}

/** Beginn der Kennung vor einer Pfeilfunktion, die bei `offset` beginnt (Zuweisung oder Eigenschaft); sonst null (anonym, keine Pfeilfunktion). */
function pfeilKennung(text, offset) {
  let i = offset + (/^async(?![\w$])\s*/.exec(text.slice(offset, offset + 12))?.[0].length ?? 0)
  if (text[i] === '(') {
    for (let tiefe = 0; i < text.length; i++) {
      if (text[i] === '(') tiefe++
      else if (text[i] === ')' && --tiefe === 0) { i++; break }
    }
  } else i += /^[\w$]*/.exec(text.slice(i, i + 64))[0].length
  if (!/^\s*=>/.test(text.slice(i, i + 12))) return null
  const von = Math.max(0, offset - 80)
  const davor = /([\w$]+)\s*[=:]\s*$/.exec(text.slice(von, offset))
  return davor ? von + davor.index : null
}

/** Zeichenabstand im Quelltext → { line (ab 0), column } wie im V8-callFrame. */
export function offsetZuStelle(text, offset) {
  const davor = text.slice(0, offset)
  const line = davor.split('\n').length - 1
  return { line, column: offset - (davor.lastIndexOf('\n') + 1) }
}

/** Kommandozeile → Einstellungen (Fehlertext statt Absturz bei unbekanntem Schalter). */
export function argsLesen(argv) {
  const e = { dist: null, route: 'kalender', titel: null, laeufe: 5, drossel: 4, dauer: 9000, profilLaeufe: 1, zaehle: [], liste: '.ak-oeffnen', top: 15, json: false, grenze: null, speicher: null }
  const wert = { '--route': 'route', '--titel': 'titel', '--laeufe': 'laeufe', '--drossel': 'drossel', '--dauer': 'dauer', '--profil-laeufe': 'profilLaeufe', '--liste': 'liste', '--top': 'top', '--zaehle': 'zaehle', '--grenze': 'grenze', '--speicher': 'speicher' }
  const zahlen = new Set(['laeufe', 'drossel', 'dauer', 'profilLaeufe', 'top', 'grenze'])
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') e.json = true
    else if (wert[a]) {
      const roh = argv[++i]
      if (roh === undefined) return { fehler: `${a} braucht einen Wert` }
      const feld = wert[a]
      if (feld === 'zaehle') e.zaehle = roh.split(',').map((s) => s.trim()).filter(Boolean)
      else if (zahlen.has(feld)) {
        const z = Number(roh)
        if (!Number.isFinite(z) || z < 0) return { fehler: `${a}: Zahl erwartet, bekam „${roh}“` }
        e[feld] = z
      } else e[feld] = roh
    } else if (a.startsWith('--')) return { fehler: `unbekannter Schalter ${a}` }
    else if (e.dist === null) e.dist = a
    else return { fehler: `zu viele Angaben: ${a}` }
  }
  if (!e.dist) return { fehler: 'dist-Ordner fehlt' }
  if (e.laeufe < 1) return { fehler: '--laeufe mindestens 1' }
  if (e.route === 'titel' && !e.titel) return { fehler: 'Route titel braucht --titel <Adresse-des-Titels>' }
  return e
}

const ROUTEN = { kalender: '#/woche', datenbank: '#/datenbank' }

/** Route → Hash der Seite („titel“ → Datenbank mit Detail, sonst benannte Route oder roher Hash „#/…“). */
export function routeHash(route, titel) {
  if (route === 'titel') return `#/datenbank?t=${encodeURIComponent(titel)}`
  if (ROUTEN[route]) return ROUTEN[route]
  return route.startsWith('#') ? route : `#/${route}`
}

/** Anzahl der Einträge einer Spitzenliste [[„Datei:Zeile Name“, ms]], die unaufgelöst als „(anonym)“ dastehen (native Einträge nicht). */
export const anonymeZaehlen = (top) => top.filter(([name]) => name.endsWith(' (anonym)') && !name.startsWith('(nativ) ')).length

const ms = (x) => `${Math.round(x)} ms`

/** Ergebnis → Textbericht. */
export function bericht(erg) {
  const z = erg.zusammen
  const zeile = (name, k) => `  ${name.padEnd(22)} ${ms(k.median).padStart(8)}   (Spanne ${Math.round(k.spanne[0])}–${Math.round(k.spanne[1])})`
  const kopf = [
    `Hauptthread-Messung · ${erg.route} · ${z.laeufe} Läufe · CPU ${erg.drossel}× gedrosselt`,
    erg.speicher ? `Speicher: ${erg.speicher.datei} (${erg.speicher.schluessel.length} Schlüssel: ${erg.speicher.schluessel.join(', ')})` : 'Speicher: leer (frischer Besucher)',
    zeile('FCP', z.fcp),
    zeile('TBT nach FCP', z.tbt),
    zeile('  Phase Start', z.start),
    zeile('  Phase Nachladen', z.nachladen),
    `  Long Tasks nach FCP    ${String(z.anzahl.median).padStart(8)}   längster ${ms(z.laengster.median)}`,
    `  Grenze Start/Nachladen = erste Liste (${erg.listeSelektor}), Median ${erg.ersteListeMedian === null ? 'nie erschienen' : ms(erg.ersteListeMedian)}`,
  ]
  if (erg.top.length) kopf.push(`Eigenzeit je Funktion (Profil, ${erg.profilLaeufe} Lauf/Läufe, ab FCP, ms):`, ...erg.top.map(([n, v]) => `  ${String(Math.round(v)).padStart(6)}  ${n}`), `Unaufgelöst: ${anonymeZaehlen(erg.top)} von ${erg.top.length} Einträgen stehen als „(anonym)“ da (Quellkarte ohne Namen an der Stelle)`)
  if (erg.zaehler.length) kopf.push('Aufrufe (Precise Coverage, 1 Lauf):', ...erg.zaehler.map((x) => `  ${String(x.aufrufe).padStart(8)}  ${x.name}`))
  kopf.push(`Fremde Anfragen blockiert (Bilder durch 1-Pixel-GIF ersetzt, Rest abgebrochen): ${erg.fremdAbgebrochen}; nach außen gegangen: 0`)
  return kopf.join('\n')
}
