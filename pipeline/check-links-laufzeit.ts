/**
 * Laufzeittest statt Quelltext-Zusicherung für `check-links.ts` (Muster 2472): der Prüflauf als Prozess gegen eine Kulisse im Temp-Ordner
 * (`AK_ROOT`, cwd) mit Abruf-Attrappe, die jede angefragte Adresse in eine Datei schreibt.
 * 1. Ein 404 wird nicht zweimal gefragt.
 * 2. Geprüft wird `seite` eines Wegs, nicht JustWatchs Adresse (`url`); ohne `seite` die `url`.
 * 3. `unklar` ist beim nächsten Lauf wieder fällig, auch bei frischem Datum (`istFaellig`).
 * 4. Unter `--limit` kommt ein Netflix-Eintrag mit `erstes404` vor älteren fälligen Adressen dran (Vorrang).
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { istFaellig } from './lib/link-befund.ts'

const wurzel = resolve(import.meta.dirname, '..')
const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}

const NETFLIX = 'https://www.netflix.com/title/404404'
/* Netflix: zweites 404 nach dem ersten (seit 2020 vermerkt) und viele Adressen, die vorher 200 waren und jetzt 404 melden. */
const NETFLIX_ZWEITES = 'https://www.netflix.com/title/404405'
const RAUSCHEN = Array.from({ length: 22 }, (_, i) => `https://www.netflix.com/title/${810000 + i}`)
const JW = 'https://www.justwatch.com/de/serie/weg-ueber-justwatch'
const SEITE = 'https://www.disneyplus.com/series/seite'
/* Antworten je Adresse: [Status, Text]. */
const antworten: Record<string, [number, string]> = {
  [SEITE]: [200, ''],
  [NETFLIX]: [404, ''],
  [NETFLIX_ZWEITES]: [404, ''],
  ...Object.fromEntries(RAUSCHEN.map((u) => [u, [404, '']])),
}

const tmp = mkdtempSync(join(process.argv[2] ?? tmpdir(), 'check-links-laufzeit-'))
try {
  mkdirSync(join(tmp, 'public/data'), { recursive: true })
  mkdirSync(join(tmp, 'data'), { recursive: true })
  const wege = [
    { platform: 'disneyplus', url: JW, seite: SEITE },
    { platform: 'netflix', url: NETFLIX },
    { platform: 'netflix', url: NETFLIX_ZWEITES },
    ...RAUSCHEN.map((url) => ({ platform: 'netflix', url })),
  ]
  writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify([{ id: 900001, streams: wege }]))
  const vorbefund = {
    [NETFLIX_ZWEITES]: { status: 'unklar', geprueftAm: '2020-01-01', erstes404: '2020-01-01' },
    ...Object.fromEntries(RAUSCHEN.map((u) => [u, { status: 200, geprueftAm: '2020-01-01' }])),
  }
  writeFileSync(join(tmp, 'data/link-check.json'), JSON.stringify(vorbefund))
  const anfragen = join(tmp, 'anfragen.txt')
  const stub = join(tmp, 'fetch-stub.mjs')
  writeFileSync(
    stub,
    `import { appendFileSync } from 'node:fs'
const antworten = ${JSON.stringify(antworten)}
globalThis.fetch = async (url) => {
  appendFileSync(${JSON.stringify(anfragen)}, String(url) + '\\n')
  const a = antworten[String(url)]
  if (!a) throw new Error('Attrappe: unerwartet ' + url)
  return new Response(a[1], { status: a[0] })
}
`,
  )
  appendFileSync(anfragen, '')
  const r = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(join(wurzel, 'node_modules/tsx/dist/esm/index.mjs')).href, '--import', pathToFileURL(stub).href, join(wurzel, 'pipeline/check-links.ts'), '--abrufen', '--pause', '1'],
    { cwd: tmp, env: { ...process.env, AK_ROOT: tmp }, windowsHide: true, encoding: 'utf8', timeout: 60_000 },
  )
  pruefe('Lauf endet mit 0', r.status === 0, `${r.stdout}${r.stderr}`.slice(-400))
  const bestand = JSON.parse(readFileSync(join(tmp, 'data/link-check.json'), 'utf8')) as Record<string, { status: unknown }>
  const gefragt = readFileSync(anfragen, 'utf8').split('\n').filter(Boolean)

  const nf = bestand as Record<string, { status: unknown; erstes404?: string }>
  pruefe('erstes Netflix-404 ist unklar mit erstem Tag', nf[NETFLIX]?.status === 'unklar' && typeof nf[NETFLIX]?.erstes404 === 'string', nf[NETFLIX])
  pruefe('zweites Netflix-404 nach Jahren ist 404', nf[NETFLIX_ZWEITES]?.status === 404, nf[NETFLIX_ZWEITES])
  pruefe('Netflix 200 -> 404 im Lauf: unklar, nicht 404', RAUSCHEN.every((u) => nf[u]?.status === 'unklar' && nf[u]?.erstes404 !== undefined), nf[RAUSCHEN[0]])
  const vermerkt = bestand as Record<string, { rausch?: unknown }>
  pruefe('verrauschter Netflix-Lauf: Befunde tragen rausch, andere Anbieter nicht', RAUSCHEN.every((u) => vermerkt[u]?.rausch === true) && vermerkt[SEITE]?.rausch === undefined, vermerkt[RAUSCHEN[0]])
  pruefe('Wächter: viele Wechsel einer Plattform warnen im Lauf', /WARNUNG Linkprüfung verrauscht: netflix[.]com 22 von 22/.test(`${r.stdout}${r.stderr}`), `${r.stdout}${r.stderr}`.slice(-600))
  pruefe('Netflix-404 wird nur einmal gefragt', gefragt.filter((a) => a === NETFLIX).length === 1, gefragt)
  pruefe('geprüft wird `seite`, nicht JustWatchs `url`', gefragt.includes(SEITE) && !gefragt.includes(JW) && !(JW in bestand), gefragt)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

/**
 * 6. Das zweite Netflix-404 kommt unter dem Limit des Wochenlaufs dran: 8 ältere fällige Adressen liegen davor, `--limit 3`.
 * Ohne Vorrang für `erstes404` fragte der Lauf nur die drei ältesten (Wochenlauf: 400 von ~3 600 fälligen).
 */
const tmp2 = mkdtempSync(join(process.argv[2] ?? tmpdir(), 'check-links-limit-'))
try {
  mkdirSync(join(tmp2, 'public/data'), { recursive: true })
  mkdirSync(join(tmp2, 'data'), { recursive: true })
  const zwei = 'https://www.netflix.com/title/404406'
  const aelter = Array.from({ length: 8 }, (_, i) => `https://www.netflix.com/title/8200000${i}`)
  const wege2 = [...aelter, zwei].map((url) => ({ platform: 'netflix', url }))
  writeFileSync(join(tmp2, 'public/data/titles.json'), JSON.stringify([{ id: 900002, streams: wege2 }]))
  const vorbefund2 = {
    [zwei]: { status: 'unklar', geprueftAm: '2020-02-01', erstes404: '2020-02-01' },
    ...Object.fromEntries(aelter.map((u, i) => [u, { status: 'unklar', geprueftAm: `2019-01-0${i + 1}` }])),
  }
  writeFileSync(join(tmp2, 'data/link-check.json'), JSON.stringify(vorbefund2))
  const anfragen2 = join(tmp2, 'anfragen.txt')
  const stub2 = join(tmp2, 'fetch-stub.mjs')
  writeFileSync(
    stub2,
    `import { appendFileSync } from 'node:fs'
globalThis.fetch = async (url) => {
  appendFileSync(${JSON.stringify(anfragen2)}, String(url) + '\\n')
  return new Response('', { status: 404 })
}
`,
  )
  appendFileSync(anfragen2, '')
  const r2 = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(join(wurzel, 'node_modules/tsx/dist/esm/index.mjs')).href, '--import', pathToFileURL(stub2).href, join(wurzel, 'pipeline/check-links.ts'), '--abrufen', '--pause', '1', '--limit', '3'],
    { cwd: tmp2, env: { ...process.env, AK_ROOT: tmp2 }, windowsHide: true, encoding: 'utf8', timeout: 60_000 },
  )
  pruefe('Limit-Lauf endet mit 0', r2.status === 0, `${r2.stdout}${r2.stderr}`.slice(-400))
  const gefragt2 = readFileSync(anfragen2, 'utf8').split('\n').filter(Boolean)
  pruefe('Limit 3: Netflix mit erstem 404 kommt vor 8 älteren fälligen dran', gefragt2.includes(zwei), gefragt2)
  pruefe('Limit 3: genau 3 Adressen, die zwei übrigen sind die ältesten', gefragt2.length === 3 && gefragt2.includes(aelter[0]) && gefragt2.includes(aelter[1]), gefragt2)
} finally {
  rmSync(tmp2, { recursive: true, force: true })
}

pruefe('unklar ist bei frischem Datum wieder fällig', istFaellig({ status: 'unklar', geprueftAm: '2999-12-31' }, '2026-01-01') === true)
pruefe('200 mit frischem Datum ist nicht fällig', istFaellig({ status: 200, geprueftAm: '2999-12-31' }, '2026-01-01') === false)

if (fehler.length) {
  console.error(`check-links-laufzeit: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log('check-links-laufzeit: Netflix-404 erst unklar, seite statt JustWatch-Adresse geprüft, erstes404 vor älteren Fälligen.')
