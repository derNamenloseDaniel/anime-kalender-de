/**
 * Prozesstest zur Erstausgabe-Bilanz in `check-handbelege.ts` (PR 5638, Prüfer-Auflage 3): das echte Skript läuft gegen eine Kulisse (`AK_ROOT`,
 * Wegwerf-Ordner unter `os.tmpdir()`) in der Bleach-Lage (Disney+ 25.07.2026, Verlag „The Walt Disney Company“): Nein am 20.08., Ja am 08.10.
 * Das jüngste Urteil ist Ja, `erstausgabeTrotzNein` sieht also nichts; erst die Bilanz gegen die Prüfungen mit Tag findet das Nein ab dem Katalogtag.
 * Fall 1: Marke mit Nein ab dem Tag: Exit 1 mit Fehlertext. Fall 2: Marke mit Ja am Tag: Exit 0, Bilanzzeile. Fall 3: ohne Marke: Exit 0.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const WAECHTER = resolve(dirname(fileURLToPath(import.meta.url)), 'check-handbelege.ts')
let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} ${JSON.stringify(info)}`)
}

const ID = 961502
const TAG = '2026-07-25'
const titel = [{ id: ID, slug: 'erstausgabe-bilanz-probe', format: 'TV', streams: [{ platform: 'disneyplus', url: '', dub: true }] }]
const pruefung = (dub: boolean, datum: string): string => `- anilistId: ${ID}
  title: "Erstausgabe Bilanz Probe"
  platform: disneyplus
  dub: ${dub}
  checkedAt: '${datum}'
  note: "${dub ? 'Tonspuren de' : 'nur mit Untertiteln'}"
`
const termin = (erstausgabe: boolean) => ({
  slug: `anisearch-${ID}-disneyplus`,
  titleId: ID,
  name: 'Erstausgabe Bilanz Probe',
  platform: 'disneyplus',
  releaseType: 'batch',
  dateMeaning: 'available-from',
  ...(erstausgabe ? { erstausgabe: true } : {}),
  schedule: { firstEpisodeDate: TAG, episodeCount: 10, lastEpisodeDate: TAG },
  sources: ['https://www.disneyplus.com/de-de'],
})

function lauf(yamlText: string, releases: unknown[]): { status: number; text: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'check-handbelege-erstausgabe-'))
  try {
    for (const d of ['data/curated', 'public/data']) mkdirSync(join(wurzel, d), { recursive: true })
    writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), yamlText)
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titel))
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    for (const d of ['cartoons', 'ohne-synchro']) writeFileSync(join(wurzel, `public/data/${d}.json`), '[]')
    try {
      const text = execFileSync(process.execPath, [WAECHTER], { cwd: wurzel, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 120000 })
      return { status: 0, text }
    } catch (e) {
      const x = e as { status?: number; stdout?: string; stderr?: string }
      return { status: x.status ?? -1, text: `${x.stdout ?? ''}${x.stderr ?? ''}` }
    }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const bleach = lauf(pruefung(false, '2026-08-20') + pruefung(true, '2026-10-08'), [termin(true)])
pruefe(
  'Bleach-Lage (Nein 20.08., Ja 08.10.) mit Marke: Exit 1, Fehlertext nennt den Termin',
  bleach.status === 1 && /^.*Erstveröffentlichung\(en\), obwohl eine Prüfung ab dem Katalogtag keinen deutschen Ton fand: anisearch-961502-disneyplus/m.test(bleach.text) && /^VERSTÖSSE: 1$/m.test(bleach.text),
  bleach.text.slice(-600),
)
const jaAmTag = lauf(pruefung(true, TAG), [termin(true)])
pruefe(
  'Ja am Katalogtag mit Marke: Exit 0, Bilanz 1 mit Ja am Tag',
  jaAmTag.status === 0 && /^Erstausgabe-Bilanz: 1 Erstveröffentlichungen, 1 mit Ja-Prüfung am Tag, 0 ohne Prüfung am Tag, 0 mit Nein ab dem Tag$/m.test(jaAmTag.text),
  jaAmTag.text.slice(-600),
)
const ohneMarke = lauf(pruefung(false, '2026-08-20') + pruefung(true, '2026-10-08'), [termin(false)])
pruefe(
  'Bleach-Lage ohne Marke: Exit 0, Bilanz 0',
  ohneMarke.status === 0 && /^Erstausgabe-Bilanz: 0 Erstveröffentlichungen, 0 mit Ja-Prüfung am Tag, 0 ohne Prüfung am Tag, 0 mit Nein ab dem Tag$/m.test(ohneMarke.text),
  ohneMarke.text.slice(-600),
)

if (fehler) {
  console.error(`FEHL check-handbelege-erstausgabe-lauf: ${fehler}`)
  process.exit(1)
}
console.log('check-handbelege-erstausgabe-lauf: check-handbelege bricht bei einer Erstveröffentlichung mit Nein ab dem Katalogtag ab, und nur dann.')
