/**
 * Zusicherung am gebauten Bestand (23.12.2026, Steins;Gate und Record of Lodoss War): Kein Titel hängt bei Crunchyroll an der Serie eines anderen.
 *
 * 1. Keine gesuchte Kennung (`data/crunchyroll-de-kennungen.json`) führt zu einer Serie mit dem Namen eines anderen Titels.
 * 2. Kein Crunchyroll-Weg mit Deutsch steht an einer Folge eines anderen Titels oder an einer Serie, deren deutsche Blöcke alle anderen gehören
 *    (Handbelege ausgenommen: Sie gehen vor).
 *
 * Die Regel selbst prüft `check-cr-fremde-serie.ts` in check:logic. Aufruf: npm run check:bestand-liste
 */
import { resolve } from 'node:path'
import type { Title } from '../shared/types.ts'
import { blockJeFolge, fremdeFolge, fremderTitel, namensverzeichnis, nurFremdeBloecke } from './lib/cr-fremde-serie.ts'
import type { CrDubData } from './lib/crunchyroll-dub.ts'
import { melde } from './lib/quarantaene.ts'
import { readJson, ROOT } from './lib/util.ts'

const lies = <T>(datei: string, leer: T): T => readJson<T>(resolve(ROOT, datei), leer)
const roh = lies<Title[] | { titles: Title[] }>('public/data/titles.json', [])
const titel = Array.isArray(roh) ? roh : roh.titles
const ohneSynchro = lies<Title[]>('public/data/ohne-synchro.json', [])
const serien = lies<CrDubData>('data/crunchyroll-dub.json', { scrapedAt: '', serien: [] }).serien
const gesucht = lies<{ kennungen?: Record<string, { crTitel?: string; unserTitel?: string; url?: string }> }>('data/crunchyroll-de-kennungen.json', {}).kennungen ?? {}

const funde: { id: number; text: string; weg?: boolean }[] = []
const jeId = new Map([...ohneSynchro, ...titel].map((t) => [t.id, t]))
const alleNamen = namensverzeichnis(jeId.values())
for (const [id, e] of Object.entries(gesucht)) {
  const adressteil = (e.url ?? '').split(/[?#]/)[0]!.split('/').filter(Boolean).at(-1) ?? ''
  const fremd = fremderTitel(e.crTitel, { ...(jeId.get(Number(id)) ?? { titleDe: e.unserTitel }), id: Number(id), synonyme: [adressteil] }, alleNamen)
  if (fremd) funde.push({ id: Number(id), text: `gesuchte Kennung „${e.crTitel}“ gehört Titel ${fremd.id}` })
}

const namen = namensverzeichnis(titel)
const block = blockJeFolge(serien)
const jeAdresse = new Map(serien.map((s) => [s.url, s]))
let wege = 0
for (const t of titel) {
  for (const s of t.streams ?? []) {
    if (s.platform !== 'crunchyroll' || s.dub !== true || s.dubBeleg?.startsWith('hand@')) continue
    wege++
    const fremd = fremdeFolge(s.url, t, block, namen)
    if (fremd) funde.push({ id: t.id, text: `${s.url} öffnet eine Folge von Titel ${fremd.id}`, weg: true })
    else if (nurFremdeBloecke(jeAdresse.get(s.url)?.staffeln, t, namen)) funde.push({ id: t.id, text: `${s.url} führt nur deutsche Blöcke anderer Titel`, weg: true })
  }
}

if (!titel.length || !wege || !Object.keys(gesucht).length) {
  console.error('✖ Bestand leer: keine Titel, keine deutschen Crunchyroll-Wege oder keine gesuchten Kennungen gelesen')
  process.exit(1)
}
for (const f of funde) {
  console.error(`    ${f.id} ${jeId.get(f.id)?.titleDe ?? ''}: ${f.text}`)
  /* Eine falsche gesuchte Kennung steht in der Datei, nicht am Titel: Ihn zurückzustellen hülfe nicht. */
  if (f.weg) melde(f.id, 'cr-fremde-serie', 'Crunchyroll-Weg an der Serie eines anderen Titels')
}
console.log(funde.length ? `✖ ${funde.length} Crunchyroll-Zuordnungen gehören einem anderen Titel` : `✓ ${wege} deutsche Crunchyroll-Wege und ${Object.keys(gesucht).length} gesuchte Kennungen: keine gehört einem anderen Titel.`)
console.log(`VERSTÖSSE: ${funde.length}`)
process.exit(funde.length ? 1 : 0)
