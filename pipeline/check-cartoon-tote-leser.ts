/**
 * Klassenwächter zu `lib/cartoon-aufnahme.ts` `ohneTote`: Jeder Leser von `data/cartoons.json` unter `pipeline/` und `tools/` nimmt den Filter,
 * sonst rechnet ein Bau oder eine Prüfung mit einem Cartoon, den der Bau schon verworfen hat (Gundam Seed Destiny, 03.12.2026:
 * `check-cartoon-zwilling-bestand` erwartete einen Anbieter, den der Bau wegließ). Ausnahmen stehen begründet in `ROH_ERLAUBT`.
 * Erkannt werden alle Schreibweisen des Pfads (`'data/cartoons.json'`, Template-Literal, `join(w, 'data', 'cartoons.json')`) und eine
 * Pfad-Konstante; Zeilen mit Schreibaufruf und Kommentarzeilen zählen nicht. `tools/archiv/` ist ausgenommen: einmalige Messskripte
 * der Reihen-Analyse (09.10.2026), nicht mehr gepflegt und von keinem Tor aufgerufen.
 * Aufruf: npx tsx pipeline/check-cartoon-tote-leser.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/** Dateien, die die Rohdatei ungefiltert brauchen: Schreiber, Holer und Zähler auf dem Rohstand. */
export const ROH_ERLAUBT: Record<string, string> = {
  'pipeline/bau/nebendateien.ts': 'Schreiber (`schreibeCartoons`); `hatAufnahmeBeleg` schließt tmdbTot ohne ADN dort selbst aus',
  'pipeline/fetch-cartoons.ts': 'Holer und Schreiber der Rohdatei',
  'pipeline/bau/cartoon-zu-anime.ts': 'liest ungefiltert, um Umzüge mit totem Cartoon zu zählen und zu warnen (`umzuegeMitTotemCartoon`); filtert die Anbieter danach selbst mit `ohneTote`',
  'pipeline/fetch-cartoon-reihen.ts':
    'holt und führt Reihendaten für alle TMDB-Kennungen der Rohdatei; ein Filter würde die Reihen toter Kennungen löschen, die bei zurückgenommenem tmdbTot sofort wieder gebraucht werden; ausgeliefert wird nur über `public/data/cartoons.json` (`bau/cartoon-reihen.ts`)',
  'pipeline/check-tmdb-ablauf-bestand.ts': 'prüft `geholtAm` der Rohdatei, auch toter Einträge',
  'pipeline/check-cartoon-aufnahme-bestand.ts': 'schlägt nur ausgelieferte Kennungen in der Rohdatei nach (ein toter Eintrag kommt nie vor)',
  'pipeline/check-cartoon-reihen.ts':
    'zählt tote Einträge in die Untergrenze 40 Reihen / 110 Titel mit: die Untergrenze wurde auf der ungefilterten Rohdatei gemessen (09.10.2026) und darf nicht sinken',
  'pipeline/check-cartoon-handliste-lauf.ts': 'liest in der Wegwerf-Kulisse zurück, was die Handliste in die Rohdatei geschrieben hat',
  'pipeline/check-cartoon-lauf.ts': 'liest in der Wegwerf-Kulisse zurück, was der Holer in die Rohdatei geschrieben hat (Namen)',
  'pipeline/check-cartoon-tote.ts': 'liest in der Wegwerf-Kulisse zurück, was der Holer in die Rohdatei geschrieben hat (tote Einträge sind der Prüfgegenstand)',
  'pipeline/build-share-pages.ts': 'nur der frühere Name für die Weiterleitung einer alten Adresse; gerade ein toter Cartoon hatte eine Seite, die weiter ans Ziel führen muss',
  'pipeline/bestand-historie.ts': 'sucht den Grund, aus dem eine Titelseite fehlt; ein toter Eintrag ist genau ein solcher Grund (`lib/bestand-seiten.ts`)',
  'pipeline/check-cartoon-zwilling-bestand.ts': 'fragt, ob das Ziel eines Umzugs inzwischen tot oder unbelegt ist; die Anbieter misst sie danach an `ohneTote(rohAlle)`',
  'pipeline/check-seiten-umleitungen-lauf.ts': 'löscht die Rohdatei einer Wegwerf-Kulisse, liest die echte nicht',
  'tools/bau-eingaben.mjs': 'nennt nur den Pfad in der Liste der Bau-Eingaben, liest die Datei nicht',
  'tools/bau-eingaben.test.mjs': 'nennt nur den Pfad im Schnappschuss der Liste, liest die Datei nicht',
  'tools/sammel-eintraege.mjs': 'nennt nur die Datei; setzt im Sammel-PR einzelne Einträge auf den Stand von main zurück, tote wie lebende',
  'tools/sammel-zurueckhalten.test.mjs': 'nennt nur den Dateinamen der Regel in `sammel-eintraege.mjs`, die Einträge sind erfunden',
  'tools/bestand-nennt-titel.test.ts': 'schreibt die Rohdatei einer Wegwerf-Kulisse, liest die echte nicht',
  'tools/cartoon-zwilling-ausnahmen.test.ts': 'schreibt die Rohdatei einer Wegwerf-Kulisse, liest die echte nicht',
  'tools/bestand-fall-7850.test.mjs': 'schreibt und liest die Rohdatei eines Wegwerf-Repos, liest die echte nicht',
}

const PFAD = /(?<!public['"`/]?,?\s*['"`]?\/?)data(?:\/|['"`]\s*,\s*['"`])cartoons\.json/g
const SCHREIBEN = /\b(?:write\w*|schreibe\w*|append\w*)\s*\(/
const KOMMENTAR = /^\s*(?:\/\/|\/?\*)/

/** Pfadbezüge auf `data/cartoons.json` (nicht `public/data`) mit der Angabe, ob `ohneTote(` offen davorsteht; Schreib- und Kommentarzeilen zählen nicht. */
export function lesezugriffe(quelltext: string): { zeile: number; gefiltert: boolean }[] {
  const treffer: { zeile: number; gefiltert: boolean }[] = []
  const zeilen = quelltext.split('\n')
  zeilen.forEach((text, i) => {
    if (KOMMENTAR.test(text) || SCHREIBEN.test(text) || SCHREIBEN.test(zeilen[i - 1] ?? '')) return /* Schreibaufruf über mehrere Zeilen */
    for (const m of text.matchAll(PFAD)) treffer.push({ zeile: i + 1, gefiltert: /ohneTote\([^;]*$/.test(text.slice(0, m.index)) })
  })
  return treffer
}

/** Geprüfte Dateien: ein Ordner rekursiv, ohne `archiv/`. */
function dateien(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return e.name === 'archiv' ? [] : dateien(join(ordner, e.name))
    return /\.(?:ts|mjs|js)$/.test(e.name) ? [join(ordner, e.name)] : []
  })
}

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Der Scanner selbst: je Schreibweise ungefiltert erkannt, gefiltert ausgenommen, fremder Pfad und Schreibzugriff ignoriert. */
const gef = (q: string) => lesezugriffe(q).map((t) => t.gefiltert).join()
pruefe('Scanner: gefilterter Leser', gef("x(ohneTote(readJson<Record<string, A>>('data/cartoons.json', {})))") === 'true')
pruefe('Scanner: Apostroph', gef("const r = lies<R>('data/cartoons.json')") === 'false')
pruefe('Scanner: doppelte Anführungszeichen', gef('const r = lies("data/cartoons.json")') === 'false')
pruefe('Scanner: Template-Literal', gef('const r = lies<R>(`${wurzel}/data/cartoons.json`, {})') === 'false')
pruefe('Scanner: Pfad-Konstante', gef("const CARTOONS = 'data/cartoons.json'\nconst r = lies(CARTOONS)") === 'false')
pruefe('Scanner: readFileSync', gef("const r = JSON.parse(readFileSync('data/cartoons.json', 'utf8'))") === 'false')
pruefe('Scanner: join-Schreibweise', gef("JSON.parse(readFileSync(join(w, 'data', 'cartoons.json'), 'utf8'))") === 'false')
pruefe('Scanner: gefilterte Template-Schreibweise', gef('ohneTote(lies<R>(`${w}/data/cartoons.json`, {}))') === 'true')
pruefe(
  'Scanner: ignoriert public/data, Schreibzugriff und Kommentar',
  [
    "lies<Title[]>('public/data/cartoons.json')",
    "readFileSync(join(w, 'public', 'data', 'cartoons.json'))",
    'lies(`${OUT}/cartoons.json`)',
    "writeFileSync(join(w, 'data', 'cartoons.json'), x)",
    ' * Quelle data/cartoons.json',
  ].every((q) => lesezugriffe(q).length === 0),
)

const wurzel = process.env.AK_ROOT ?? process.cwd()
const ungefiltert: string[] = []
const genutzt = new Set<string>()
for (const ordner of ['pipeline', 'tools']) {
  for (const datei of dateien(join(wurzel, ordner))) {
    const rel = relative(wurzel, datei).replaceAll('\\', '/')
    if (rel === 'pipeline/check-cartoon-tote-leser.ts') continue
    for (const t of lesezugriffe(readFileSync(datei, 'utf8'))) {
      if (t.gefiltert) continue
      if (rel in ROH_ERLAUBT) genutzt.add(rel)
      else ungefiltert.push(`${rel}:${t.zeile}`)
    }
  }
}
pruefe('Jeder Leser von data/cartoons.json (pipeline/, tools/) nimmt ohneTote oder steht begründet in ROH_ERLAUBT', ungefiltert.length === 0, ungefiltert)
pruefe('Jede Ausnahme liest die Rohdatei wirklich ungefiltert (sonst streichen)', Object.keys(ROH_ERLAUBT).every((d) => genutzt.has(d)), Object.keys(ROH_ERLAUBT).filter((d) => !genutzt.has(d)))

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nCartoon-Rohdatei: jeder Leser filtert tote Kennungen')
