/**
 * Zusicherungen zu `lib/handbeleg-adn-sprung.ts` (27.12.2026): Ein ADN-Ja, das nur ADNs nachträgliche Umstellung wiedergibt, zählt im Bau nicht und
 * bricht `check-handbelege` ab, wenn es von Hand geschrieben ist. Dazu die zwei Bauwege, die dasselbe `vde` am Archiv vorbei zum Ja machten:
 * der Katalogabgleich (`09-5-2-adn-belege.ts`) und der ADN-Weg am Cartoon (`cartoon-adn.ts`). Alles in einer Kulisse (`AK_ROOT`), Kennungen ab 900000.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'handbeleg-adn-sprung-'))
process.env.AK_ROOT = wurzel
const schreibe = (pfad: string, inhalt: unknown) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Reihe 900: Staffel 2 sprang am 03.12., Staffel 1 nicht. Reihe 901: sprang ganz, ihre Folgen sind freigegeben. Reihe 903: sprang, läuft aber noch (Folge 7 vom 01.12.), ihre Folgen sind „offen“. */
const folgen = (ab: number, staffel: string) => Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [String(ab + i), { am: '2026-01-01', staffel }]))
schreibe('data/adn-ungeklaert.json', { freigegeben: [21, 22, 23, 24, 25, 26], tage: { '2026-12-03': { 900: { folgen: folgen(11, '2') }, 901: { folgen: folgen(21, '1') }, 903: { folgen: { ...folgen(41, '1'), 47: { am: '2026-12-01', staffel: '1' } } } } } })
schreibe('data/adn-staffelzuordnung.yaml', '900011: 1\n900012: 2\n')
schreibe('data/kino-ankuendigungen.yaml', '[]\n')

const { imPlayerGemessen, nurAdnSelbst, nurAusAdnSprung, sprungMeldungen } = await import('./lib/handbeleg-adn-sprung.ts')
const { ladeHandbelege, roheHandbelege } = await import('./lib/dub-confirmed.ts')
const nurSprung = nurAusAdnSprung()
type Zeile = Parameters<typeof nurSprung>[0]
const adresse = (show: number, s = '') => `https://animationdigitalnetwork.com/de/video/${show}-x${s}`
const API = 'Folgen 1–6 mit deutschem Ton — ADN-API Show 900 (data/adn-raw): Folge 1–6 mit vde'
const zeile = (a: Zeile = {}): Zeile => ({ anilistId: 900001, platform: 'adn', url: adresse(900), dub: true, checkedAt: '2026-12-07', note: API, ...a })
const faellt = (a: Zeile = {}) => nurSprung(zeile(a))

console.log('\nWas sich allein auf den Sprung stützt')
pruefe('Handbeleg mit ADN-API als Quelle', faellt())
pruefe('Meldung der Erweiterung: „Tonspuren: ja, de“ ist bei ADN dieselbe Schnittstelle', faellt({ note: 'Folgen 1–6 mit deutschem Ton — Tonspuren: ja, de' }))
pruefe('Ja nur im Folgenbereich', faellt({ dub: undefined, dubRanges: [{ dub: false }, { dub: true }] }))
pruefe('am Tag des Sprungs geprüft', faellt({ checkedAt: '2026-12-03' }))
pruefe('zweite Quelle ist wieder nur ADNs Schnittstelle', faellt({ zweiteQuelle: 'ADN-Schnittstelle, Serie 900 (data/adn-raw): alle Folgen mit vde' }))
pruefe('Staffel aus der Adresse', faellt({ url: adresse(900, '?s=2') }))
pruefe('Staffel aus der Zuordnung', faellt({ anilistId: 900012 }))
pruefe('Staffel aus der Notiz', faellt({ note: `${API}, ADN-Staffel 2` }))

/* „Player“ steht da, gemessen wurde nicht (27.12.2026, #8408 ließ das durch). */
const NICHT = [
  'im Player nicht gemessen',
  'Im ADN-Player noch nicht geprüft',
  'nicht im Player gemessen',
  'Deutsch laut Titelseite, nicht im Player', // ohne Verb: nur die Regel „nicht … Player“ greift
  'im Player nie gehört',
  'im Player ungeprüft',
  'ohne Messung im Player',
  'ohne Player',
  'im Player keine Messung',
  'Prüfung im Player steht noch aus',
  'Player-Messung fehlt',
  'Ton im Player offen',
  'im Player, Stand 07.12.2026, nicht gemessen',
  'Player und Katalog nicht geprüft',
  'Niemand hat im Player nachgesehen',
]
for (const text of NICHT) pruefe(`„${text}“ ist keine Messung`, !imPlayerGemessen(text) && faellt({ note: `${API}; ${text}` }))
for (const quelle of ['ADN-Katalog: Sprache Deutsch', 'ADNs Titelseite nennt „Deutsch“', 'https://animationdigitalnetwork.com/de/video/900-x: Deutsch', 'Animation Digital Network, Sprachangabe', 'ADN-Player nicht gemessen', 'laut ADN auf Deutsch; ADN-Schnittstelle: vde'])
  pruefe(`zweite Quelle „${quelle}“ ist wieder ADN`, faellt({ zweiteQuelle: quelle }))

console.log('\nWas weiter zählt')
const GEMESSEN = [
  'im Player gemessen',
  'im ADN-Player Deutsch gehört',
  'Folgen 1–6 mit deutschem Ton, im Player unter Audio „Deutsch“',
  'am 27.12.2026 im ADN-Player nachgesehen (https://animationdigitalnetwork.com/de/video/900-x/1-folge-1): Ton Deutsch',
  'Folge 1 im Player gemessen, die Folgen 2–6 nicht gemessen',
  'Folge 1 im Player gemessen und Folge 2 nicht gemessen',
  'im Player nicht nur Japanisch gehört',
  'nicht nur laut Schnittstelle, sondern im Player gemessen',
  'im Player Deutsch gehört und keine Untertitel gesehen',
  'Folge 2 im Player nicht gemessen. Folge 1 im Player gemessen',
]
for (const text of GEMESSEN) pruefe(`„${text}“ ist eine Messung`, imPlayerGemessen(text) && !faellt({ note: `${API}; ${text}` }))
for (const quelle of ['JustWatch: ADN mit Ton de, ja', 'JustWatch (data/justwatch-audio.json): Anime Digital Network Amazon Channel — Ton de, ja', 'ADN-Katalog und Synchronkartei', 'Anime2You 2025-12-12: mit deutscher Sprachfassung bei ADN', 'ADN-Ankündigung, https://www.verlag.example/x', 'Pressetext des Verlags', 'ADN-News https://news.animationdigitalnetwork.com/de/2026/11/02/x/', 'im ADN-Player gemessen'])
  pruefe(`zweite Quelle „${quelle}“ zählt`, !faellt({ zweiteQuelle: quelle }))
pruefe('nurAdnSelbst: ein Text ohne ADN ist nicht ADN', !nurAdnSelbst('Pressetext des Verlags') && nurAdnSelbst('ADN-Katalog'))
pruefe('am Tag vor dem Sprung geprüft', !faellt({ checkedAt: '2026-12-02' }))
pruefe('Ton im Player gehört', !faellt({ note: `${API}; im ADN-Player Deutsch gehört` }))
pruefe('Artikel von ADN', !faellt({ note: 'Artikel https://news.animationdigitalnetwork.com/de/2026/12/05/x/' }))
pruefe('Artikel von Anime2You', !faellt({ note: 'Artikel https://www.anime2you.de/news/1/x/' }))
pruefe('eigene zweite Quelle neben der Schnittstelle', !faellt({ zweiteQuelle: 'ADN-Schnittstelle: alle mit vde; JustWatch: Ton de, ja' }))
pruefe('andere Staffel laut Adresse', !faellt({ url: adresse(900, '?s=1') }))
pruefe('andere Staffel laut Zuordnung', !faellt({ anilistId: 900011 }))
pruefe('andere Staffel laut Notiz', !faellt({ note: `${API}, ADN-Staffel 1` }))
pruefe('Reihe ohne Sprung', !faellt({ url: adresse(902) }))
pruefe('freigegebene Reihe', !faellt({ url: adresse(901) }))
pruefe('ein Nein bleibt', !faellt({ dub: false, dubRanges: [{ dub: false }] }))
pruefe('anderer Anbieter', !faellt({ platform: 'netflix' }))

console.log('\nBau: der ältere echte Befund gilt wieder')
const text = (a: Zeile) => `- anilistId: ${a.anilistId}\n  title: "Probe"\n  platform: adn\n  url: ${a.url}\n  dub: ${a.dub}\n  checkedAt: '${a.checkedAt}'\n  note: "${a.note}"\n`
const altesNein = text(zeile({ dub: false, checkedAt: '2026-10-15', note: 'Folgen 1–6 ohne deutschen Ton' }))
schreibe('data/dub-confirmed.yaml', altesNein + text(zeile()))
const belege = ladeHandbelege()
pruefe('das Nein vom Oktober gewinnt', belege.length === 1 && belege[0]!.dub === false && belege[0]!.checkedAt === '2026-10-15', belege)
pruefe('auch als Prüfung mit Tag zählt nur das Nein', roheHandbelege().map((b) => b.dub).join() === 'false', roheHandbelege())
const meldung = sprungMeldungen([zeile(), zeile({ note: 'Tonspuren: ja, de' }), zeile({ dub: false })], nurSprung)
pruefe('Meldung trennt Hand und Erweiterung', meldung.vonHand.join() === '900001 (2026-12-07)' && meldung.gemeldet.length === 1, meldung)
const vonHandOhneDaten = sprungMeldungen([zeile({ note: 'Deutsch, im Player nicht gemessen' }), zeile({ note: 'Deutsch', zweiteQuelle: 'ADN-Katalog' })], nurSprung)
pruefe('… „Player“ oder eine zweite Quelle schreibt nur eine Hand', vonHandOhneDaten.vonHand.length === 2 && vonHandOhneDaten.gemeldet.length === 0, vonHandOhneDaten)

console.log('\nBau: Katalog und Cartoon geben das Ja nicht zurück')
const show = (showId: number, title: string, ab: number, n = 6) => ({ showId, title, url: adresse(showId), batch: true, episodes: Array.from({ length: n }, (_, i) => ({ date: '2026-01-01', time: '10:00', episode: i + 1, url: `${adresse(showId)}/${ab + i}-folge-${i + 1}` })) })
schreibe('data/adn-catalog.json', { scrapedAt: '', window: { from: '', to: '' }, shows: [show(900, 'Sprungreihe', 11), show(902, 'Echte Reihe', 31), show(901, 'Freie Reihe', 21), show(903, 'Laufende Reihe', 41, 7)] })
const { belegeAdnUeberKatalog } = await import('./bau/09-5-2-adn-belege.ts')
const titel = (id: number, titleRomaji: string, episodes = 6) => ({ id, titleRomaji, episodes, streams: [{ platform: 'adn', url: 'https://animationdigitalnetwork.de/video/x' }] }) as unknown as Title
const titles = new Map([titel(900001, 'Sprungreihe'), titel(900002, 'Echte Reihe'), titel(900003, 'Freie Reihe'), titel(900004, 'Laufende Reihe', 7)].map((t) => [t.id, t]))
belegeAdnUeberKatalog({ titles })
const ton = [...titles.values()].map((t) => String(t.streams[0]!.dub)).join()
pruefe('Katalog: Sprungreihe und laufende Sprungreihe offen, die beiden anderen deutsch', ton === 'undefined,true,true,undefined', ton)
const { adnShowsLesen } = await import('./bau/cartoon-adn.ts')
pruefe('Cartoon-Weg: beide Sprungreihen fehlen', adnShowsLesen().map((s) => s.showId).join() === '902,901', adnShowsLesen().map((s) => s.showId))

console.log('\nProzess: check-handbelege')
const tsx = createRequire(join(import.meta.dirname, '..', 'package.json')).resolve('tsx/cli')
function lauf(yamlText: string): { status: number | null; text: string } {
  schreibe('data/dub-confirmed.yaml', yamlText)
  const p = spawnSync(process.execPath, [tsx, resolve(import.meta.dirname, 'check-handbelege.ts')], { cwd: wurzel, encoding: 'utf8', env: { ...process.env, AK_ROOT: wurzel }, timeout: 120000, windowsHide: true })
  return { status: p.status, text: `${p.stdout}${p.stderr}` }
}
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
schreibe('public/data/titles.json', [{ id: 900001, slug: 'probe', format: 'TV', streams: [] }])
for (const d of ['cartoons', 'ohne-synchro', 'releases']) schreibe(`public/data/${d}.json`, [])
const vonHand = lauf(altesNein + text(zeile()))
pruefe('von Hand auf die Schnittstelle gestützt: Exit 1 mit klarer Meldung', vonHand.status === 1 && vonHand.text.includes('stützen „deutsch“ allein auf ADNs nachträgliche Umstellung') && vonHand.text.includes('900001 (2026-12-07)'), vonHand)
const gemeldet = lauf(altesNein + text(zeile({ note: 'Folgen 1–6 mit deutschem Ton — Tonspuren: ja, de' })))
pruefe('Meldung der Erweiterung: Warnung, Exit 0', gemeldet.status === 0 && /⚠ WARNUNG Handbelege: 1 ADN-Meldung/.test(gemeldet.text), gemeldet)
const sauber = lauf(altesNein)
pruefe('ohne solchen Beleg: grün, keine Warnung', sauber.status === 0 && sauber.text.includes('✓ Kein ADN-Handbeleg stützt') && !sauber.text.includes('ADN-Meldung'), sauber)

rmSync(wurzel, { recursive: true, force: true })
console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt` : '\nalle Zusicherungen erfüllt')
process.exit(fehler ? 1 : 0)
