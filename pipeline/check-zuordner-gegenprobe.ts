/**
 * Die Gegenprobe des Zuordners (`zuordner-gegenprobe.ts`, 02.01.2027) als Prozess gegen eine Wegwerf-Wurzel: Sie muss richtige, falsche und
 * fehlende Antworten auseinanderhalten. Meldete sie still „0 falsch“, ginge jede schlechte Regel durch.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const netflix = (n: number) => `https://www.netflix.com/title/${n}`
const buchstabe = (i: number) => 'abcdefghijklmnopqrstuvwxyz'[i]!
/* Je Serie zwei Staffeln mit je vier Folgen, jede mit eigenem Titel. */
const SERIEN = [-900021, -900022, -900023, -900024]
const folgentitel = (serie: number, nr: number) => `Abenteuer ${buchstabe(-serie - 900021)}${buchstabe(nr - 1)} Nummer`
const cartoon = (id: number) => ({ id, titleDe: `Serie ${id}`, format: 'TV', jpYear: 2000, episodes: 8, staffeln: [{ nr: 1, folgen: 4 }, { nr: 2, folgen: 4 }], staffelnQuelle: 'handbeleg', streams: [{ platform: 'netflix', url: netflix(-id) }] })
/** Netflix-Staffel `nr`, deren Folgentitel in unserer Zählung bei `ab` beginnen; ohne `ab` ohne Titel. */
const seite = (serie: number, nr: number, ab: number | null, gemeldet = 4) => [String(-serie), { staffeln: [{ seq: nr, name: `St. ${nr}`, folgen: 4, erste: 1 }], folgen: Object.fromEntries(Array.from({ length: gemeldet }, (_, i) => [i + 1, { t: ab === null ? null : folgentitel(serie, ab + i), s: nr, ton: 'gemessen', b: 'dub', sp: null, am: '2026-12-01' }])) }]
const REIHE = [[900031, 'Super Kickers 2006', 52, '2001-10-07', ''], [900032, 'Captain Tsubasa', 52, '2018-04-03', 'Captain Tsubasa (2018)'], [900033, 'Captain Tsubasa: Staffel 2 - Die Junioren', 39, '2023-10-01', '']] as const
const titel = REIHE.map(([id, titleDe, episodes, jpStart, titleEn]) => ({ id, titleDe, titleEn, format: 'TV', episodes, jpYear: Number(jpStart.slice(0, 4)), franchiseId: 900031, streams: [] }))
const beleg = (id: number, plattform: string, url: string, note: string, bereich?: [number, number]) =>
  `- anilistId: ${id}\n  platform: ${plattform}\n  url: ${url}\n  dub: true\n${bereich ? `  dubRanges:\n    - from: ${bereich[0]}\n      to: ${bereich[1]}\n      dub: true\n` : ''}  checkedAt: '2026-12-01'\n  note: '${note}'\n`

function lauf(welche: string[], belege: string): string {
  const tmp = mkdtempSync(join(tmpdir(), 'zuordner-gegenprobe-'))
  try {
    for (const ordner of ['data', 'public/data']) mkdirSync(join(tmp, ordner), { recursive: true })
    const schreibe = (datei: string, inhalt: unknown) => writeFileSync(join(tmp, datei), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
    schreibe('public/data/titles.json', titel)
    schreibe('public/data/cartoons.json', SERIEN.map(cartoon))
    schreibe('public/data/franchises.json', { 900031: REIHE.map(([id, name, episodes, jpStart]) => ({ id, name, episodes, jpStart, format: 'TV' })) })
    schreibe(join('data', 'pruefliste-regeln.json'), { erweitert: true })
    schreibe('data/cartoon-folgen.json', Object.fromEntries(SERIEN.map((id) => [id, { folgen: Array.from({ length: 8 }, (_, i) => ({ s: i < 4 ? 1 : 2, e: (i % 4) + 1, de: folgentitel(id, i + 1), en: `Episode title ${i + 1}` })) }])))
    /* Serie 1 stimmt; Serie 2 meldet unter Nummer 1 die Folgen von Staffel 2; Serie 3 hat keine Folgentitel; Serie 4 ist nur halb gemeldet. */
    schreibe('data/anbieter-roh.json', { netflix: Object.fromEntries([seite(-900021, 2, 5), seite(-900022, 1, 5), seite(-900023, 1, null), seite(-900024, 1, 1, 3)]) })
    schreibe('data/dub-confirmed.yaml', belege)
    const r = spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline/zuordner-gegenprobe.ts'), ...welche], { cwd: wurzel, encoding: 'utf8', windowsHide: true, timeout: 120_000, env: { ...process.env, AK_ROOT: tmp, NETFLIX_ROH: '' } })
    if (r.status !== 0) fehler.push(`Lauf endete mit ${r.status}: ${`${r.stdout}${r.stderr}`.slice(-600)}`)
    return r.stdout.split('\n').filter((z) => z && !z.startsWith('[pipeline]')).join('\n')
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const prime = (id: number, kennung: string, folgen: number) => beleg(id, 'primevideo', `https://www.amazon.de/dp/${kennung}`, `Amazon-Seite ${kennung}: alle ${folgen} Folgen geprüft`)
const NETFLIX_BELEGE = beleg(-900021, 'netflix', netflix(900021), 'Folge 4 — Netflix: St. 2', [5, 8]) + beleg(-900022, 'netflix', netflix(900022), 'Folge 4 — Netflix: Staffel 1', [1, 4]) + beleg(-900022, 'netflix', netflix(900022), 'Folge 4 — Netflix: Staffel 12', [5, 8])

const nummer = lauf(['nummer'], NETFLIX_BELEGE)
gleich('Nummer: eine Antwort stimmt, eine widerspricht den Folgentiteln', nummer, 'Nummer und Folgenzahl (Netflix, Wahrheit: Folgentitel): 2 gefragt, 2 Antworten, 1 falsch\n  ✗ Netflix 900022 Staffel 1, 4 Folgen: -900022 Staffel 1 statt -900022 Staffel 2')
const titelweg = lauf(['titel'], NETFLIX_BELEGE)
gleich('Titel: die Regel widerspricht dem Beleg, der die Nummer des Anbieters trägt', titelweg, 'Folgentitel und Folgenzahl (Netflix, Wahrheit: Handbeleg): 2 gefragt, 2 Antworten, 1 falsch\n  ✗ Netflix 900022 Staffel 1: -900022 Staffel 2 (5–8) statt -900022 1–4')
/* „Captain Tsubasa (2018)“ mit 91 Folgen sind 52 + 39. Steht der Beleg an der Serie von 2001, ist dieselbe Antwort falsch. */
const richtig = lauf(['name'], prime(900032, 'B0PROBE091', 91) + prime(900033, 'B0PROBE011', 11))
const falsch = lauf(['name'], prime(900031, 'B0PROBE091', 91))
gleich('Name: Antworten und falsche werden gezählt', [richtig, falsch].map((a) => a.replace(/\d+ gefragt, /, '')), ['Name und zweites Merkmal (Prime): 1 Antworten, 0 falsch', 'Name und zweites Merkmal (Prime): 1 Antworten, 1 falsch\n  ✗ B0PROBE091 „Captain Tsubasa (2018)“, 91 Folgen: 900032,900033 statt 900031'])
const alle = lauf([], NETFLIX_BELEGE)
gleich('Ohne Angabe laufen alle drei', alle.split('\n').filter((z) => z.includes('gefragt')).map((z) => z.split(':')[0]), ['Name und zweites Merkmal (Prime)', 'Nummer und Folgenzahl (Netflix, Wahrheit', 'Folgentitel und Folgenzahl (Netflix, Wahrheit'])

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Gegenprobe des Zuordners: richtig, falsch und offen werden unterschieden')
