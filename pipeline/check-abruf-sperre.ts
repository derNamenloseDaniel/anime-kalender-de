/**
 * Zusicherung: **Ein versehentlicher Start ruft nichts ab.** Die Sammler, die wie Prüfungen heißen (`check-links`, `check-youtube` in beiden
 * Fassungen, `check-rtlplus`, `check-disc-uebersicht`), laufen als eigener Prozess gegen eine Kulisse im Temp-Ordner (`AK_ROOT`, cwd), in der
 * jeder eine fällige Adresse hat; `fetch` ist durch eine Attrappe ersetzt, die nur mitschreibt (kein echter Abruf möglich).
 * Ohne Schalter und außerhalb von GitHub Actions: Exit ungleich 0, kein Abruf, der Satz nennt den richtigen Aufruf.
 * Mit Schalter oder in Actions: es wird abgerufen. Die npm-Skripte setzen den Schalter.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const wurzel = resolve(import.meta.dirname, '..')
const fehler: string[] = []
let pruefungen = 0
const pruefe = (name: string, ok: boolean, info = '') => {
  pruefungen++
  if (!ok) fehler.push(`${name}${info ? `: ${info}` : ''}`)
}

interface Fall {
  skript: string
  /** Aufruf, den die Abbruchmeldung nennt. */
  aufruf: string
  dateien: Record<string, unknown>
  /** npm-Skript, das den Schalter setzen muss. */
  npm?: string
  args?: string[]
}

const titel = (platform: string, url: string) => ({ 'public/data/titles.json': [{ id: 900001, streams: [{ platform, url }] }] })
const YOUTUBE = titel('youtube', 'https://www.youtube.com/watch?v=VID00000001')

const FAELLE: Fall[] = [
  { skript: 'check-links.ts', npm: 'data:links', aufruf: 'npm run data:links', args: ['--pause', '1'], dateien: titel('netflix', 'https://www.netflix.com/title/1') },
  { skript: 'check-youtube.ts', npm: 'data:youtube', aufruf: 'npm run data:youtube', dateien: YOUTUBE },
  { skript: 'check-youtube.mjs', npm: 'data:youtube:titel', aufruf: 'npm run data:youtube:titel', args: ['--pause', '0'], dateien: YOUTUBE },
  { skript: 'check-rtlplus.mjs', npm: 'data:rtlplus', aufruf: 'npm run data:rtlplus', args: ['--pause', '0'], dateien: titel('rtlplus', 'https://plus.rtl.de/video-tv/serien/probe-1') },
  {
    skript: 'check-disc-uebersicht.ts',
    aufruf: 'npm run check:disc-uebersicht -- --abrufen',
    dateien: {
      'public/data/releases.json': [],
      'data/proposals/anime2you.json': { proposals: [{ articleUrl: 'https://www.anime2you.de/news/1/disc-neuheiten-oktober-2026/', articleTitle: 'Disc-Neuheiten' }] },
    },
  },
]

/** Ein Start in frischer Kulisse; `actions` setzt GITHUB_ACTIONS (undefined: nicht gesetzt). */
async function starte(fall: Fall, extra: string[], actions?: string): Promise<{ status: number | null; aus: string; abrufe: number }> {
  const tmp = mkdtempSync(join(tmpdir(), 'abruf-sperre-'))
  try {
    mkdirSync(join(tmp, 'data'), { recursive: true })
    for (const [pfad, inhalt] of Object.entries(fall.dateien)) {
      mkdirSync(dirname(join(tmp, pfad)), { recursive: true })
      writeFileSync(join(tmp, pfad), JSON.stringify(inhalt))
    }
    const protokoll = join(tmp, 'abrufe.txt')
    const stub = join(tmp, 'fetch-stub.mjs')
    writeFileSync(
      stub,
      `import { appendFileSync } from 'node:fs'
globalThis.fetch = async (url) => {
  appendFileSync(${JSON.stringify(protokoll)}, String(url) + '\\n')
  return new Response('{}', { status: 200 })
}
`,
    )
    const env: NodeJS.ProcessEnv = { ...process.env, AK_ROOT: tmp, YOUTUBE_API_KEY: 'probe' }
    delete env.GITHUB_ACTIONS
    if (actions !== undefined) env.GITHUB_ACTIONS = actions
    const tsx = pathToFileURL(join(wurzel, 'node_modules/tsx/dist/esm/index.mjs')).href
    const lader = fall.skript.endsWith('.ts') ? ['--import', tsx] : []
    const kind = spawn(process.execPath, [...lader, '--import', pathToFileURL(stub).href, join(wurzel, 'pipeline', fall.skript), ...(fall.args ?? []), ...extra], {
      cwd: tmp,
      env,
      windowsHide: true,
      timeout: 60_000,
    })
    let ausgabe = ''
    kind.stdout.on('data', (d) => (ausgabe += d))
    kind.stderr.on('data', (d) => (ausgabe += d))
    const status = await new Promise<number | null>((fertig) => kind.on('close', fertig))
    const abrufe = existsSync(protokoll) ? readFileSync(protokoll, 'utf8').split('\n').filter(Boolean).length : 0
    return { status, aus: ausgabe.slice(-600), abrufe }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const npmSkripte = (JSON.parse(readFileSync(join(wurzel, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts

/** Die Starts sind unabhängig (je eigene Kulisse): je Fall gleichzeitig, das hält den Lauf kurz. */
async function pruefeFall(fall: Fall): Promise<void> {
  const gesperrt = [['ohne alles', undefined], ['GITHUB_ACTIONS=false', 'false']] as const
  const [schalter, actions, ...zu] = await Promise.all([starte(fall, ['--abrufen']), starte(fall, [], 'true'), ...gesperrt.map(([, a]) => starte(fall, [], a))])
  zu.forEach((z, i) => {
    const wie = gesperrt[i]![0]
    pruefe(`${fall.skript} ${wie}: kein Abruf`, z.abrufe === 0, `${z.abrufe} Abrufe`)
    pruefe(`${fall.skript} ${wie}: Exit ungleich 0`, z.status !== 0 && z.status !== null, `Status ${z.status}`)
    pruefe(`${fall.skript} ${wie}: nennt den Aufruf`, z.aus.includes(`"${fall.aufruf}"`), z.aus)
  })
  pruefe(`${fall.skript} mit --abrufen: ruft ab`, schalter.abrufe > 0, schalter.aus)
  pruefe(`${fall.skript} in GitHub Actions: ruft ab`, actions.abrufe > 0, actions.aus)
  if (fall.npm) pruefe(`package.json ${fall.npm} setzt --abrufen`, new RegExp(`pipeline/${fall.skript.replace('.', '\\.')} --abrufen$`).test(npmSkripte[fall.npm] ?? ''), npmSkripte[fall.npm])
}

for (const fall of FAELLE) await pruefeFall(fall)
/* Bei der Disc-Übersicht ist auch --holen ein ausdrücklicher Schalter. */
const holen = await starte(FAELLE[4]!, ['--holen'])
pruefe('check-disc-uebersicht.ts mit --holen: ruft ab', holen.abrufe > 0, holen.aus)

if (fehler.length) {
  console.error(`FEHL check-abruf-sperre:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-abruf-sperre: ${pruefungen} Prüfungen ok.`)
