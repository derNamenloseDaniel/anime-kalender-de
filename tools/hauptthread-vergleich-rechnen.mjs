/**
 * Reine Rechnung für tools/hauptthread-vergleich.mjs (kein Browser, keine Dateien): Paar-Differenzen B−A je Kennzahl (TBT, Eigenzeit
 * je benannter Funktion), Median, Spanne, Vorzeichentest, Urteil, Kommandozeile, Textbericht.
 *
 * Urteil (fest): Pro Paar zählt nur das Vorzeichen von B−A, Gleichstand zählt für keine Seite. „besser“ = B kleiner als A in so vielen
 * Paaren, dass ein einseitiger Vorzeichentest (Münzwurf 50:50) höchstens 1/16 Wahrscheinlichkeit hat: 6 von 7, 7 von 8, 8 von 9 und 10.
 * „schlechter“ ebenso mit B größer. Sonst „im Rauschen“; unter 4 Paaren ist nie ein Urteil möglich.
 */
import { median, spanne } from './hauptthread-auswertung.mjs'

export const PAARE_STANDARD = 7

/** Reihenfolge im Paar i (ab 0): gerade A zuerst, ungerade B zuerst, damit eine Laständerung nicht immer dieselbe Seite trifft. */
export const reihenfolge = (i) => (i % 2 ? ['b', 'a'] : ['a', 'b'])

/** Kleinste Trefferzahl k von n Paaren, deren Wahrscheinlichkeit bei Münzwurf höchstens 1/16 ist (null: bei n nie erreichbar). */
export function schwelle(n) {
  let ueber = 0 // Summe der Binomialkoeffizienten C(n, j) für j >= k, von hinten aufgebaut
  let koeff = 1 // C(n, n)
  let kleinste = null
  for (let k = n; k >= 1; k--) {
    ueber += koeff
    if (ueber * 16 > 2 ** n) break
    kleinste = k
    koeff = (koeff * k) / (n - k + 1) // C(n, k-1) aus C(n, k)
  }
  return kleinste
}

/** Differenzen B−A → 'besser' | 'schlechter' | 'im Rauschen'. */
export function urteil(diffs) {
  const k = schwelle(diffs.length)
  if (k === null) return 'im Rauschen'
  if (diffs.filter((d) => d < 0).length >= k) return 'besser'
  if (diffs.filter((d) => d > 0).length >= k) return 'schlechter'
  return 'im Rauschen'
}

/**
 * Eigenzeit einer Funktion aus der Spitzenliste [[„Datei:Zeile Name“, ms]]: Summe über alle Stellen mit diesem Namen. Treffer ist der
 * ganze Schlüssel, der Name hinter dem ersten Leerzeichen oder „Datei Name“ ohne Zeile (für namenlose Funktionen: „reihen-spur.tsx
 * (anonym)“ summiert alle namenlosen Funktionen der Datei; die Zeile fehlt, weil sie sich je Bau verschiebt).
 */
export function eigenzeitSumme(top, name) {
  let summe = 0
  for (const [schluessel, ms] of top) {
    const ohneZeile = schluessel.replace(/:\d+ /, ' ')
    if (schluessel === name || schluessel.slice(schluessel.indexOf(' ') + 1) === name || (name.includes(' ') && ohneZeile.endsWith('/' + name))) summe += ms
  }
  return summe
}

/** Ergebnis eines Messlaufs (hauptthread-messen --json) → { tbt, funktionen: { name: ms } }. */
export function paarWerte(erg, funktionen) {
  return { tbt: erg.zusammen.tbt.median, funktionen: Object.fromEntries(funktionen.map((f) => [f, eigenzeitSumme(erg.top, f)])) }
}

/** Namen der Kennzahlen: TBT, dann die Funktionen des ersten Paars in dessen Reihenfolge. */
export const kennzahlen = (paare) => ['TBT', ...Object.keys(paare[0]?.a.funktionen ?? {})]

/** Paare [{ a, b }] (je { tbt, funktionen }) → je Kennzahl Differenzen B−A, Median, Spanne, Zählung und Urteil. */
export function vergleiche(paare) {
  return kennzahlen(paare).map((name) => {
    const wert = (lauf) => (name === 'TBT' ? lauf.tbt : lauf.funktionen[name])
    const diffs = paare.map((p) => wert(p.b) - wert(p.a))
    return {
      name,
      diffs,
      median: median(diffs),
      spanne: spanne(diffs),
      besser: diffs.filter((d) => d < 0).length,
      schlechter: diffs.filter((d) => d > 0).length,
      gleich: diffs.filter((d) => d === 0).length,
      paare: diffs.length,
      urteil: urteil(diffs),
    }
  })
}

/** Kommandozeile → Einstellungen (Fehlertext statt Absturz). */
export function argsLesen(argv) {
  const e = { distA: null, distB: null, route: 'kalender', titel: null, paare: PAARE_STANDARD, funktion: [], drossel: 4, dauer: 9000, speicher: null, json: false }
  const wert = { '--route': 'route', '--titel': 'titel', '--paare': 'paare', '--funktion': 'funktion', '--drossel': 'drossel', '--dauer': 'dauer', '--speicher': 'speicher' }
  const zahlen = new Set(['paare', 'drossel', 'dauer'])
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--json') e.json = true
    else if (wert[a]) {
      const roh = argv[++i]
      if (roh === undefined) return { fehler: `${a} braucht einen Wert` }
      const feld = wert[a]
      if (feld === 'funktion') e.funktion = roh.split(',').map((s) => s.trim()).filter(Boolean)
      else if (zahlen.has(feld)) {
        const z = Number(roh)
        if (!Number.isFinite(z) || z < 0) return { fehler: `${a}: Zahl erwartet, bekam „${roh}“` }
        e[feld] = z
      } else e[feld] = roh
    } else if (a.startsWith('--')) return { fehler: `unbekannter Schalter ${a}` }
    else if (e.distA === null) e.distA = a
    else if (e.distB === null) e.distB = a
    else return { fehler: `zu viele Angaben: ${a}` }
  }
  if (!e.distA || !e.distB) return { fehler: 'zwei dist-Ordner nötig (A und B)' }
  if (e.paare < 1) return { fehler: '--paare mindestens 1' }
  if (e.route === 'titel' && !e.titel) return { fehler: 'Route titel braucht --titel <Adresse-des-Titels>' }
  return e
}

/** Argumente für `node` → hauptthread-messen.mjs: ein Lauf plus ein Profil, volle Liste, JSON. */
export function messArgs(dist, einst) {
  return [
    'tools/hauptthread-messen.mjs', dist, '--route', einst.route,
    ...(einst.titel ? ['--titel', einst.titel] : []),
    '--drossel', String(einst.drossel), '--dauer', String(einst.dauer),
    ...(einst.speicher ? ['--speicher', einst.speicher] : []),
    '--laeufe', '1', '--profil-laeufe', '1', '--top', '100000', '--json',
  ]
}

const ms = (x) => `${Math.round(x)} ms`

/** Ergebnis { route, drossel, paare, kennzahlen } → Textbericht. */
export function bericht(erg) {
  const reihen = Array.from({ length: erg.paare }, (_, i) => reihenfolge(i).join(',').toUpperCase()).join(' · ')
  const k = schwelle(erg.paare)
  const breite = Math.max(8, ...erg.kennzahlen.map((z) => z.name.length))
  const zeilen = [`Hauptthread-Vergleich · ${erg.route} · ${erg.paare} Paare (${reihen}) · CPU ${erg.drossel}× gedrosselt`]
  zeilen.push(`  ${'Kennzahl'.padEnd(breite)} ${'Median B−A'.padStart(11)}   ${'Spanne B−A'.padEnd(20)} B<A    Urteil`)
  for (const z of erg.kennzahlen) {
    const sp = `${Math.round(z.spanne[0])} … ${Math.round(z.spanne[1])} ms`
    zeilen.push(`  ${z.name.padEnd(breite)} ${ms(z.median).padStart(11)}   ${sp.padEnd(20)} ${`${z.besser}/${z.paare}`.padEnd(6)} ${z.urteil}`)
  }
  zeilen.push(k === null
    ? `Regel: mit ${erg.paare} Paaren ist kein Urteil möglich (mindestens 4 Paare)`
    : `Regel: besser = B kleiner als A in mindestens ${k} von ${erg.paare} Paaren (Vorzeichentest einseitig, p ≤ 1/16), schlechter = B größer in mindestens ${k}, sonst im Rauschen; Gleichstand zählt für keine Seite`)
  return zeilen.join('\n')
}
