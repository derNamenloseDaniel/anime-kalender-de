/**
 * Anker der Mutationslisten neu verankern. Die Kommandozeile fasst nur an, was sonst nicht oder falsch träfe: Bei einer einzigen Fundzeile oder passendem `zeilentext`
 * ist die Nummer nur ein Hinweis, der Eintrag bleibt samt Namen (28.12.2026: fünf PRs standen gleichzeitig im Konflikt, fast nur wegen nachgezogener Nummern).
 * Jeder angefasste mehrdeutige Anker bekommt einen `zeilentext` (`zeilentextFuer`) und übersteht damit die nächste Verschiebung. `--umschreiben` (`alles`) zieht zusätzlich
 * jede Nummer samt Namen nach und gibt allen mehrdeutigen Ankern einen `zeilentext`. Der Rest dieses Texts beschreibt, wie die Ist-Zeile gefunden wird:
 * jeder Anker bekommt die Ist-Zeile, die `findeStelle` (tools/mutationslaeufer.mjs, dieselbe Suche wie Läufer und Wächter) für ihn findet.
 * Nur der Wert von `zeile` wird ersetzt (der Name zieht in ziehNamenNach mit, N-525), der Listentext bleibt sonst byte-gleich. Anker auf der richtigen Zeile oder in
 * anderen Dateien bleiben; nicht gefundene und mehrdeutige Anker (auch ohne `zeile`, N-485) bleiben ebenfalls unberührt und kommen mit je einer Meldung zurück.
 * Beide Listenformate (Anker mit `datei`/`zeile` oben im Mutanten oder in `aenderungen`) liest dieselbe Objektsuche; auch neue Listen des Zweigs
 * werden nachgezogen (N-485: die Ist-Zeile ist immer die der Suche, ein Anker im Endstand bleibt unberührt).
 * Mit Bezugsstand (N73, nur die Kommandozeile): ein Suchtext auf mehreren Zeilen folgt der Zeile, auf der er beim Eintragen in die Liste stand, auch wenn die alte `zeile` zufällig noch passt (tools/mutationsanker-bezug.mjs).
 * Mehrdeutiger Suchtext (mehrere Fundstellen), dessen `zeile` keine mehr trifft: gilt nur der einzige Treffer im Nachbarbereich (NACHBARBEREICH Zeilen) der alten `zeile` (N-766;
 * vorher der nächste, N-344, was bei kurzem oder doppeltem Text still auf die falsche Zeile rutschte); sonst (mehrere Treffer im Nachbarbereich) gilt der Treffer, bei dem der alte Abstand zu den eindeutig
 * verankerten Nachbarankern derselben Datei am besten erhalten bleibt (N-837, waehleNachAbstand); bei Gleichstand oder ohne Nachbarn keine Wahl: Meldung „mehrdeutig: <liste>#<name> Kandidaten Zeile a, b“, der Anker bleibt, Exit 1.
 * Aufruf: node tools/mutationsanker.mjs --ankern [<datei>]   (ohne <datei> alle Anker aller Listen; Exit 1, wenn ein Anker nicht verankert werden kann)
 */
import { findeStelle, normalisierePfad, trefferZeilen, zeileVon, zeilentextFuer } from './mutationslaeufer.mjs'
import { objektSpannen, setzeOrt } from './mutationsanker-schieben.mjs'
import { REGEL_DATEI, REGEL_MUSTER } from './mutantenname-regelzeile.mjs'

const MEHRDEUTIG = 'mehrdeutig: '

/** Nachbarbereich (Zeilen vor und nach der alten `zeile`), in dem genau ein Treffer liegen muss, damit ein mehrdeutiger Anker verschoben wird (N-766). */
export const NACHBARBEREICH = 30

/** Treffer im Nachbarbereich der alten `zeile`; nur genau einer gilt als eindeutig (sonst null): der „nächste“ Treffer rutschte bei kurzem oder doppeltem Suchtext still auf die falsche Zeile (N-766). */
export function eindeutigeZeile(zeilen, soll) {
  const nah = zeilen.filter((z) => Math.abs(z - soll) <= NACHBARBEREICH)
  return nah.length === 1 ? nah[0] : null
}

/** Stelle eines Ankers: findeStelle; trifft die `zeile` bei mehreren Fundstellen keinen Treffer mehr, gilt der einzige Treffer im Nachbarbereich der alten `zeile`, sonst Abbruch (`kandidaten`: die Treffer im Nachbarbereich, ohne solche alle). */
function stelleDesAnkers(quelle, a) {
  const stelle = findeStelle(quelle, a)
  if (!stelle.fehler?.startsWith('nicht gefunden auf Zeile')) return stelle
  const zeilen = trefferZeilen(quelle, a)
  const ist = eindeutigeZeile(zeilen, a.zeile)
  if (ist === null) {
    const nah = zeilen.filter((z) => Math.abs(z - a.zeile) <= NACHBARBEREICH)
    return { fehler: stelle.fehler, kandidaten: nah.length ? nah : zeilen }
  }
  // Fehler der Stelle (z. B. zwei Treffer auf der nächsten Zeile ohne nr) bleibt im Ergebnis stehen, `verrutscht` wird dann nie gelesen.
  return { ...findeStelle(quelle, { ...a, zeile: ist }), verrutscht: { ist } }
}

/**
 * Stelle eines Ankers samt Bezugsstand (N73, `bezug(anker, quelle)` aus tools/mutationsanker-bezug.mjs): steht der Suchtext auf mehreren Zeilen, folgt der Anker
 * der Zeile, auf der er zuletzt richtig stand, auch wenn die alte Nummer zufällig noch passt. Ist die Nachfolgezeile nicht eindeutig und die alte Nummer
 * passte nur noch zufällig, bleibt er stehen und wird gemeldet (`unklar`); findet schon die übliche Suche die Stelle nicht, gilt deren Regel im Umfeld der Zeile, an
 * der die von damals heute läge (`nahe`; die alte Nummer selbst kann seit Langem überholt sein). Ein `zeilentext`, der noch passt, entscheidet allein; passt er
 * nicht mehr, sagt der Verlauf, wohin die Zeile ging; ohne klare Antwort bleibt der Anker und wird gemeldet.
 */
function stelleMitBezug(quelle, anker, bezug) {
  if (!brauchtBezug(quelle, anker)) return stelleDesAnkers(quelle, anker)
  const { zeilentext, ...a } = anker
  const bewegt = (zeile) => ({ ...findeStelle(quelle, { ...a, zeile }), verrutscht: { ist: zeile } })
  const ueblich = stelleDesAnkers(quelle, a)
  const b = bezug?.(a, quelle)
  if (!b) return zeilentext === undefined || ueblich.fehler ? ueblich : bewegt(zeileVon(quelle, ueblich.index))
  if (b.zeile !== undefined) return b.zeile === a.zeile && zeilentext === undefined ? ueblich : bewegt(b.zeile)
  if (zeilentext !== undefined || (!ueblich.fehler && !ueblich.verrutscht)) return { fehler: 'unklar', unklar: b.unklar }
  return { ...stelleDesAnkers(quelle, { ...a, zeile: b.nahe }), ohneNachbarn: true }
}

/** Findet die Suche den Anker, ohne dass die Nummer mitentscheidet (eine einzige Fundzeile oder passender `zeilentext`)? */
const nummerEgal = (quelle, a) => !findeStelle(quelle, a).fehler && (a.zeilentext !== undefined || trefferZeilen(quelle, a).length < 2)

/** Entscheidet die Nummer mit, oder passt der `zeilentext` nicht mehr: Dann sagt erst der Verlauf, welche Fundstelle gemeint war. */
const brauchtBezug = (quelle, a) => a.zeile !== undefined && a.suche !== '@ENDE' && trefferZeilen(quelle, a).length > 0 && !nummerEgal(quelle, a)

/** Ist `a` (ein JSON-Objekt aus der Liste) ein Anker? */
const istAnker = (a) => typeof a.datei === 'string' && typeof a.suche === 'string' && typeof a.ersetze === 'string' && (a.zeile === undefined || Number.isInteger(a.zeile))

/** Alle Anker der Listen, die einen Bezugsstand brauchen (`brauchtBezug`), als [{ liste, a }]: tools/mutationsanker-bezug.mjs holt sie gesammelt. */
export function mehrfachAnker(listen, lies, nurDatei = null, cwd = process.cwd()) {
  const nurPfad = nurDatei === null ? null : normalisierePfad(nurDatei, cwd)
  return listen.flatMap((liste) => {
    const text = lies(liste)
    if (text === null) return []
    return objektSpannen(text).flatMap(([von, bis]) => {
      const a = JSON.parse(text.slice(von, bis))
      if (!istAnker(a) || (nurPfad !== null && normalisierePfad(a.datei, cwd) !== nurPfad)) return []
      const quelle = lies(a.datei)
      return quelle !== null && brauchtBezug(quelle, a) ? [{ liste, a }] : []
    })
  })
}

/**
 * Wahl unter mehreren Kandidaten (N-837): der Anker behält den Abstand zu seinen Nachbarankern derselben Datei. `nachbarn` = { alt, neu } der eindeutig verankerten Anker; gewählt wird der Kandidat, dessen
 * Abstand zum vorigen (alt <= `alt`) und zum nächsten Nachbarn (alt > `alt`) die kleinste Gesamtabweichung vom alten Abstand hat. Rückgabe { zeile } bei genau einem Besten,
 * { gleich: [Zeilen] } bei Gleichstand (keine Wahl), null ohne Nachbarn oder ohne zwei Kandidaten.
 */
export function waehleNachAbstand(kandidaten, alt, nachbarn) {
  if (kandidaten.length < 2) return null
  const vor = nachbarn.filter((n) => n.alt <= alt).sort((x, y) => y.alt - x.alt)[0]
  const nach = nachbarn.filter((n) => n.alt > alt).sort((x, y) => x.alt - y.alt)[0]
  if (!vor && !nach) return null
  const abweichung = (c) => (vor ? Math.abs(c - vor.neu - (alt - vor.alt)) : 0) + (nach ? Math.abs(nach.neu - c - (nach.alt - alt)) : 0)
  const werte = kandidaten.map((c) => ({ c, w: abweichung(c) }))
  const best = Math.min(...werte.map((x) => x.w))
  const beste = werte.filter((x) => x.w === best).map((x) => x.c)
  return beste.length === 1 ? { zeile: beste[0] } : { gleich: beste }
}

/** Stelle eines mehrdeutigen Ankers über die Nachbaranker (waehleNachAbstand; Anker mit demselben Suchtext zählen nicht, sie konkurrieren um dieselben Treffer): nur Kandidaten im Nachbarbereich zählen; null = keine Wahl, mit `gleichwertig` = Gleichstand (Meldung nennt die Zeilen, Anker bleibt). */
function waehleNachNachbarn(e, eintraege, cwd, quelle) {
  const nah = e.stelle.kandidaten.filter((z) => Math.abs(z - e.a.zeile) <= NACHBARBEREICH)
  const pfad = normalisierePfad(e.a.datei, cwd)
  const nachbarn = eintraege
    .filter((x) => x !== e && !x.stelle.kandidaten && !x.stelle.fehler && x.a.zeile !== undefined && x.a.suche !== e.a.suche && normalisierePfad(x.a.datei, cwd) === pfad)
    .map((x) => ({ alt: x.a.zeile, neu: x.stelle.verrutscht?.ist ?? x.a.zeile }))
  const w = waehleNachAbstand(nah, e.a.zeile, nachbarn)
  if (w === null) return null
  if (w.gleich) return { ...e.stelle, gleichwertig: w.gleich }
  return { ...findeStelle(quelle, { ...e.a, zeile: w.zeile }), verrutscht: { ist: w.zeile } }
}

/** Der Eintrag mit neuem Ort oder unverändert: Anker ohne `zeile` und (außer bei `alles`) solche, die ohne ihre Nummer treffen, bleiben. */
function neuerOrt(quelle, { a, stueck }, stelle, alles) {
  if (a.zeile === undefined || (!alles && (!stelle.verrutscht || nummerEgal(quelle, a)))) return stueck
  const zeile = stelle.verrutscht?.ist ?? a.zeile
  const zeilentext = zeilentextFuer(quelle, a, zeile)
  return zeile === a.zeile && zeilentext === (a.zeilentext ?? null) ? stueck : setzeOrt(stueck, zeile, zeilentext)
}

/**
 * Verankert die Anker eines Listentexts neu. `lies(pfad)` liefert den Text der Quelldatei oder null; `nurDatei` (optional) beschränkt auf eine Zieldatei.
 * `alles` = auch Anker, die ohne ihre Nummer treffen (`--umschreiben`), sonst bleiben sie unberührt.
 * Rückgabe: { text, geaendert, fehler } mit geaendert = Zahl der Anker mit neuem Ort (`zeile`, `zeilentext`) und fehler = eine Zeile je Anker, der nicht verankert werden konnte.
 */
export function ankereListeText(listeText, lies, nurDatei = null, cwd = process.cwd(), bezug = null, alles = false) {
  const nurPfad = nurDatei === null ? null : normalisierePfad(nurDatei, cwd)
  const fehler = []
  let geaendert = 0
  let ergebnis = ''
  let ende = 0
  const spannen = objektSpannen(listeText)
  const eintraege = []
  for (const [i, [von, bis]] of spannen.entries()) {
    const stueck = listeText.slice(von, bis)
    const a = JSON.parse(stueck)
    if (!istAnker(a)) continue
    if (nurPfad !== null && normalisierePfad(a.datei, cwd) !== nurPfad) continue
    const quelle = lies(a.datei)
    eintraege.push({ i, von, bis, stueck, a, stelle: quelle === null ? { fehler: 'Datei fehlt' } : stelleMitBezug(quelle, a, bezug) })
  }
  const mutantName = (i) => {
    const objekte = spannen.map(([v, b]) => JSON.parse(listeText.slice(v, b)))
    return objekte[namensTraeger(spannen, objekte, i)]?.name ?? '?'
  }
  for (const e of eintraege) {
    const { i, von, bis, stueck, a } = e
    let stelle = e.stelle
    if (stelle.unklar) {
      const wohin = stelle.unklar.length ? `Kandidaten Zeile ${stelle.unklar.join(', ')}` : 'keine Nachfolgezeile'
      fehler.push(`${MEHRDEUTIG}#${mutantName(i)} ${wohin} (${a.datei}, Anker „${a.suche.slice(0, 60)}“, ${a.zeilentext === undefined ? `alte zeile ${a.zeile} passt nur noch zufällig` : 'zeilentext passt nicht mehr'}: die Zeile von damals ist geändert oder weg)`)
      continue
    }
    if (stelle.kandidaten && !stelle.ohneNachbarn) stelle = waehleNachNachbarn(e, eintraege, cwd, lies(a.datei)) ?? stelle
    if (stelle.kandidaten) {
      fehler.push(`${MEHRDEUTIG}#${mutantName(i)} Kandidaten Zeile ${stelle.kandidaten.join(', ')} (${a.datei}, Anker „${a.suche.slice(0, 60)}“, alte zeile ${a.zeile})${stelle.gleichwertig ? `; Abstand zu den Nachbarankern gleich für Zeile ${stelle.gleichwertig.join(', ')}` : ''}`)
      continue
    }
    if (stelle.fehler) {
      fehler.push(`${a.datei}: Anker „${a.suche.slice(0, 60)}“ (${a.zeile === undefined ? 'ohne zeile' : `zeile ${a.zeile}`}) bleibt: ${stelle.fehler}`)
      continue
    }
    const neu = neuerOrt(lies(a.datei), e, stelle, alles)
    if (neu === stueck) continue
    geaendert++
    ergebnis += listeText.slice(ende, von) + neu
    ende = bis
  }
  return { text: ergebnis + listeText.slice(ende), geaendert, fehler }
}

/** Alle Listen außer `ausgelassen` (neue Listen des Zweigs): geänderte schreibt `schreibe(liste, text)`. Rückgabe: { geaendert, fehler (Zeilen mit Listenname), namenMit, namenOhne (Namen mit `datei:zeile`, N-525: ziehNamenNach) }. */
export function ankereAlle(listen, lies, schreibe, ausgelassen = new Set(), nurDatei = null, bezug = null, alles = false) {
  let geaendert = 0, namenMit = 0, namenOhne = 0
  const fehler = []
  for (const name of listen) {
    if (ausgelassen.has(name)) continue
    const text = lies(name)
    if (text === null) continue
    const r = ankereListeText(text, lies, nurDatei, process.cwd(), bezug && ((a, quelle) => bezug(name, a, quelle)), alles)
    const n = ziehNamenNach(text, r.text)
    geaendert += r.geaendert
    namenMit += n.namenMit
    namenOhne += n.namenOhne
    fehler.push(...r.fehler.map((f) => (f.startsWith(MEHRDEUTIG) ? `${MEHRDEUTIG}${name}${f.slice(MEHRDEUTIG.length)}` : `${name}: ${f}`)))
    if (n.text !== text) schreibe(name, n.text)
  }
  return { geaendert, fehler, namenMit, namenOhne }
}

const NAME_MUSTER = /([\w./-]+\.[A-Za-z0-9]+):(\d+)(?:([-–])(\d+))?/g
const NAME_SCHLUESSEL = /"name"\s*:\s*("(?:[^"\\]|\\.)*")/g
const dateiname = (pfad) => pfad.split(/[\\/]/).pop()

/**
 * Zieht die `datei:zeile`-Nennungen im Rohtext eines Namens (JSON-Stringliteral samt Anführungszeichen) mit: steht dort dieselbe Datei (Dateiname, Ordner egal)
 * mit `alt` (oder einem Bereich `von-bis`, der `alt` enthält), verschieben sich die Zahlen um `neu - alt`. Nennungen anderer Dateien oder mit anderer Zahl bleiben,
 * ebenso eine Verschiebung unter Zeile 1. `verschiebungen` = Liste { datei, alt, neu }; rein, der Rest des Textes bleibt byte-gleich.
 */
export function ziehNamenMit(nameRoh, verschiebungen) {
  const dateiZiehen = nameRoh.replace(NAME_MUSTER, (voll, datei, von, strich, bis) => {
    const v = Number(von)
    const b = bis === undefined ? v : Number(bis)
    const s = verschiebungen.find((x) => dateiname(x.datei) === dateiname(datei) && x.alt >= v && x.alt <= b)
    if (!s || v + s.neu - s.alt < 1) return voll
    const d = s.neu - s.alt
    return `${datei}:${v + d}${bis === undefined ? '' : strich + (b + d)}`
  })
  // Namen „Regel:Zeile“ (N-574, „DD-15:88“): nur Verschiebungen einer Regel-Datei unter tools/daten-detektiv/ (REGEL_DATEI) zählen, sonst wie oben.
  return dateiZiehen.replace(REGEL_MUSTER, (voll, regel, von, bis) => {
    const v = Number(von)
    const b = bis === undefined ? v : Number(bis)
    const s = verschiebungen.find((x) => REGEL_DATEI.test(x.datei.replaceAll('\\', '/')) && x.alt >= v && x.alt <= b)
    if (!s || v + s.neu - s.alt < 1) return voll
    const d = s.neu - s.alt
    return `${regel}:${v + d}${bis === undefined ? '' : voll.slice(regel.length + 1).match(/[-–]/)[0] + (b + d)}`
  })
}

/** Ort des Namens eines Mutanten im Listentext: { pos, roh } des Stringliterals (erste `"name"`-Fundstelle im Objekt, deren Wert der geparste Name ist) oder null. */
export function nameOrt(listeText, von, bis, name) {
  for (const m of listeText.slice(von, bis).matchAll(NAME_SCHLUESSEL)) {
    if (JSON.parse(m[1]) === name) return { pos: von + m.index + m[0].length - m[1].length, roh: m[1] }
  }
  return null
}

/** Das Objekt, das den Namen zum Anker i trägt: das kleinste Objekt mit `name`, das den Anker umschließt oder er selbst ist (flaches Format: `name` im Anker; sonst der Mutant mit `aenderungen`); -1 ohne. */
export function namensTraeger(spannen, objekte, i) {
  let best = -1
  spannen.forEach(([v, b], j) => {
    if (v > spannen[i][0] || b < spannen[i][1] || typeof objekte[j].name !== 'string') return
    if (best < 0 || b - v < spannen[best][1] - spannen[best][0]) best = j
  })
  return best
}

/**
 * Zieht in `neuText` (das Ergebnis von ankereListeText für `altText`, gleiche Objekte, nur andere `zeile`-Zahlen) die `datei:zeile`-Nennungen in den Mutantennamen mit (N-525):
 * ist ein Anker von zeile alt auf neu gewandert und nennt der Name seines Mutanten dieselbe Datei mit alt (oder einem Bereich, der alt enthält), wandern die Zahlen um dieselbe Differenz.
 * Namen ohne Muster, mit anderer Datei oder mit Zahl ungleich alt bleiben und werden nur gezählt. Rückgabe: { text, namenMit, namenOhne } mit namenMit = Zahl der gezogenen Namen,
 * namenOhne = Zahl der Mutanten mit verschobenem Anker, deren Name unberührt blieb. Nur die Namenszahlen ändern sich, der Rest des Textes bleibt byte-gleich.
 */
export function ziehNamenNach(altText, neuText) {
  const altSpannen = objektSpannen(altText)
  const spannen = objektSpannen(neuText)
  if (altSpannen.length !== spannen.length) return { text: neuText, namenMit: 0, namenOhne: 0 }
  const alt = altSpannen.map(([von, bis]) => JSON.parse(altText.slice(von, bis)))
  const objekte = spannen.map(([von, bis]) => JSON.parse(neuText.slice(von, bis)))
  const traeger = new Map()
  objekte.forEach((a, i) => {
    if (typeof a.datei !== 'string' || !Number.isInteger(a.zeile) || !Number.isInteger(alt[i].zeile) || a.zeile === alt[i].zeile) return
    const t = namensTraeger(spannen, objekte, i)
    if (t >= 0) traeger.set(t, [...(traeger.get(t) ?? []), { datei: a.datei, alt: alt[i].zeile, neu: a.zeile }])
  })
  let namenMit = 0
  let namenOhne = 0
  const edits = []
  for (const [t, verschiebungen] of traeger) {
    const ort = nameOrt(neuText, spannen[t][0], spannen[t][1], objekte[t].name)
    const neuRoh = ort && ziehNamenMit(ort.roh, verschiebungen)
    if (ort && neuRoh !== ort.roh) {
      namenMit++
      edits.push({ von: ort.pos, bis: ort.pos + ort.roh.length, neu: neuRoh })
    } else namenOhne++
  }
  let ergebnis = ''
  let ende = 0
  for (const e of edits.sort((x, y) => x.von - y.von)) {
    ergebnis += neuText.slice(ende, e.von) + e.neu
    ende = e.bis
  }
  return { text: ergebnis + neuText.slice(ende), namenMit, namenOhne }
}
