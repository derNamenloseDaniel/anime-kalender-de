/**
 * Prime-Seite mit der Folgenzahl einer anderen Staffel (`lib/folgenzahl-andere-staffel.ts`), durch den echten Abholer
 * `fetch-pruefungen.ts` als Prozess gegen eine Wegwerf-Wurzel. Anlass 28.12.2026: Staffel 1 von Attack on Titan (25 Folgen)
 * wurde an Staffel 2 und 3 geschrieben, weil beide die Adresse schon führten.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { andereStaffel, passtZuAndererStaffel } from './lib/folgenzahl-andere-staffel.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/meldung-unbekannt-mock.mjs')).href
const fehler: string[] = []
const pruefe = (was: string, ok: boolean): void => void (ok || fehler.push(was))

const seite = (kennung: string) => `https://www.amazon.de/dp/${kennung}`
const titel = (id: number, episodes: number, kennung?: string) => ({
  id,
  titleDe: `Staffelprobe ${id}`,
  format: 'TV',
  episodes,
  streams: kennung ? [{ platform: 'primevideo', url: seite(kennung) }] : [],
})
/* Je Reihe ein Fall; die letzte Kennung der Reihe trägt genau die Folgenzahl der Seite. */
const REIHEN = [
  [titel(900101, 12, 'B0STAFFEL1'), titel(900102, 12, 'B0STAFFEL1'), titel(900103, 25)],
  [titel(900201, 12, 'B0STAFFEL2'), titel(900202, 25)],
  [titel(900301, 12, 'B0STAFFEL3'), titel(900302, 10, 'B0STAFFEL3'), titel(900303, 22)],
  [titel(900401, 12, 'B0STAFFEL4'), titel(900402, 13)],
  [titel(900501, 146, 'B0STAFFEL5'), titel(900502, 11)],
]

const zeile = (nr: number, kennung: string, folgen: number) => ({
  id: 950000 + nr,
  plattform: 'primevideo',
  url: seite(kennung),
  sprachen: '["Deutsch"]',
  befund: 'dub',
  titel: 'Staffelprobe',
  folgen,
  folge_nr: null,
  staffel: null,
  staffeln: null,
  serientitel: null,
  notiz: `Amazon-Seite ${kennung}: alle ${folgen} Folgen geprüft, Abos: Prime — Staffel nicht im Bestand, Titel von der Seite gelesen, unbekannt=1, zugang=abo`,
  teil_von: null,
  teil_bis: null,
  gemeldet_am: '2026-12-27T10:00:00.000Z',
  seiten_kennung: kennung,
  titel_id: null,
  folge: null,
})

const tmp = mkdtempSync(join(tmpdir(), 'fetch-pruefungen-staffel-'))
try {
  for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
  writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(REIHEN.flat()))
  const reihen = Object.fromEntries(REIHEN.map((r, i) => [i + 1, r.map((t, n) => ({ id: t.id, name: t.titleDe, format: 'TV', jpStart: `202${n}-01-01` }))]))
  writeFileSync(join(tmp, 'public/data/franchises.json'), JSON.stringify(reihen))
  writeFileSync(join(tmp, 'public/data/cartoons.json'), '[]')
  writeFileSync(join(tmp, 'public/data/ohne-synchro-namen.json'), '[]')
  writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), '# leer\n')
  const meldungen = [zeile(1, 'B0STAFFEL1', 25), zeile(2, 'B0STAFFEL2', 25), zeile(3, 'B0STAFFEL3', 22), zeile(4, 'B0STAFFEL4', 13), zeile(5, 'B0STAFFEL5', 11)]
  writeFileSync(join(tmp, 'meldungen.json'), JSON.stringify(meldungen))
  const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts')], {
    cwd: wurzel,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120_000,
    env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json') },
  })
  const ausgabe = `${r.stdout}\n${r.stderr}`
  pruefe(`Lauf endete mit ${r.status}: ${ausgabe.slice(-400)}`, r.status === 0 && ausgabe.includes('Prüfungen abgeholt'))
  const belege = readFileSync(join(tmp, 'data/dub-confirmed.yaml'), 'utf8')
  const geschrieben = (id: number) => belege.includes(`anilistId: ${id}\n`)
  for (const id of [900101, 900102, 900201]) pruefe(`${id}: die Seite gehört einer anderen Staffel, darf nicht geschrieben werden`, !geschrieben(id))
  for (const id of [900301, 900302, 900401, 900501]) pruefe(`${id}: passende Seite muss geschrieben werden`, geschrieben(id))
  const liste = existsSync(join(tmp, 'daniel-zum-abarbeiten', 'listen', '11-meldungen-ohne-zuordnung.md')) ? readFileSync(join(tmp, 'daniel-zum-abarbeiten', 'listen', '11-meldungen-ohne-zuordnung.md'), 'utf8') : ''
  for (const [kennung, ziel] of [['B0STAFFEL1', 900103], ['B0STAFFEL2', 900202]] as const) {
    const z = liste.split('\n').find((x) => x.includes(seite(kennung))) ?? ''
    pruefe(`${kennung}: Liste nennt Grund und richtigen Titel: ${z}`, z.includes(`nur Titel ${ziel}`))
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

/* Die Grenzen ohne Prozess. */
const T = [titel(1, 12), titel(2, 12), titel(3, 25), titel(4, 18), titel(5, 19)]
const R = T.map((t) => ({ id: t.id }))
pruefe('25 Folgen an 12+12: Titel 3', andereStaffel(25, [1, 2], T, R) === 3)
pruefe('Summe stimmt genau: kein Widerspruch', andereStaffel(24, [1, 2], [...T, titel(6, 24)], [...R, { id: 6 }]) === null)
pruefe('genau das 1,5-Fache ist noch keine andere Staffel', andereStaffel(18, [1], T, R) === null)
pruefe('darüber schon', andereStaffel(19, [1], T, R) === 5)
pruefe('ohne Titel mit dieser Zahl kein Urteil', andereStaffel(40, [1], T, R) === null)
pruefe('Zieltitel ohne Folgenzahl: kein Urteil', andereStaffel(25, [1, 7], T, R) === null)
pruefe('eine Folge ist keine Staffel', andereStaffel(1, [1], [titel(1, 0.5), titel(2, 1)], R) === null)
const netflix = [{ ...zeile(9, 'B0STAFFEL9', 25), plattform: 'netflix' }]
pruefe('nur Prime', !passtZuAndererStaffel(netflix, [1], T, new Map([[1, R]]), [], []))
pruefe('zwei Folgen sind die kleinste Staffel', andereStaffel(2, [1], [titel(1, 1), titel(2, 2)], R) === 2)
/* Die größte Zahl der Gruppe zählt, eine Zeile ohne Folgenzahl stört nicht. */
const gemischt = [{ ...zeile(10, 'B0STAFFEL9', 25), folgen: null }, zeile(11, 'B0STAFFEL9', 25), zeile(12, 'B0STAFFEL9', 12)]
const abgelegt: Parameters<typeof passtZuAndererStaffel>[5] = []
pruefe('Gruppe bleibt liegen', passtZuAndererStaffel(gemischt, [1], T, new Map([[1, R]]), [], abgelegt))
pruefe('Liste nennt, was zu tun ist', abgelegt[0]?.zuTun === 'Seite als Verweis an Titel 3 eintragen' && abgelegt[0].vorschlag.join() === '3')
const auftrag = [{ ...zeile(13, 'B0STAFFEL9', 25), notiz: 'alle 25 Folgen geprüft' }]
pruefe('ein einzelner Auftragstitel bleibt, wie er war', !passtZuAndererStaffel(auftrag, [1], T, new Map([[1, R]]), [], []))
pruefe('zwei Titel an der Adresse zählen auch ohne Kennzeichen', passtZuAndererStaffel(auftrag, [1, 2], T, new Map([[1, R]]), [], []))

if (fehler.length) {
  console.error(`check-fetch-pruefungen-andere-staffel: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log('check-fetch-pruefungen-andere-staffel: fremde Staffelseite bleibt liegen (2 Fälle), passende Seiten werden geschrieben (3 Fälle).')
