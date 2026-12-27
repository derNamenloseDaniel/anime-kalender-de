/**
 * **Eine Sonderfolge des Anbieters schickt den Titel nicht zurück auf die Prüfliste** (18.12.2026).
 *
 * Higurashi Kai (B09KX2VLPR) stand seit Wochen unter „Erneut melden“ mit „Der Beleg nennt Folgen bis 25, unser Titel hat 24“,
 * obwohl der Handbeleg Folge 25 als `sonderfolgen` führt (Bonusfolge, #2265). `check:logic` rechnet mit `hoechsteEchteFolge`,
 * `ausAnbieterZaehlung()` las nur `to`. Geprüft mit echten Dateien im eigenen Ordner.
 *
 * Eine bloße Zusatzfolge (Miraculous, Disney+ 27 statt 26, 27.12.2026) ist auch kein Fall: Der Bau begrenzt den Bereich, eine neue Messung
 * ergäbe dieselbe Zahl. Führt die Seite noch einen Titel von uns oder zählt der Beleg die ganze Serie, bleibt der Fall.
 */
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { verdachtsfaelle } from './verdacht.mjs'

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const w = mkdtempSync(join(tmpdir(), 'verdacht-sonder-'))
mkdirSync(join(w, 'data'), { recursive: true })
mkdirSync(join(w, 'public', 'data'), { recursive: true })
writeFileSync(
  join(w, 'public', 'data', 'titles.json'),
  JSON.stringify([
    { id: 1889, episodes: 24 },
    { id: 777, episodes: 21, streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0TEST0001' }] },
    { id: 770, episodes: 1, streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0TEST0001' }] },
    { id: 778, episodes: 26 },
    { id: 779, episodes: 12 },
  ]),
)
const beleg = (anilistId, url, dubRanges, zusatz = {}) =>
  `- anilistId: ${anilistId}\n  platform: primevideo\n  url: ${url}\n  dub: true\n  checkedAt: '2026-10-13'\n` +
  `  dubRanges:\n${dubRanges.map((r) => `    - from: ${r.from}\n      to: ${r.to}\n      dub: ${r.dub}\n`).join('')}` +
  Object.entries(zusatz).map(([k, v]) => `  ${k}: ${JSON.stringify(v)}\n`).join('')
writeFileSync(
  join(w, 'data', 'dub-confirmed.yaml'),
  beleg(1889, 'https://www.amazon.de/gp/video/detail/B09KX2VLPR', [{ from: 1, to: 24, dub: true }, { from: 25, to: 25, dub: false }], { sonderfolgen: [25] }) +
    beleg(777, 'https://www.amazon.de/gp/video/detail/B0TEST0001', [{ from: 1, to: 22, dub: true }]) +
    beleg(778, 'https://www.amazon.de/gp/video/detail/B0TEST0002', [{ from: 1, to: 27, dub: true }]) +
    beleg(779, 'https://www.amazon.de/gp/video/detail/B0TEST0003', [{ from: 1, to: 25, dub: true }]),
)

const faelle = verdachtsfaelle(w, 'primevideo')
pruefe('Folge 25 als Sonderfolge: Higurashi Kai ist kein Zuordnungsfall', !faelle.get(1889)?.anbieterZaehlung, faelle.get(1889))
pruefe(
  'ohne Sonderfolge bleibt der Fall, wenn die Seite noch einen Titel führt (22 Folgen belegt, 21 im Titel)',
  faelle.get(777)?.anbieterZaehlung?.bis === 22 && faelle.get(777)?.anbieterZaehlung?.folgen === 21,
  faelle.get(777),
)
pruefe('nur eine Zusatzfolge (27 belegt, 26 im Titel): kein Zuordnungsfall', !faelle.has(778), faelle.get(778))
pruefe('ganze Serie statt Staffel (25 belegt, 12 im Titel): der Fall bleibt', faelle.get(779)?.anbieterZaehlung?.bis === 25 && faelle.get(779)?.anbieterZaehlung?.folgen === 12, faelle.get(779))

if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('verdacht-sonderfolgen: ok')
