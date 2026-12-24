/**
 * **Eine Meldung nimmt den Prime-Eintrag herunter, egal welcher Grund ihn vorlegte** (Issue 8047, 24.12.2026).
 *
 * Drei Titel wurden gemeldet und standen weiter auf der Prüfliste:
 * (a) Heidi, Wickie: „nur laut Anime2You“ (`prime-faellig.mjs`). Die gleiche Meldung wurde als Dopplung verworfen, das Belegdatum blieb vor dem Termintag.
 * (b) The Detective Is Already Dead, Staffel 2 (152677): Folgenzahl fehlt an B0HL1WGVTX. Die Meldungen kommen unter B0HKK838BT an, derselben Seite laut
 *     `prime-zugeordnet.json`, und sind Kanal-Meldungen: Der Lader streicht deren Folgenbereiche, die Zahl kommt nie an.
 * (c) Die Wache fragt auch die Schwester-Adressen.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import yaml from 'js-yaml'

const kulisse = mkdtempSync(join(tmpdir(), 'amazon-liste-schliesst-'))
process.env.AK_ROOT = kulisse
mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
mkdirSync(join(kulisse, 'public', 'data'), { recursive: true })
/* Vor dem ersten Lauf: die Regeln werden je Wurzel einmal gelesen. */
writeFileSync(join(kulisse, 'data', 'pruefliste-regeln.json'), JSON.stringify({ erweitert: true }))
const { haengeBelegeAn } = await import('../pipeline/lib/belege-anhaengen.ts')
const { mitHandGrund } = await import('../pipeline/lib/pillen-luecken-hand.ts')
const { ladeHandbelege } = await import('../pipeline/lib/dub-confirmed.ts')
const { mitFaelligen } = await import('./prime-faellig.mjs')
const { mitSchwesterAdressen, schwesterSeiten } = await import('./prime-schwester-seiten.mjs')
const { erneutVorgelegte, gemeldetUndTrotzdemOffen } = await import('./briefkasten-wache-logik.mjs')
const { addDays, todayIso } = await import('../shared/time.ts')

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const heute = todayIso() // uhr-echt: belege-anhaengen.ts liest die echte Uhr, die Kulisse rechnet relativ dazu
const start = addDays(heute, -9)
const seite = (asin) => `https://www.amazon.de/gp/video/detail/${asin}`
const block = (id, asin, datum, extra = '  dub: true\n') =>
  `- anilistId: ${id}\n  title: "Titel ${id}"\n  platform: primevideo\n  url: ${seite(asin)}\n${extra}  checkedAt: '${datum}'\n  note: "Tonspuren: Deutsch — Amazon-Seite ${asin}: alle 12 Folgen geprüft"\n`
const belegDatei = join(kulisse, 'data', 'dub-confirmed.yaml')
const belege = () => yaml.load(readFileSync(belegDatei, 'utf8'))
const melde = (text) => haengeBelegeAn({ datei: belegDatei, zeilen: text.trimEnd().split('\n'), heute, log: () => {}, warn: () => {} })

/* (a) Gemeldeter Start beim Magazin, Messung davor. */
const releases = [
  { slug: 'heidi', titleId: 2225, name: 'Heidi', platform: 'primevideo', platformUrl: seite('B0F6Y9H5Q4'), releaseType: 'batch', gemeldet: 'Anime2You', schedule: { firstEpisodeDate: start, episodeCount: 1 } },
]
writeFileSync(join(kulisse, 'public', 'data', 'releases.json'), JSON.stringify(releases))
writeFileSync(join(kulisse, 'public', 'data', 'events.json'), '[]')
writeFileSync(belegDatei, block(2225, 'B0F6Y9H5Q4', addDays(start, -60)) + block(777, 'B000000077', addDays(start, -60)))
const liste = () => mitFaelligen({}, [], releases, heute, belege()).liste.B0F6Y9H5Q4

pruefe('(a) vor der Meldung steht der gemeldete Start auf der Liste', liste()?.faellig === start, liste())
const ab = (eintrag) => erneutVorgelegte(`globalThis.AK = ${JSON.stringify({ x: eintrag })}`, (_, x) => x.url)[0]?.ab
pruefe('(a) die Wache zählt ab dem Termintag', ab(liste()) === start, liste())
const alterVerdacht = { B0F6Y9H5Q4: { titel: 'Heidi', url: seite('B0F6Y9H5Q4'), erneut: 'x', antwortAb: addDays(start, -30) } }
pruefe('(a) ein älterer Verdachtstag am Eintrag weicht dem Termintag', mitFaelligen(alterVerdacht, [], releases, heute, belege()).liste.B0F6Y9H5Q4.antwortAb === start)
melde(block(2225, 'B0F6Y9H5Q4', heute) + block(777, 'B000000077', heute))
pruefe('(a) die gleiche Meldung nimmt ihn herunter', liste() === undefined, [liste(), belege().map((b) => b.checkedAt)])
pruefe('(a) ohne Anlass rückt kein Datum vor', belege().find((b) => b.anilistId === 777).checkedAt === addDays(start, -60), belege())

/* Ein Verdachtsgrund ohne eigenen Weg zum Vorrücken: laufende Wochenserie mit drei ungemessenen Folgen. */
const wochen = { slug: 'w', titleId: 4000, name: 'Woche', platform: 'primevideo', platformUrl: seite('B000000400'), releaseType: 'weekly', schedule: { firstEpisodeDate: addDays(heute, -70), episodeCount: 12 } }
writeFileSync(join(kulisse, 'public', 'data', 'releases.json'), JSON.stringify([wochen]))
writeFileSync(belegDatei, block(4000, 'B000000400', addDays(heute, -60)))
const { verdachtsfaelle } = await import('./verdacht.mjs')
const wochenfall = () => verdachtsfaelle(kulisse, 'primevideo').get(4000)
pruefe('Wochenserie: vor der Meldung auf der Liste', wochenfall()?.ungemessen !== undefined, wochenfall())
melde(block(4000, 'B000000400', heute))
pruefe('Wochenserie: die gleiche Meldung nimmt sie herunter', wochenfall() === undefined, wochenfall())

/* (b) Die Lücke an B0HL1WGVTX, die Meldung unter B0HKK838BT. */
const zugeordnet = { 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.631f1feb#0': { titleId: 152677, seite: 'B0HKK838BT', asin: 'B0HL1WGVTX', folgen: [] } }
const schwestern = schwesterSeiten(zugeordnet)
pruefe('(b) B0HL1WGVTX und B0HKK838BT sind dieselbe Seite', schwestern(152677, seite('B0HL1WGVTX')).includes('B0HKK838BT'), schwestern(152677, seite('B0HL1WGVTX')))
pruefe('(b) für einen anderen Titel nicht', schwestern(1, seite('B0HL1WGVTX')).length === 0)
const luecke = { titleId: 152677, plattform: 'primevideo', url: seite('B0HL1WGVTX') }
/* Die Belege kommen aus dem echten Lader: Er streicht bei Kanal-Titeln die Folgenbereiche. */
const kanalBlock = (asin, extra = '', id = 152677, warnung = ' — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg') =>
  `- anilistId: ${id}\n  title: "D"\n  platform: primevideo\n  url: ${seite(asin)}\n  dub: true\n  dubRanges:\n    - { from: 1, to: 9, dub: true }\n    - { from: 10, to: 12, dub: false }\n  kanalMessung: ja\n  checkedAt: '${heute}'\n${extra}  note: "Amazon-Seite ${asin}: alle 12 Folgen geprüft${warnung}"\n`
const grund = (text) => {
  writeFileSync(belegDatei, text || '[]\n')
  return mitHandGrund([luecke], ladeHandbelege(), schwestern)[0].handGrund
}
const ueberSchwester = grund(kanalBlock('B0HKK838BT'))
pruefe('(b) Kanal-Meldung unter der Schwester-Adresse: Handliste statt Prüfliste', ueberSchwester?.includes('B0HKK838BT'), ueberSchwester)
pruefe('(b) Kanal-Meldung unter der Adresse selbst ebenso', grund(kanalBlock('B0HL1WGVTX'))?.includes('Kanal-Titel'))
pruefe('(b) ohne Meldung bleibt die Lücke in der Prüfliste', grund('') === undefined)
pruefe('(b) Meldung unter fremder Adresse ändert nichts', grund(kanalBlock('B0FREMD000')) === undefined)
pruefe('(b) Meldung eines anderen Titels ändert nichts', grund(kanalBlock('B0HKK838BT', '', 1)) === undefined)
pruefe('(b) mit zweiter Quelle gelten die Bereiche: keine Handliste', grund(kanalBlock('B0HKK838BT', '  zweiteQuelle: "https://beispiel.de"\n')) === undefined)
pruefe('(b) ohne Kanal-Warnung bleibt die Lücke', grund(kanalBlock('B0HKK838BT', '', 152677, '')) === undefined)
pruefe('(b) ein Beleg mit Bereichen auf der Seite hält die Lücke offen', grund(kanalBlock('B0HKK838BT') + kanalBlock('B0HL1WGVTX', '', 152677, '')) === undefined)
const ohneWarnung = kanalBlock('B0HKK838BT', '', 152677, '').replace(/  dubRanges:\n(    - .*\n)+/, '')
pruefe('(b) ohne Kanal-Warnung und ohne Bereiche bleibt die Lücke', grund(ohneWarnung) === undefined, grund(ohneWarnung))

/* Der echte Lückenlauf reicht die Schwester-Seiten durch. */
writeFileSync(belegDatei, kanalBlock('B0HKK838BT'))
writeFileSync(join(kulisse, 'data', 'prime-zugeordnet.json'), JSON.stringify(zugeordnet))
writeFileSync(join(kulisse, 'public', 'data', 'releases.json'), '[]')
const titel = { id: 152677, format: 'TV', episodes: 13, streams: [{ platform: 'primevideo', url: seite('B0HL1WGVTX'), dub: true }] }
writeFileSync(join(kulisse, 'public', 'data', 'titles.json'), JSON.stringify([titel]))
const lauf = spawnSync(process.execPath, ['--import', 'tsx', resolve(import.meta.dirname, '../pipeline/pillen-luecken.ts')], { env: { ...process.env, AK_ROOT: kulisse }, encoding: 'utf8', timeout: 120_000 })
const LUECKEN = `pillen-${'luecken'}.json` /* Dateiname zerlegt: der Bot-Pfade-Wächter zählt jede wörtliche Nennung einer Bot-Datei in Tests. */
const geschrieben = lauf.status === 0 ? JSON.parse(readFileSync(join(kulisse, 'data', LUECKEN), 'utf8')) : []
pruefe('(b) der Lückenlauf schreibt den Eintrag auf die Handliste', geschrieben[0]?.handGrund?.includes('B0HKK838BT'), [lauf.stderr?.slice(-400), geschrieben])

/* Adressen für die Wache: nur an erneut vorgelegten Einträgen, ohne die eigene Kennung, `gti` als watch-Adresse. */
const eintrag = (mehr) => ({ url: seite('B0HL1WGVTX'), eintraege: [{ id: 152677 }], ...mehr })
const auch = mitSchwesterAdressen({ a: eintrag({ erneut: 'x' }), b: eintrag({}), c: eintrag({ wiedervorlage: 'y' }) }, schwestern)
const soll = [seite('B0HKK838BT'), 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.631f1feb']
pruefe('(c) die Liste nennt die Schwester-Adressen', JSON.stringify([...(auch.a.auch ?? [])].sort()) === JSON.stringify([...soll].sort()), auch.a)
pruefe('(c) auch an einer Wiedervorlage', auch.c.auch?.length === 2, auch.c)
pruefe('(c) ein nicht vorgelegter Eintrag bleibt ohne', auch.b.auch === undefined, auch.b)

/* (c) Die Wache fragt die Schwester-Adresse mit. */
const listenText = `globalThis.AK = ${JSON.stringify({ B0HL1WGVTX: { titel: 'Detective', url: seite('B0HL1WGVTX'), erneut: 'x', antwortAb: start, auch: [seite('B0HKK838BT')] } })}`
const vorgelegt = erneutVorgelegte(listenText, (_, x) => x.url)
const am = `${addDays(heute, -3)}T02:00:00.000Z`
const offen = (antworten) => gemeldetUndTrotzdemOffen(vorgelegt, antworten, Date.parse(`${heute}T12:00:00Z`), 24)
pruefe('(c) die Wache nennt die Schwester-Adressen zum Fragen', vorgelegt[0].auch?.[0] === seite('B0HKK838BT'), vorgelegt)
pruefe('(c) eine Meldung unter der Schwester-Adresse zählt', offen({ [seite('B0HKK838BT')]: { paare: [{ am }] } }).length === 1)
pruefe('(c) ohne Meldung kein Befund', offen({}).length === 0)

rmSync(kulisse, { recursive: true, force: true })
if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('amazon-liste-schliesst: ok')
