/**
 * Schritt „Meldungen einarbeiten“ (24.12.2026, As a Reincarnated Aristocrat Staffel 3): Prime meldet eine gemischte Staffel je
 * Folge mit `folgen: 1`. Der echte Abholer `fetch-pruefungen.ts` läuft gegen eine Wegwerf-Wurzel (`AK_ROOT`): Zehn solche Zeilen
 * einer Staffel 3 mit zwölf Folgen ergeben Folgenbereiche (vorher: „1 Folgen gemeldet, Zielstaffel hat 12“, alles blieb liegen).
 * Eine einzelne Zeile oder mehr Folgen, als die Staffel fasst, bleiben weiter liegen.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/meldung-unbekannt-mock.mjs')).href
const fehler: string[] = []
const URL_S3 = 'https://www.amazon.de/gp/video/detail/B0HJ82WR5Z'

const namen = ['Probekrat', 'Probekrat: Staffel 2', 'Probekrat: Staffel 3']
const ids = [900301, 900302, 900303]
const BESTAND = ids.map((id, i) => ({ id, titleDe: namen[i], format: 'TV', episodes: 12, franchiseId: ids[0], streams: i === 2 ? [{ platform: 'primevideo', url: URL_S3 }] : [] }))
const REIHEN = { [ids[0]!]: ids.map((id, i) => ({ id, name: namen[i], format: 'TV', jpYear: 2024 + i, episodes: 12, jpStart: `${2024 + i}-10-01`, ...(i && { staffelQuelle: i + 1 }) })) }

const zeile = (nr: number) => ({
  id: 970000 + nr,
  plattform: 'primevideo',
  url: URL_S3,
  sprachen: nr <= 7 ? '["Deutsch"]' : '["日本語"]',
  befund: nr <= 7 ? 'dub' : 'kein_dub',
  titel: namen[2],
  folgen: 1,
  folge_nr: nr,
  staffel: 3,
  staffeln: null,
  serientitel: 'Probekrat',
  notiz: null,
  teil_von: null,
  teil_bis: null,
  gemeldet_am: '2026-12-04T13:38:00.000Z',
  seiten_kennung: 'B0HJ82WR5Z',
  titel_id: ids[2],
  folge: null,
  seiten_adresse: null,
})

function lauf(zeilen: unknown[]) {
  const tmp = mkdtempSync(join(tmpdir(), 'fetch-pruefungen-staffelzahl-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
    writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(BESTAND))
    writeFileSync(join(tmp, 'public/data/franchises.json'), JSON.stringify(REIHEN))
    for (const datei of ['cartoons', 'ohne-synchro', 'ohne-synchro-namen']) writeFileSync(join(tmp, `public/data/${datei}.json`), '[]')
    writeFileSync(join(tmp, 'data/prime-zugeordnet.json'), '{}')
    writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), '')
    writeFileSync(join(tmp, 'meldungen.json'), JSON.stringify(zeilen))
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts')], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json') },
    })
    const ausgabe = `${r.stdout}\n${r.stderr}`
    if (r.status !== 0 || !ausgabe.includes('Prüfungen abgeholt')) fehler.push(`Lauf endete mit ${r.status}: ${ausgabe.slice(-600)}`)
    const datei = join(tmp, 'data/dub-confirmed.yaml')
    return { ausgabe, belege: existsSync(datei) ? readFileSync(datei, 'utf8') : '' }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}
const GRUND = 'Zielstaffel hat 12'

const gemischt = lauf(Array.from({ length: 10 }, (_, i) => zeile(i + 1)))
if (gemischt.ausgabe.includes(GRUND)) fehler.push('Zehn Folgenzeilen: als „1 Folgen gemeldet“ liegen geblieben')
if (!gemischt.belege.includes('900303')) fehler.push(`Zehn Folgenzeilen: kein Beleg geschrieben: ${gemischt.ausgabe.slice(-600)}`)
if (!/from: 1\s+to: 7\s+dub: true/.test(gemischt.belege) || !/from: 8\s+to: 10\s+dub: false/.test(gemischt.belege)) fehler.push(`Zehn Folgenzeilen: Bereiche 1–7 deutsch und 8–10 nicht deutsch fehlen:\n${gemischt.belege}`)

/* Die rothaarige Schneeprinzessin 2 (24.12.2026): zwölf deutsche Folgen, dahinter „OVA (OmU)“ als Folge 13. */
const mitOva = lauf(Array.from({ length: 13 }, (_, i) => ({ ...zeile(i + 1), sprachen: i < 12 ? '["Deutsch"]' : '["日本語"]', befund: i < 12 ? 'dub' : 'kein_dub' })))
if (!mitOva.belege.includes('900303')) fehler.push(`Staffel mit OVA: kein Beleg geschrieben: ${mitOva.ausgabe.slice(-600)}`)
if (/(from|to): 13\b/.test(mitOva.belege)) fehler.push(`Staffel mit OVA: Folge 13 steht im Beleg eines Titels mit zwölf Folgen:\n${mitOva.belege}`)

const eine = lauf([zeile(1)])
if (!eine.ausgabe.includes('1 Folgen gemeldet') || eine.belege.includes('900303')) fehler.push(`Eine Zeile: nicht liegen geblieben: ${eine.ausgabe.slice(-400)}`)

const zuviele = lauf(Array.from({ length: 19 }, (_, i) => zeile(i + 1)))
if (!zuviele.ausgabe.includes('19 Folgen gemeldet') || zuviele.belege.includes('900303')) fehler.push(`19 Zeilen: nicht liegen geblieben: ${zuviele.ausgabe.slice(-400)}`)

if (fehler.length) {
  console.error(`check-fetch-pruefungen-staffelzahl: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log('check-fetch-pruefungen-staffelzahl: Folgenzeilen mit `folgen: 1` zählen als Staffel, einzelne und zu viele bleiben liegen, eine OVA ohne Deutsch hinter der Staffel fällt weg.')
