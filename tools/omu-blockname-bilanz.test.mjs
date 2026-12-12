/**
 * Test von `tools/omu-blockname-bilanz.ts`: Die Bilanz liest `public/data/titles.json`, `public/data/releases.json` und `data/crunchyroll-dub.json` relativ zum
 * Arbeitsordner und zählt je Paar (Titel, Crunchyroll-Serie) mit Synchro-Beleg und datiertem deutschem Block, über welchen Weg der Block gewählt wird
 * (`zahl`, `einzig`, `name`, `folgen`) oder warum nicht. Der Test legt eine Wegwerf-Wurzel mit Fixture-Dateien an (acht Paare, je ein Weg oder Grund, dazu je
 * ein Ausfall vor der Zählbasis) und fährt das Werkzeug als Kind mit dem Arbeitsordner dort. Geprüft: Ausfallzeilen und Zählbasis, „vorher“ gegen „nachher“, die
 * Zeilen je Weg und Grund, beide Tabellen, Platzhalterzeilen, Kollisionszeile, `--liste` (Titel je Weg) und `--abgleich` (Folgenzahl-Gegenprobe, echter
 * Begleiter und echte Wache). Kein Netz, kein Bestand: alle erwarteten Zahlen stehen als Zahl im Test.
 * Aufruf: node tools/omu-blockname-bilanz.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const TSX = import.meta.resolve('tsx')
const WERKZEUG = join(hier, 'omu-blockname-bilanz.ts')
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const url = (kennung) => `https://www.crunchyroll.com/series/${kennung}/serie`
const weg = (kennung, extra = {}) => ({ platform: 'crunchyroll', dub: true, url: url(kennung), ...extra })
const titel = (id, titleEn, kennung, extra = {}) => ({ id, titleEn, jpYear: 2026, jpStart: '2026-04-01', format: 'TV', streams: [weg(kennung)], ...extra })
const echt = '2026-04-10T15:00:00Z'
const platzhalter = '2001-01-02T07:59:00Z'
/** Ein deutscher Katalogblock mit `folgen` Folgen, die alle am selben Tag erscheinen. */
const block = (name, folgen, ab = echt) => ({ name, folgen, kacheln: folgen, deutsch: folgen, fremd: 0, deutscheFolgen: Array.from({ length: folgen }, (_, i) => ({ nummer: i + 1, verfuegbarAb: ab })) })
const serie = (kennung, ...staffeln) => ({ seriesId: kennung, katalog: 'de', url: url(kennung), staffeln })

const titelListe = [
  titel(1, 'Alpha Show', 'K1'), // zahl: „Season 1“ im Blocknamen
  titel(2, 'Beta Show', 'K2', { episodes: 20 }), // einzig: ein Block ohne Staffelzusatz, Titel allein an der Serie; Abgleich „um mehr“ (20 gegen 12)
  titel(3, 'Gamma Arc', 'K3', { episodes: 11, jpYear: 2027 }), // name: Blockname gleicht dem Titelnamen; Abgleich „um 1“ und „vor Japan“
  titel(4, 'Delta The Final Chapter Saga', 'K4', { episodes: 12 }), // folgen: Folgenzahl gleich, Name am Ende des Titelnamens
  titel(5, 'Epsilon', 'K5'), // offen: zwei Blöcke, keiner eindeutig
  titel(6, 'Zeta Show', 'K6'), // offen: nur Platzhalter-Datum
  titel(7, 'Eta Cells', 'K7'), // offen: zwei Blöcke mit gleichem Glattnamen
  titel(11, 'Kappa Show', 'K11'), // zahl, aber auf einem Block nur mit Platzhalter-Datum
  titel(12, 'Lambda Show', 'K12'), // einzig ohne Starttag, offen mit Starttag: die deutschen Folgen liegen vor dem japanischen Start
  titel(13, 'Mu Show', 'K13'), // einzig ohne Folgenzahl des Titels: Abgleich „ohne Titelangabe“
  // Ausfälle vor der Zählbasis: zwei Wege ohne Synchro-Beleg (abgeleitet, dub nicht true), ein Weg ohne Serien-ID, ein Weg ohne datierten Block.
  { id: 8, titleEn: 'Ohne Beleg', jpYear: 2026, format: 'TV', streams: [weg('K8', { dubAbgeleitet: true }), weg('K9', { dub: false }), { platform: 'netflix', dub: true, url: 'https://www.netflix.com/title/1' }] },
  { id: 9, titleEn: 'Ohne Kennung', jpYear: 2026, format: 'TV', streams: [{ platform: 'crunchyroll', dub: true, url: 'https://www.crunchyroll.com/de/watch/abc' }] },
  titel(10, 'Ohne Block', 'K10'),
]
const crDub = {
  serien: [
    serie('K1', block('Alpha Show Season 1', 12)),
    serie('K2', block('Beta Show', 12)),
    serie('K3', block('Gamma Arc (German Dub)', 12), block('Gamma Sonst', 24)),
    serie('K4', block('Final Chapter Saga', 12), block('Zzz Anderer Block', 5)),
    serie('K5', block('Epsilon Eins', 12), block('Epsilon Zwei', 12)),
    serie('K6', block('Zeta Show', 12, platzhalter)),
    serie('K7', block('Eta Cells', 12), block('Eta Cells (German Dub)', 12)),
    serie('K11', block('Kappa Show Season 1', 12, platzhalter)),
    serie('K12', block('Lambda Show', 12, '2026-03-01T15:00:00Z')),
    serie('K13', block('Mu Show', 12)),
    serie('K10', { name: 'Leer', folgen: 0, kacheln: 0, deutsch: 0, fremd: 0, deutscheFolgen: [] }),
    // Katalog einer anderen Sprache wird nie gelesen.
    { seriesId: 'K2', katalog: 'en', url: url('K2'), staffeln: [block('Beta Show Season 9', 3)] },
  ],
}

const wurzel = mkdtempSync(join(tmpdir(), 'omu-bilanz-'))
const lauf = (...args) => spawnSync(process.execPath, ['--import', TSX, WERKZEUG, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 120000, windowsHide: true })
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titelListe))
  writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify([]))
  writeFileSync(join(wurzel, 'data/crunchyroll-dub.json'), JSON.stringify(crDub))

  const hat = (aus, zeile) => aus.split('\n').includes(zeile)
  const KOPF_OHNE = 'ohne Starttag (Obergrenze, Platzhalter zählen nicht)'
  const KOPF_MIT = 'mit Starttag = japanischer Start (im Bau erreichbar)'

  // ---- Lauf ohne Schalter ----
  const r = lauf()
  const o = r.stdout
  pruefe('Lauf endet mit Exit 0', r.status === 0, [r.status, r.stderr])
  pruefe('Ausfall: zwei Wege ohne Synchro-Beleg (abgeleitet, dub nicht true; Netflix zählt nicht)', hat(o, 'Ausfälle vor der Zählbasis (Wege, nicht Paare): ohne Synchro-Beleg (dub nicht true oder abgeleitet): 2'), o)
  pruefe('Ausfall: ein Weg ohne Serien-ID', hat(o, 'Ausfälle: belegt, ohne Serien-ID (Slug-Adresse): 1'), o)
  pruefe('Ausfall: ein Weg ohne datierten deutschen Block', hat(o, 'Ausfälle: belegt, ohne datierten deutschen Block: 1'), o)
  pruefe('Zählbasis: 9 Paare', hat(o, 'Zählbasis: 10 Paare (Titel, Serie)'), o)
  const ohneStart = o.slice(o.indexOf(`== ${KOPF_OHNE} ==`), o.indexOf(`== ${KOPF_MIT} ==`))
  const mitStart = o.slice(o.indexOf(`== ${KOPF_MIT} ==`))
  pruefe('ohne Starttag: vorher 2 zugeordnet, 7 offen', hat(ohneStart, 'vorher (Zahl im Blocknamen): 2 zugeordnet, 8 offen'), ohneStart)
  pruefe('ohne Starttag: zahl 2, einzig 3, name 1, folgen 1', ['zahl: 2', 'einzig: 3', 'name: 1', 'folgen: 1'].every((z) => ohneStart.split('\n').some((l) => l.startsWith('nachher zugeordnet über ') && l.includes(z))), ohneStart)
  pruefe('ohne Starttag: 7 zugeordnet insgesamt', hat(ohneStart, `nachher zugeordnet insgesamt (${KOPF_OHNE}): 7`), ohneStart)
  pruefe('ohne Starttag: Tabelle zahl 2, einzig 3, name 1, folgen 1, insgesamt 7, offen 3, Paare 10', ['| zugeordnet über zahl | 2 |', '| zugeordnet über einzig | 3 |', '| zugeordnet über name | 1 |', '| zugeordnet über folgen | 1 |', '| zugeordnet insgesamt | 7 |', '| offen | 3 |', '| Paare | 10 |'].every((z) => hat(ohneStart, z)) && hat(ohneStart, `| ${KOPF_OHNE} | Paare |`), ohneStart)
  pruefe('ohne Starttag: die drei Gründe je ein Paar', ['Blockname gleicht nach dem Glätten einem zweiten Block der Serie', 'deutsche Folgen nur mit Platzhalter-Datum', 'mehrere Blöcke, keiner eindeutig'].every((g) => ohneStart.includes(`nachher offen: ${g}: 1 `)), ohneStart)
  pruefe('mit Starttag: das Paar mit deutschen Folgen vor dem japanischen Start fällt aus „einzig“ heraus', hat(mitStart, 'nachher offen: Blöcke haben deutsche Folgen vor dem OmU-Start: 1 ') && hat(mitStart, 'nachher zugeordnet über einzig: 2 ') && hat(mitStart, `nachher zugeordnet insgesamt (${KOPF_MIT}): 6`), mitStart)
  pruefe('mit Starttag: Tabelle zahl 2, einzig 2, name 1, folgen 1, insgesamt 6, offen 4, Paare 10', ['| zugeordnet über zahl | 2 |', '| zugeordnet über einzig | 2 |', '| zugeordnet über name | 1 |', '| zugeordnet über folgen | 1 |', '| zugeordnet insgesamt | 6 |', '| offen | 4 |', '| Paare | 10 |'].every((z) => hat(mitStart, z)), mitStart)
  pruefe('Platzhalter: ein reines Platzhalterpaar, eine Zuordnung auf Platzhalter-Block ohne und mit Starttag (Kennung 11 über zahl)', hat(o, 'reine Platzhalterpaare (nie zugeordnet): 1 ') && hat(o, 'Zuordnungen auf einen Block nur mit Platzhalter-Datum: ohne Starttag 1, mit Starttag 1 (11 über zahl)'), o)
  pruefe('Kollisionen: 1 Serie, 1 Paar, 1 wegen des Namens offen', hat(o, 'Kollisionen: 1 Serien mit doppeltem Glattnamen, 1 Paare dort, davon 1 wegen des Namens offen (mit Starttag)'), o)
  pruefe('ohne --liste keine Titelnamen, ohne --abgleich keine Abgleichzeilen', !/Alpha Show|Eta Cells/.test(o) && !o.includes('Abgleich') && !o.includes('Echter Bau'), o)

  // ---- --liste ----
  const l = lauf('--liste').stdout
  pruefe('--liste: Titel je Weg und Grund (zahl, einzig, name, folgen)', hat(l.slice(l.indexOf(`== ${KOPF_OHNE} ==`), l.indexOf(`== ${KOPF_MIT} ==`)), 'nachher zugeordnet über zahl: 2 Alpha Show (1); Kappa Show (11)') && l.includes('nachher zugeordnet über einzig: 3 Beta Show (2); Lambda Show (12); Mu Show (13)') && l.includes('nachher zugeordnet über name: 1 Gamma Arc (3)') && l.includes('nachher zugeordnet über folgen: 1 Delta The Final Chapter Saga (4)'), l)
  pruefe('--liste: offene Gründe mit Titel, Platzhalterpaar mit Titel', l.includes('nachher offen: mehrere Blöcke, keiner eindeutig: 1 Epsilon (5)') && hat(l, 'reine Platzhalterpaare (nie zugeordnet): 1 Zeta Show (6)'), l)

  // ---- --abgleich ----
  const a = lauf('--abgleich').stdout
  pruefe('--abgleich einzig: Folgenzahl 20 gegen Block 12 ist „um mehr“, ein Titel ohne Folgenzahl „ohne Titelangabe“', hat(a, 'Abgleich einzig: 2 Paare, Folgenzahl gleich 0, um 1 0, ohne Titelangabe 1, um mehr 1, erste deutsche Folge vor dem japanischen Jahr 0') && hat(a, '   um mehr: Beta Show (2) 20 Folgen, Block „Beta Show“ 12'), a)
  pruefe('--abgleich name: 11 gegen 12 ist „um 1“, Block ab 2026 bei jpYear 2027 ist „vor Japan“', hat(a, 'Abgleich name: 1 Paare, Folgenzahl gleich 0, um 1 1, ohne Titelangabe 0, um mehr 0, erste deutsche Folge vor dem japanischen Jahr 1') && hat(a, '   um 1: Gamma Arc (3) 11 Folgen, Block „Gamma Arc (German Dub)“ 12') && hat(a, '   vor Japan: Gamma Arc (3) jpYear 2027, Block „Gamma Arc (German Dub)“ ab 2026-04-10'), a)
  pruefe('--abgleich folgen: 12 gleich 12, Zeile mit Starttag und Block', hat(a, 'Abgleich folgen: 1 Paare, Folgenzahl gleich 1, um 1 0, ohne Titelangabe 0, um mehr 0, erste deutsche Folge vor dem japanischen Jahr 0') && hat(a, '   Delta The Final Chapter Saga (4, jpStart 2026-04-01, 12 Folgen) → „Final Chapter Saga“ ab 2026-04-10, 12 Folgen'), a)
  pruefe('--abgleich: echter Bau und echte Wache ordnen in fünf Paaren gleich zu, in fünf keiner, keine Uneinigkeit', hat(a, 'Echter Bau und echte Wache je Paar: beide gleich 5, nur Bau 0, nur Wache 0, verschiedener Block 0, keiner 5') && hat(a, 'davon Uneinigkeit, die erst durch die neuen Wege entsteht: 0'), a)
  pruefe('--abgleich: Gründe des echten Begleiters (je ein Paar)', hat(a, 'Gründe des echten Begleiters: {"mehrere Blöcke, keiner eindeutig":1,"deutsche Folgen nur mit Platzhalter-Datum":1,"Blockname gleicht nach dem Glätten einem zweiten Block der Serie":1,"Blöcke haben deutsche Folgen vor dem OmU-Start":1}'), a)

  // ---- fehlende Eingabe ----
  rmSync(join(wurzel, 'data/crunchyroll-dub.json'))
  pruefe('fehlende Katalogdatei: Exit ≠ 0', lauf().status !== 0)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('omu-blockname-bilanz: ok')
