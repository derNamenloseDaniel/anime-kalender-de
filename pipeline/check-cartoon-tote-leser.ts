/**
 * Klassenwächter zu `lib/cartoon-aufnahme.ts` `ohneTote`: Jeder Leser von `data/cartoons.json` unter `pipeline/` nimmt den Filter,
 * sonst rechnet ein Bau oder eine Prüfung mit einem Cartoon, den der Bau schon verworfen hat (Gundam Seed Destiny, 03.12.2026:
 * `check-cartoon-zwilling-bestand` erwartete einen Anbieter, den der Bau wegließ). Ausnahmen stehen begründet in `ROH_ERLAUBT`.
 * Aufruf: npx tsx pipeline/check-cartoon-tote-leser.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

/** Dateien, die die Rohdatei ungefiltert brauchen: Schreiber, Holer und Bestandszähler auf dem Rohstand. */
export const ROH_ERLAUBT: Record<string, string> = {
  'pipeline/bau/nebendateien.ts': 'Schreiber (`schreibeCartoons`); `hatAufnahmeBeleg` schließt tmdbTot ohne ADN dort selbst aus',
  'pipeline/fetch-cartoons.ts': 'Holer und Schreiber der Rohdatei',
  'pipeline/fetch-cartoon-reihen.ts': 'holt Reihen für alle TMDB-Kennungen der Rohdatei',
  'pipeline/check-tmdb-ablauf-bestand.ts': 'prüft `geholtAm` der Rohdatei, auch toter Einträge',
  'pipeline/check-cartoon-aufnahme-bestand.ts': 'schlägt nur ausgelieferte Kennungen in der Rohdatei nach',
  'pipeline/check-cartoon-reihen.ts': 'Untergrenze der Reihen auf dem Rohbestand (Wikidata-Zählung)',
}

/** Rohdatei-Lesezugriffe (`readJson`/`lies` mit Pfad `data/cartoons.json`) mit der Angabe, ob `ohneTote(` unmittelbar davorsteht. */
export function lesezugriffe(quelltext: string): { zeile: number; gefiltert: boolean }[] {
  const treffer: { zeile: number; gefiltert: boolean }[] = []
  const muster = /(ohneTote\(\s*)?\b(?:readJson|lies)\s*(?:<[^()]*>)?\(\s*['"]data\/cartoons\.json['"]/g
  for (const m of quelltext.matchAll(muster)) {
    treffer.push({ zeile: quelltext.slice(0, m.index).split('\n').length, gefiltert: Boolean(m[1]) })
  }
  return treffer
}

function dateien(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? dateien(join(ordner, e.name)) : e.name.endsWith('.ts') ? [join(ordner, e.name)] : [],
  )
}

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Der Scanner selbst: gefilterter, ungefilterter und fremder Pfad. */
pruefe('Scanner: erkennt gefilterten Leser', lesezugriffe("x(ohneTote(readJson<Record<string, A>>('data/cartoons.json', {})))")[0]?.gefiltert === true)
pruefe('Scanner: erkennt ungefilterten Leser', lesezugriffe("const roh = lies<Record<string, A>>('data/cartoons.json')")[0]?.gefiltert === false)
pruefe('Scanner: ignoriert public/data/cartoons.json', lesezugriffe("lies<Title[]>('public/data/cartoons.json')").length === 0)

const wurzel = process.env.AK_ROOT ?? process.cwd()
const ungefiltert: string[] = []
const genutzt = new Set<string>()
for (const datei of dateien(join(wurzel, 'pipeline'))) {
  const rel = relative(wurzel, datei).replaceAll('\\', '/')
  if (rel === 'pipeline/check-cartoon-tote-leser.ts') continue
  for (const t of lesezugriffe(readFileSync(datei, 'utf8'))) {
    if (t.gefiltert) continue
    if (rel in ROH_ERLAUBT) genutzt.add(rel)
    else ungefiltert.push(`${rel}:${t.zeile}`)
  }
}
pruefe('Jeder Leser von data/cartoons.json nimmt ohneTote (oder steht begründet in ROH_ERLAUBT)', ungefiltert.length === 0, ungefiltert)
pruefe('Jede Ausnahme liest die Rohdatei wirklich ungefiltert (sonst streichen)', Object.keys(ROH_ERLAUBT).every((d) => genutzt.has(d)), Object.keys(ROH_ERLAUBT).filter((d) => !genutzt.has(d)))

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nCartoon-Rohdatei: jeder Leser filtert tote Kennungen')
