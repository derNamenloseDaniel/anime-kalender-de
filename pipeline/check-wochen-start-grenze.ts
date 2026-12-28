/**
 * **Die Startgröße hängt nie an der Datenmenge** (27.12.2026: eine volle Woche riss das Start-Budget, main und der Zug standen still). Gefahren wird der echte
 * Seitenbau (`uebersetzteKopie`), das echte Vorlade-Skript und das echte Budget (`tools/start-budget.mjs`) über einem Wegwerf-Bestand mit einer übervollen Woche:
 * (a) Die Startdatei bleibt unter ihrer Grenze, das Budget grün. (b) Start und Rest ergeben zusammen genau die Woche. (c) An jedem Wochentag steht heute darin.
 * Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-wochen-start-grenze.ts`.
 */
import { randomBytes } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { gzipSync } from 'node:zlib'
import type { WochenDatei } from '../shared/wochen-datei.ts'
import { entpackeKachel, packeKachel } from '../shared/wochen-packen.ts'
import { eigeneKennungen, uebersetzteKopie } from '../tools/vite-kennungen.ts'
import { vorladeSkript } from '../tools/vite-vorladen.ts'
import { TAGE, wochenKulisse } from './lib/wochen-kulisse.ts'

const { bewerte } = (await import('../tools/start-budget.mjs' as string)) as { bewerte: (dist: string) => { code: number; text: string } }

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const KB10 = 10 * 1024
const HIER = process.cwd()
const gzip = (text: string): number => gzipSync(text, { level: 9 }).length
/** Die Woche vom 27.12.2026 hatte 99 Termine und 13 bis 15 KB; diese hat doppelt so viele. */
const DOPPELT = wochenKulisse(24)

/** Baut die Seite am Tag `heute` nach: die Datendateien im Vorlade-Skript der Woche, ihr Inhalt und das Urteil des Budgets. */
function baue(woche: WochenDatei, heute: string) {
  const wurzel = mkdtempSync(join(tmpdir(), 'wochen-start-'))
  try {
    const quelle = join(wurzel, 'public', 'data')
    const dist = join(wurzel, 'dist')
    for (const d of [quelle, join(wurzel, 'data'), join(dist, 'data')]) mkdirSync(d, { recursive: true })
    writeFileSync(join(quelle, 'meta.json'), JSON.stringify({ generatedAt: `${heute}T09:00:00Z` }))
    writeFileSync(join(quelle, 'woche-kacheln.json'), JSON.stringify(packeKachel(woche)))
    writeFileSync(join(wurzel, 'data', 'kennungen.json'), JSON.stringify({ titel: woche.titles.map((t) => [t.id, t.id, 0]) }))
    const kopie = uebersetzteKopie(wurzel)
    const html = `<script type="module" src="/a.js"></script><link rel="stylesheet" href="/a.css">${vorladeSkript({ base: '/', kennungen: {}, ersatz: 'x', woche: { von: woche.von, bis: woche.bis } })}`
    const namen = (JSON.parse(/teil = (\[[^\]]*\])/.exec(html)![1]!) as string[]).map((n) => `${n}.json`)
    const lies = (name: string, ordner = kopie): string | undefined => {
      try {
        return readFileSync(join(ordner, name), 'utf8')
      } catch {
        return undefined
      }
    }
    writeFileSync(join(dist, 'index.html'), html)
    writeFileSync(join(dist, 'a.js'), randomBytes(174 * 1024)) // ein Bündel, so groß wie das heutige samt CSS und meta.json
    writeFileSync(join(dist, 'a.css'), '')
    /* Vite kopiert `public/`, danach schreibt der Seitenbau um (`closeBundle`). */
    cpSync(quelle, join(dist, 'data'), { recursive: true })
    process.chdir(wurzel)
    const liefereAus = eigeneKennungen(kopie).closeBundle as () => void
    liefereAus()
    const gleich = namen.every((n) => lies(n) !== undefined && lies(n) === lies(n, join(dist, 'data')))
    const start = lies(namen.find((n) => n !== 'meta.json')!)!
    return { start, rest: lies('woche-rest.json'), ganz: lies('woche-kacheln.json')!, gleich, budget: bewerte(dist) }
  } finally {
    process.chdir(HIER)
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const bauten = TAGE.map((tag) => ({ tag, ...baue(DOPPELT, tag) }))
pruefe('ausgeliefert werden die Dateien, an denen die Kennungen gerechnet sind', bauten.every((b) => b.gleich))
const auspacken = (text: string): WochenDatei => entpackeKachel(JSON.parse(text) as WochenDatei)

console.log(`\nWoche mit ${DOPPELT.events.length} Terminen, gepackt ${gzip(JSON.stringify(packeKachel(DOPPELT)))} Byte gzip`)
pruefe('die Kulisse sprengt eine Datei allein deutlich', gzip(JSON.stringify(packeKachel(DOPPELT))) > 2 * KB10)
pruefe('(a) die Startdatei bleibt an jedem Wochentag unter 10 KB', bauten.every((b) => gzip(b.start) <= KB10), bauten.map((b) => gzip(b.start)))
pruefe('(a) und das Budget ist grün', bauten.every((b) => b.budget.code === 0), bauten[0]!.budget.text.split('\n')[0])
{
  const { fuegeWoche } = await import('../shared/wochen-teil.ts').catch(() => ({ fuegeWoche: undefined }))
  const ganz = (b: (typeof bauten)[number]) => (fuegeWoche && b.rest ? fuegeWoche(auspacken(b.start), auspacken(b.rest) as never) : undefined)
  pruefe('(b) Start und Rest ergeben an jedem Wochentag genau die Woche: nichts fehlt, nichts doppelt, dieselbe Reihenfolge', bauten.every((b) => isDeepStrictEqual(ganz(b), auspacken(b.ganz))))
  const zahl = (text: string | undefined) => (text ? auspacken(text).events.length : 0)
  pruefe('(b) die Summe der Termine stimmt', bauten.every((b) => zahl(b.start) + zahl(b.rest) === DOPPELT.events.length), bauten.map((b) => [zahl(b.start), zahl(b.rest)]))
}
{
  const an = (termine: WochenDatei['events'], tag: string) => termine.filter((e) => e.date === tag).map((e) => e.id).join()
  pruefe('(c) an jedem Wochentag steht heute ganz in der Startdatei, die unter ihrer Grenze liegt', bauten.every((b) => gzip(b.start) <= KB10 && an(auspacken(b.start).events, b.tag) === an(DOPPELT.events, b.tag)))
}
{
  const leicht = wochenKulisse(2)
  const b = baue(leicht, TAGE[2])
  pruefe('eine leichte Woche bleibt eine Datei', b.rest === undefined && isDeepStrictEqual(auspacken(b.start), auspacken(b.ganz)), [gzip(b.start), b.rest?.length])
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) zur Startgröße verletzt.` : '\nStartgröße der Woche: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
