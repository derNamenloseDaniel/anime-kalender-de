/**
 * Der echte Ablauf von `fetch-netflix-abzug.ts` gegen eine Kulisse (`AK_ROOT`, Attrappe `tools/netflix-abzug-mock.mjs`): holen, speichern,
 * zuordnen, und beim nächsten Lauf ohne neuen Abzug noch einmal zuordnen, wenn unser Bestand besser geworden ist. Einträge aus einzelnen
 * Meldungen in `prime-zugeordnet.json` bleiben, wie sie sind.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { MIRACULOUS, PETTERSSON, PETTERSSON_CARTOON } from './fixtures/netflix-abzug.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/netflix-abzug-mock.mjs')).href

let verletzt = 0
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  const [i, s] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (i !== s) verletzt++
  console.log(i === s ? `  ✓ ${was}` : `  ✖ ${was}: ${i} statt ${s}`)
}

const kulisse = mkdtempSync(join(tmpdir(), 'netflix-abzug-'))
const schreibe = (pfad: string, inhalt: unknown) => {
  mkdirSync(dirname(join(kulisse, pfad)), { recursive: true })
  writeFileSync(join(kulisse, pfad), JSON.stringify(inhalt))
}
const lies = <T>(pfad: string): T | null => (existsSync(join(kulisse, pfad)) ? (JSON.parse(readFileSync(join(kulisse, pfad), 'utf8')) as T) : null)
function lauf(skript: string, antworten: unknown[], mehr: Record<string, string> = {}) {
  schreibe('antworten.json', antworten)
  writeFileSync(join(kulisse, 'abrufe.txt'), '')
  const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline', skript)], { cwd: kulisse, encoding: 'utf8', timeout: 60_000, env: { ...process.env, AK_ROOT: kulisse, LAUF_TOKEN: 'test', ...mehr } })
  return { exit: r.status, aus: r.stdout + r.stderr, abrufe: readFileSync(join(kulisse, 'abrufe.txt'), 'utf8').split('\n').filter(Boolean).map((u) => new URL(u).search) }
}
type Liste = { zugeordnet: { seasonId: string; titelId: number }[]; offen: { reihe: string; seasonId: string; grund: string }[] }
const LISTE = 'data/netflix-abzug-zuordnung.json'
const ALT = { 'https://www.netflix.com/title/5': { titleId: 5, plattform: 'netflix', asin: null, folgen: [{ unsere: 1, sprachen: ['de|Deutsch'] }] } }
const amTag = <T extends object>(a: T, am: string) => ({ ...a, am })

try {
  schreibe('public/data/ohne-synchro.json', [])
  schreibe('public/data/animationsfilme.json', [])
  schreibe('public/data/cartoons.json', [PETTERSSON_CARTOON])
  schreibe('data/dub-confirmed.yaml', [])
  schreibe('data/prime-zugeordnet.json', ALT)

  /* Vor der ersten Zuordnung: titles.json und prime-zugeordnet.json dürfen fehlen. */
  const leer = lauf('fetch-netflix-abzug.ts', [{ abzuege: [], weiter: null }])
  gleich('keine Abzüge: nichts geschrieben', [leer.aus.includes('Netflix-Abzüge: keine'), leer.exit, lies('data/netflix-abzug.json'), lies(LISTE), lies('data/prime-zugeordnet.json')], [true, 0, null, null, ALT])
  const alterWorker = lauf('fetch-netflix-abzug.ts', [{ pruefungen: [] }])
  gleich('Worker ohne die Route: kein Fehler, nichts geschrieben', [alterWorker.exit, alterWorker.aus.includes('kennt die Route noch nicht'), lies('data/netflix-abzug.json')], [0, true, null])

  const erster = lauf('fetch-netflix-abzug.ts', [{ abzuege: [amTag(PETTERSSON(), '2026-12-29T10:00:00Z')], weiter: 'netflix-abzug:80227705' }, { abzuege: [amTag(MIRACULOUS(), '2026-12-29T09:00:00Z')], weiter: null }])
  gleich('zwei Seiten geholt', [erster.exit, erster.abrufe], [0, ['?abzug=1&seit=&nach=', '?abzug=1&seit=&nach=netflix-abzug%3A80227705']])
  const datei = readFileSync(join(kulisse, 'data/netflix-abzug.json'), 'utf8')
  gleich('gespeichert ohne Beschreibung und Felder, je Staffel eine Zeile', [Object.keys(JSON.parse(datei) as object), datei.includes('Beschreibung'), datei.includes('runtimeSec'), datei.split('\n').filter((z) => z.includes('"seasonId"')).length], [['80164216', '80227705'], false, false, 10])
  const zugeordnet = lies<Record<string, { titleId: number; folgen: unknown[] }>>('data/prime-zugeordnet.json')!
  gleich('die Liste ist im Diff lesbar', readFileSync(join(kulisse, LISTE), 'utf8').split('\n').length > 50, true)
  gleich('ein neuer Eintrag, der alte unverändert', [Object.keys(zugeordnet), zugeordnet['https://www.netflix.com/title/5']], [['https://www.netflix.com/title/5', 'https://www.netflix.com/title/80227705#abzug--65740'], ALT['https://www.netflix.com/title/5']])
  const liste = lies<Liste>(LISTE)!
  gleich('Pettersson zugeordnet, Miraculous offen mit Grund', [liste.zugeordnet.map((z) => z.seasonId), liste.offen.length, new Set(liste.offen.map((o) => o.grund))], [['2', '1'], 8, new Set(['kein Titel von uns zu dieser Adresse'])])
  gleich('der Lauf nennt die Zahlen und die offenen Staffeln', erster.aus.includes('Netflix-Abzüge: 2 Titel, 2 Staffeln zugeordnet, 8 offen, 1 Einträge') && erster.aus.includes('Miraculous – Geschichten von Ladybug und Cat Noir, Staffel 5 Part 1 (2 Folgen): kein Titel von uns'), true)
  const pruefung = lauf('check-netflix-abzug-bestand.ts', [])
  gleich('die Prüfung liest die offene Liste', [pruefung.exit, pruefung.aus.split('\n').filter((z) => z.includes('⚠ WARNUNG Netflix-Staffel offen')).length, pruefung.aus.includes('weder zugeordnet noch offen')], [0, 8, false])
  schreibe(LISTE, { ...liste, offen: liste.offen.slice(1), zugeordnet: [{ ...liste.zugeordnet[0], ohneBeleg: 'kein Ton gemeldet' }, liste.zugeordnet[1]] })
  const luecke = lauf('check-netflix-abzug-bestand.ts', []).aus
  gleich('und warnt, wenn eine Staffel in ihr fehlt oder ohne Beleg blieb', [luecke.includes('weder zugeordnet noch offen'), luecke.includes('ohne Beleg: Pettersson und Findus, Pettersson und Findus, Staffel 2 (80227705): kein Ton gemeldet')], [true, true])

  /* Jetzt führen wir Staffel 1: derselbe gespeicherte Abzug, kein neuer Durchgang. Der Cartoon verliert seine Staffelzahlen. */
  schreibe('public/data/titles.json', [{ id: 900077, titleDe: 'Miraculous: Geschichten von Ladybug und Cat Noir', format: 'TV', episodes: 4, streams: [] }, { id: 10011124, titleDe: 'Miraculous: Geschichten von Ladybug und Cat Noir', format: 'TV', episodes: 4, streams: [] }])
  schreibe('public/data/folgen/10011124.json', { f: [[1, 'Stürmisches Wetter'], [2, 'Der Bubbler'], [3, 'Der Pharao'], [4, 'Lady WiFi']] })
  schreibe('public/data/cartoons.json', [{ ...PETTERSSON_CARTOON, staffeln: [{ nr: 1, folgen: 26 }, { nr: 2, folgen: 26 }] }])
  const zweiter = lauf('fetch-netflix-abzug.ts', [{ abzuege: [], weiter: null }])
  gleich('gefragt wird ab dem jüngsten Abzug', zweiter.abrufe, ['?abzug=1&seit=2026-12-29T10%3A00%3A00Z&nach='])
  gleich('der alte Abzug ist neu zugeordnet, die nicht mehr sichere Zuordnung ist weg', Object.keys(lies<object>('data/prime-zugeordnet.json')!), ['https://www.netflix.com/title/5', 'https://www.netflix.com/title/80164216#abzug-10011124'])
  gleich('der gespeicherte Abzug ist derselbe', readFileSync(join(kulisse, 'data/netflix-abzug.json'), 'utf8'), datei)

  /* Die Adresse gehört laut Handbeleg einem anderen Titel: der vorhandene Riegel weist ab. */
  schreibe('data/dub-confirmed.yaml', [{ anilistId: 77, platform: 'netflix', url: 'https://www.netflix.com/title/80164216', dub: true }])
  const vorher = lies<object>('data/prime-zugeordnet.json')
  const fehler = lauf('fetch-netflix-abzug.ts', [{ status: 500 }])
  gleich('Worker nicht erreichbar: Lauf meldet es, die gespeicherten Abzüge werden trotzdem zugeordnet', [fehler.exit, fehler.aus.includes('HTTP 500') && !fehler.aus.includes('kennt die Route noch nicht'), JSON.stringify(vorher) !== JSON.stringify(lies('data/prime-zugeordnet.json'))], [1, true, true])
  gleich('abgewiesen und mit Grund offen', [Object.keys(lies<object>('data/prime-zugeordnet.json')!), lies<Liste>(LISTE)!.offen.filter((o) => o.seasonId === '11').map((o) => o.grund)], [['https://www.netflix.com/title/5'], ['Adresse gehört Handbeleg:77: Zuordnung zu 10011124 abgewiesen']])
  const ohneToken = lauf('fetch-netflix-abzug.ts', [], { LAUF_TOKEN: '' })
  gleich('ohne Token: kein Abruf', [ohneToken.exit, ohneToken.abrufe, ohneToken.aus.includes('LAUF_TOKEN fehlt')], [0, [], true])

  rmSync(join(kulisse, 'data/prime-zugeordnet.json'))
  const endlos = lauf('fetch-netflix-abzug.ts', [{ abzuege: [amTag({ ...PETTERSSON(), reihe: '99' }, '2026-12-30T10:00:00Z')], weiter: 'netflix-abzug:99' }])
  gleich('eine Antwort ohne Ende: Halt nach 200 Seiten mit Warnung, das Geholte bleibt', [endlos.exit, endlos.abrufe.length, endlos.aus.includes('die Seitengrenze greift'), Object.keys(lies<object>('data/netflix-abzug.json')!)], [1, 200, true, ['99', '80164216', '80227705']])
  gleich('fehlt prime-zugeordnet.json, entsteht sie', Object.keys(lies<object>('data/prime-zugeordnet.json')!), [])
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`FEHL check-netflix-abzug-lauf: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-netflix-abzug-lauf: alle Zusicherungen halten.')
