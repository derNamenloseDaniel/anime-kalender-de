/**
 * Verdrahtung des Riegels `lib/netflix-ohne-staffel.ts`: `fetch-pruefungen.ts`, `fetch-rohfolgen.ts`, `fetch-folgen-zuordnung.ts`
 * und `fetch-urteile.ts` laufen gegen eine Kulisse (`AK_ROOT`, Attrappe `tools/netflix-ohne-staffel-mock.mjs`). Unter einer Adresse
 * mit zwei Staffeln kommen Folgen ohne Staffel und mit der Kennung der falschen Staffel; eine durchgezählte Reihe mit einem Titel
 * geht weiter. An der Basis landen die Folgen der Staffel 1 bei Staffel 2.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { KULISSE_DATEIEN } from '../tools/netflix-ohne-staffel-mock.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/netflix-ohne-staffel-mock.mjs')).href

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, mehr = '') => {
  if (!ok) fehler.push(mehr ? `${name} (${mehr.slice(0, 400)})` : name)
}

function lauf(skript: string, argumente: string[] = []): { aus: string; datei: (p: string) => string } {
  const kulisse = mkdtempSync(join(tmpdir(), 'netflix-ohne-staffel-'))
  try {
    for (const [pfad, inhalt] of Object.entries(KULISSE_DATEIEN)) {
      mkdirSync(dirname(join(kulisse, pfad)), { recursive: true })
      writeFileSync(join(kulisse, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
    }
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, `pipeline/${skript}`), ...argumente], {
      cwd: kulisse,
      encoding: 'utf8',
      timeout: 120000,
      env: { ...process.env, AK_ROOT: kulisse, LAUF_TOKEN: 'test', GITHUB_ENV: join(kulisse, 'github-env'), DATEN_WARNUNG: '' },
    })
    const dateien = new Map<string, string>()
    const lies = (p: string) => (existsSync(join(kulisse, p)) ? readFileSync(join(kulisse, p), 'utf8') : '')
    for (const p of ['data/dub-confirmed.yaml', 'data/netflix-folgen-staffel.json', 'data/meldungs-auffaelligkeiten.json', 'data/prime-unzugeordnet.json', 'data/prime-zugeordnet.json', 'data/folgen-zuordnung.json', 'data/urteile.json', 'data/meldungen-liegen.json', 'data/anbieter-roh.json', 'data/anbieter-staffeln.json', 'github-env']) dateien.set(p, lies(p))
    return { aus: `${r.status === 0 ? 'EXIT0' : `EXIT${r.status}`}\n${r.stdout}\n${r.stderr}`, datei: (p) => dateien.get(p) ?? '' }
  } finally {
    rmSync(kulisse, { recursive: true, force: true })
  }
}

/** Die Titelkennungen, zu denen ein Beleg-Text „Folgen …“ oder `dub` geschrieben hat. */
const belegt = (yaml: string) => [...new Set([...yaml.matchAll(/anilistId: (-?\d+)/g)].map((m) => Number(m[1])).filter((id) => id !== 8888))].sort((a, b) => a - b)

const p = lauf('fetch-pruefungen.ts')
pruefe('Meldungen: Lauf', p.aus.startsWith('EXIT0'), p.aus.slice(-900))
const yaml = p.datei('data/dub-confirmed.yaml')
pruefe('Meldungen: Folgentitel nach Staffel 1, durchgezählter Einteiler nach seinem Titel, Staffel 1 nach der Kennung', JSON.stringify(belegt(yaml)) === '[7001,7003,7004,7009,7011,7012]', yaml)
pruefe('Meldungen: keine Folge ohne Folgentitel bei Staffel 2', !yaml.includes('anilistId: 7002'), yaml)
pruefe('Meldungen: Zurückgehaltenes mit Titel und Zahl gewarnt', p.aus.includes('Netflix ohne Staffel: Doppelreihe (https://www.netflix.com/title/100): 2 zurückgehalten, 2 über den Folgentitel'), p.aus)
pruefe('Meldungen: in den Auffälligkeiten und der Statuswarnung', p.datei('data/meldungs-auffaelligkeiten.json').includes('Doppelreihe') && p.datei('github-env').includes('DATEN_WARNUNG='))
pruefe('Meldungen: Grund in meldungen-liegen', /zurückgehalten|Mit Staffel neu melden/.test(p.datei('data/meldungen-liegen.json')), p.datei('data/meldungen-liegen.json'))
pruefe('Meldungen: Staffel je Folgenkennung gemerkt', p.datei('data/netflix-folgen-staffel.json').includes('"5500":1'), p.datei('data/netflix-folgen-staffel.json'))
pruefe('Meldungen: Rohbestand hält die Folgennummer des Anbieters', p.datei('data/anbieter-roh.json').includes('"20":'), p.datei('data/anbieter-roh.json'))

pruefe('Rohbestand hält auch die durchgelassene Meldung einer Riegel-Adresse', JSON.parse(p.datei('data/anbieter-roh.json') || '{}').netflix?.['100']?.folgen?.['7']?.s === 1, p.datei('data/anbieter-roh.json'))

pruefe('Rohbestand hält die Kennungszeile im Original (ohne Staffel)', JSON.parse(p.datei('data/anbieter-roh.json') || '{}').netflix?.['300']?.folgen?.['13']?.s === null, p.datei('data/anbieter-roh.json'))
pruefe('Geerbte Liste: kein available: false', !yaml.includes('available: false'), yaml)
/* Steel Ball Run (27.12.2026): Die geerbte Liste nennt für Staffel 2 eine Folge, gemeldet sind elf. An der Basis bleiben alle zwölf liegen. */
const eintrag = (id: number) => yaml.split(/\n(?=- )/).find((b) => b.startsWith(`- anilistId: ${id}\n`)) ?? ''
pruefe('Alte geerbte Liste: elf Folgen an Staffel 2', eintrag(7012).includes('note: "Folgen 1–11 mit deutschem Ton'), eintrag(7012))
pruefe('Alte geerbte Liste: Folge 1 an Staffel 1', eintrag(7011).includes('note: "Folge 1 mit deutschem Ton'), eintrag(7011))
const liegt = p.datei('data/meldungen-liegen.json')
pruefe('Alte geerbte Liste: nichts bleibt liegen', !liegt.includes('Phasenreihe'), liegt)
pruefe('Lücke in den Meldungen: die Liste wächst nur bis zu ihr, die Meldungen bleiben liegen', liegt.includes('Staffel 2: Anbieter 2 Folgen, wir 11') && !belegt(yaml).includes(7022), liegt)
const listen = p.datei('data/anbieter-staffeln.json')
const stand = JSON.parse(listen) as Record<string, { gemeldetAm?: string }>
pruefe('Geerbte Liste: kein neues Datum', !stand['100']?.gemeldetAm && !stand['300']?.gemeldetAm && !stand['500']?.gemeldetAm, listen)
pruefe('Eigene Liste (Meldung mit Staffel): datiert', !!stand['200']?.gemeldetAm, listen)
const rohbestand = p.datei('data/anbieter-roh.json')
pruefe('Geerbte Liste: im Rohbestand nicht datiert', JSON.parse(rohbestand || '{}').netflix?.['100'] !== undefined && !JSON.parse(rohbestand || '{}').netflix['100'].staffelnAm, rohbestand)

const r = lauf('fetch-rohfolgen.ts')
pruefe('Rohfolgen: Lauf', r.aus.startsWith('EXIT0'), r.aus.slice(-900))
const zugeordnet = r.datei('data/prime-zugeordnet.json')
pruefe('Rohfolgen: Folgentitel nach Staffel 1', /"titleId": ?7001/.test(zugeordnet), zugeordnet)
pruefe('Rohfolgen: nichts bei Staffel 2', !/"titleId": ?7002/.test(zugeordnet), zugeordnet)
pruefe('Rohfolgen: offen mit Grund', r.datei('data/prime-unzugeordnet.json').includes('Netflix ohne Staffel: zurückgehalten'), r.datei('data/prime-unzugeordnet.json'))

const f = lauf('fetch-folgen-zuordnung.ts', ['--voll'])
pruefe('Folgenzuordnung: Lauf', f.aus.startsWith('EXIT0'), f.aus.slice(-900))
const zuordnung = f.datei('data/folgen-zuordnung.json')
pruefe('Folgenzuordnung: Folgentitel nach Staffel 1', /"titel": ?7001/.test(zuordnung), zuordnung)
pruefe('Folgenzuordnung: Zurückgehaltenes bekommt keinen Eintrag', !zuordnung.includes('netflix:5520'), zuordnung)
pruefe('Folgenzuordnung: nichts bei Staffel 2', !/"titel": ?7002/.test(zuordnung), zuordnung)

const u = lauf('fetch-urteile.ts', ['--voll'])
pruefe('Urteile: Lauf', u.aus.startsWith('EXIT0'), u.aus.slice(-900))
const urteile = u.datei('data/urteile.json')
pruefe('Urteile: Staffel 1 Folge 2 über den Folgentitel', urteile.includes('"7001|netflix|2"'), urteile)
pruefe('Urteile: nichts bei Staffel 2', !urteile.includes('"7002|'), urteile)

if (fehler.length) {
  console.error(`FEHL check-netflix-ohne-staffel-lauf:\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-netflix-ohne-staffel-lauf: vier Läufe halten die Folgen ohne Staffel von der falschen Staffel fern.')
