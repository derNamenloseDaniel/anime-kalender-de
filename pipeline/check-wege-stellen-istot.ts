/**
 * Wächter (26.11.2026, Fall MOTN-Runde `13-3-1`): Jede Stelle im Bau, die einem Titel Wege (`streams`, `watchLinks`) anlegt, ist einzeln
 * angesehen und steht in `lib/wege-stellen-geprueft.json`, mit der Tot-Frage, die sie benutzt (`istTot`, `toteAdressen`, `lautPruefungTot`), oder
 * mit Grund, warum nicht. Gefunden wird per Syntaxbaum (`lib/wege-stellen.ts`). Rot, wenn
 *  - eine neue Stelle (Datei::Funktion) fehlt oder mehr Stellen als eingetragen hat,
 *  - eine eingetragene Stelle ihre Tot-Frage nicht mehr benutzt (entfernter `istTot`-Aufruf),
 *  - ein Eintrag keine Stelle mehr hat oder ein „ohne“ ohne Grund steht.
 * Ergebnisseitig prüft `check-tote-adressen.ts` den ausgelieferten Datensatz.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-wege-stellen-istot.ts`
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { alleWegeStellen, findeWegeStellen, TOT_FRAGEN, zusammenfassen } from './lib/wege-stellen.ts'

interface Eintrag {
  anzahl: number
  pruefung: string
  grund?: string
}
type Liste = Record<string, Eintrag | string>

/** Alle Abweichungen zwischen Fund und Liste; leer = in Ordnung. */
export function vergleicheMitListe(funde: ReturnType<typeof zusammenfassen>, liste: Liste): string[] {
  const fehler: string[] = []
  for (const [schluessel, f] of funde) {
    const e = liste[schluessel]
    if (!e || typeof e === 'string') {
      fehler.push(`neue ungeprüfte Stelle: ${schluessel} (Zeile ${f.zeilen.join(', ')}) — ansehen, istTot/lautPruefungTot einbauen oder mit Grund eintragen`)
      continue
    }
    if (f.anzahl > e.anzahl) fehler.push(`${schluessel}: ${f.anzahl} Stellen, geprüft sind ${e.anzahl} (Zeile ${f.zeilen.join(', ')})`)
    if (f.anzahl < e.anzahl) fehler.push(`${schluessel}: nur noch ${f.anzahl} Stellen, eingetragen ${e.anzahl} — Liste anpassen`)
    if (e.pruefung === 'ohne') {
      if (!e.grund?.trim()) fehler.push(`${schluessel}: „ohne“ braucht einen Grund`)
    } else if (!(TOT_FRAGEN as readonly string[]).includes(e.pruefung)) {
      fehler.push(`${schluessel}: unbekannte pruefung „${e.pruefung}“`)
    } else if (!f.fragen.includes(e.pruefung)) {
      fehler.push(`${schluessel}: benutzt ${e.pruefung} nicht mehr (Zeile ${f.zeilen.join(', ')}) — Wege dürfen nicht ohne Tot-Frage angelegt werden`)
    }
  }
  for (const k of Object.keys(liste)) if (!k.startsWith('_') && !funde.has(k)) fehler.push(`veralteter Eintrag ohne Stelle: ${k}`)
  return fehler
}

/** Rückgabe für Tests: Fehlerliste zu einem Quelltext und einer Liste. */
export function pruefeQuelltext(datei: string, text: string, liste: Liste): string[] {
  const eigene = Object.fromEntries(Object.entries(liste).filter(([k]) => k.startsWith(`${datei}::`)))
  return vergleicheMitListe(zusammenfassen(findeWegeStellen(datei, text)), eigene)
}

/** Der Wächter selbst: eine echte Stelle ohne ihren `istTot`-Aufruf und ein fremder Neuzugang müssen rot werden. */
function eigeneFaelle(liste: Liste): string[] {
  const fehler: string[] = []
  const erwarte = (name: string, got: string[], muster: RegExp | null) => {
    if (muster ? !got.some((g) => muster.test(g)) : got.length) fehler.push(`Wächter-Selbsttest „${name}“: ${JSON.stringify(got)}`)
  }
  const datei = 'pipeline/bau/13-3-1-tmdb-wege.ts'
  const echt = readFileSync(datei, 'utf8')
  erwarte('echte Datei unverändert grün', pruefeQuelltext(datei, echt, liste), null)
  const ohneAufruf = echt.replace('if (istTot(url)) continue', '')
  erwarte('istTot-Aufruf entfernt', ohneAufruf === echt ? ['Ersatz griff nicht'] : pruefeQuelltext(datei, ohneAufruf, liste), /benutzt istTot nicht mehr/)
  const neu = 'export function neueRunde(t: { streams: unknown[] }, u: string) { t.streams.push({ url: u }) }'
  erwarte('neue Funktion mit streams.push', pruefeQuelltext('pipeline/bau/neu.ts', neu, {}), /neue ungeprüfte Stelle/)
  const zweite = 'export function a(t: { watchLinks?: unknown[] }) { t.watchLinks = [{ url: "x" }] }'
  erwarte('Zuweisung an watchLinks', pruefeQuelltext('pipeline/bau/neu.ts', zweite, {}), /neue ungeprüfte Stelle/)
  const nurFilter = 'export function f(t: { streams: { u: string }[] }) { t.streams = t.streams.filter((s) => s.u) }'
  erwarte('nur Wegnehmen ist keine Stelle', pruefeQuelltext('pipeline/bau/neu.ts', nurFilter, {}), null)
  const gleich = (name: string, ist: unknown, soll: unknown) => {
    if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`Wächter-Selbsttest „${name}“: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
  }
  const stellen = (text: string) => findeWegeStellen('x.ts', text).map((s) => `${s.schluessel}@${s.zeile}`)
  gleich('Pfeilfunktion und Zeile', stellen('\nexport const f = (t: { streams: unknown[] }) => {\n  t.streams.push(1)\n}'), ['x.ts::f@3'])
  gleich('Alias auf watchLinks', stellen('function g(t: { watchLinks?: unknown[] }) {\n  const w = t.watchLinks ?? []\n  w.push(1)\n}'), ['x.ts::g@3'])
  gleich('Alias ohne Wege-Feld', stellen('function g(t: { id: number }) {\n  const w = [t.id]\n  w.push(1)\n}'), [])
  gleich('splice(i, 1) nimmt nur weg', stellen('function h(t: { streams: unknown[] }) { t.streams.splice(0, 1) }'), [])
  gleich('splice(i, 0, x) legt an', stellen('function h(t: { streams: unknown[] }) { t.streams.splice(0, 0, 1) }'), ['x.ts::h@1'])
  gleich('zwei Stellen einer Funktion', zusammenfassen(findeWegeStellen('x.ts', 'function k(t: { streams: unknown[] }) {\n  t.streams.push(1)\n  t.streams.unshift(2)\n}')).get('x.ts::k'), { anzahl: 2, fragen: [], zeilen: [2, 3] })
  gleich('Variable mit Wert ist keine Funktion', stellen('const a = 5\nlet z: number\nconst t: { streams: unknown[] } = { streams: [] }\nt.streams.push(a)'), ['x.ts::(Modul)@4'])
  gleich('Parameter zählt nicht als Benutzung', zusammenfassen(findeWegeStellen('x.ts', 'function m(t: { streams: unknown[] }, istTot: (u: string) => boolean) { t.streams.push(1) }')).get('x.ts::m')?.fragen, [])
  gleich('Variable ohne Funktion als Wert benennt die Stelle nicht', stellen('const t: { streams: unknown[] } = { streams: [] }\nconst n = t.streams.push(1)'), ['x.ts::(Modul)@2'])
  gleich('Variable mit Pfeilfunktion benennt die Stelle', stellen('const t: { streams: unknown[] } = { streams: [] }\nconst n = () => t.streams.push(1)'), ['x.ts::n@2'])
  gleich('Wurzel: nur Bau und Bibliothek, ohne Prüfungen, Tests, Kulissen', wurzelFunde(), ['pipeline/bau/a.ts::f@1', 'pipeline/lib/b.ts::g@1'])
  return fehler
}

/** Wegwerf-Wurzel mit je einer Stelle in bau und lib und drei ausgeschlossenen Dateien; liest `alleWegeStellen` aus dieser Wurzel, nicht aus dem Arbeitsordner. */
function wurzelFunde(): string[] {
  const wurzel = mkdtempSync(join(tmpdir(), 'wege-stellen-'))
  try {
    const stelle = (n: string) => `export function ${n}(t: { streams: unknown[] }) { t.streams.push(1) }\n`
    for (const o of ['pipeline/bau', 'pipeline/lib']) mkdirSync(join(wurzel, o), { recursive: true })
    writeFileSync(join(wurzel, 'pipeline/bau/a.ts'), stelle('f'))
    writeFileSync(join(wurzel, 'pipeline/lib/b.ts'), stelle('g'))
    for (const n of ['check-c.ts', 'kulisse-d.ts', 'e.test.ts']) writeFileSync(join(wurzel, 'pipeline/lib', n), stelle('x'))
    return alleWegeStellen(wurzel).map((s) => `${s.schluessel}@${s.zeile}`)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const liste = JSON.parse(readFileSync('pipeline/lib/wege-stellen-geprueft.json', 'utf8')) as Liste
  const fehler = [...vergleicheMitListe(zusammenfassen(alleWegeStellen(process.cwd())), liste), ...eigeneFaelle(liste)]
  if (fehler.length) {
    for (const f of fehler) console.error(`  ✖ ${f}`)
    process.exit(1)
  }
  console.log(`  ✓ ${Object.keys(liste).filter((k) => !k.startsWith('_')).length} Stellen, die Wege anlegen, geprüft`)
}
