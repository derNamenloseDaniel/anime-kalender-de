/**
 * Deutsche Folgentitel aus der Wikipedia-Episodenliste (`bau/folgentitel-wikipedia.ts`; Anlass Pokémon Horizonte 158871: aniSearch
 * nennt ab Folge 90 nur japanische Titel und endet bei 122, die Liste führt die deutschen bis 140). Geprüft werden die Regel mit
 * ihren Grenzen, der echte Aufrufer `schreibeFolgenDateien` (Kulisse über `AK_ROOT`) und die Quellenzeile der echten Folgenliste.
 * Aufruf: npx tsx pipeline/check-folgentitel-wikipedia.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, type MiniKnoten } from '../tools/mini-dom.ts'
import { mitWikiTiteln } from './bau/folgentitel-wikipedia.ts'
ignoriereCss()
await import('../web/src/lib/i18n-spaet.ts')
const { FolgenBereich } = await import('../web/src/components/detail/folgen-bereich.tsx')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-25'
const T = ['Der Anhänger', 'Das Weiße Zygarde', 'Der Schatz nach dem Sturm', 'Wo das Abenteuer hinführt', 'Der Witzbold', 'Nidothing-Liebe', 'Training Royale', 'Geheimes Ditto', 'Der finale Kampf']
const wiki = (titel: (string | undefined)[], ead = '2026-01-01') => titel.map((dt, i) => ({ nr: i + 1, ...(dt ? { dt, ead } : {}) }))
const liste = (titel: (string | undefined)[]) => titel.map((de, i) => ({ nr: i + 1, ...(de ? { de } : {}) }))
const zeilen = (f: { nr: number; de?: string }[] | undefined) => (f ?? []).map((x) => `${x.nr}:${x.de ?? ''}`).join('|')

console.log('Regel')
const basis = mitWikiTiteln(liste([T[0], T[1], T[2], undefined, undefined]), wiki(T.slice(0, 8)), 8, HEUTE)
pruefe('füllt 4 und 5, hängt 6 bis 8 an', zeilen(basis.folgen) === `1:${T[0]}|2:${T[1]}|3:${T[2]}|4:${T[3]}|5:${T[4]}|6:${T[5]}|7:${T[6]}|8:${T[7]}` && basis.ergaenzt, basis)
pruefe('angehängte Folge trägt das Ausstrahlungsdatum', (basis.folgen?.[7] as { datum?: string })?.datum === '2026-01-01', basis.folgen?.[7])
const eigen = mitWikiTiteln(liste([T[0], T[1], T[2], T[3], T[4], 'Unser Titel', undefined]), wiki(T.slice(0, 7)), 7, HEUTE)
pruefe('vorhandener Titel bleibt (5 gleich, 1 abweichend)', eigen.folgen?.[5]?.de === 'Unser Titel' && eigen.folgen?.[6]?.de === T[6], eigen)
pruefe('4 gleich gegen 1 abweichend: nichts', !mitWikiTiteln(liste([T[0], T[1], T[2], T[3], 'x', undefined]), wiki(T.slice(0, 6)), 6, HEUTE).ergaenzt)
pruefe('nur 2 gleiche: nichts', !mitWikiTiteln(liste([T[0], T[1], undefined]), wiki(T.slice(0, 3)), 3, HEUTE).ergaenzt)
pruefe('genau 3 gleiche: füllt', mitWikiTiteln(liste([T[0], T[1], T[2], undefined]), wiki(T.slice(0, 4)), 4, HEUTE).ergaenzt)
const conan = [`${T[0]} (De Ep 1)`, `${T[1]} (De Ep 11-12)`, `${T[2]} (de ep 3) `]
pruefe('Zusatz „(De Ep n)“ zählt beim Vergleich nicht', mitWikiTiteln(liste([...conan, undefined]), wiki(T.slice(0, 4)), 4, HEUTE).ergaenzt)
pruefe('Zusatz mitten im Titel bleibt Teil des Titels', !mitWikiTiteln(liste([`(De Ep 1) ${T[0]}`, T[1], T[2], undefined]), wiki(T.slice(0, 4)), 4, HEUTE).ergaenzt)
pruefe('Titel mit Zusatz gilt als schon vorhanden', !mitWikiTiteln(liste([...conan]), wiki([...T.slice(0, 3), T[0]]), 4, HEUTE).ergaenzt)
pruefe('vorhandener Titel behält seinen Zusatz', mitWikiTiteln(liste([...conan, undefined]), wiki(T.slice(0, 4)), 4, HEUTE).folgen?.[0]?.de === conan[0])
pruefe('Schreibweise ohne Satzzeichen zählt als gleich', mitWikiTiteln(liste(['Der Anhänger!', T[1], T[2], undefined]), wiki(T.slice(0, 4)), 4, HEUTE).ergaenzt)
const drei = [T[0], T[1], T[2]]
const tag = (ead: string) => mitWikiTiteln(liste([...drei, undefined]), [...wiki(drei), { nr: 4, dt: T[3]!, ead }], 4, HEUTE)
pruefe('Ausstrahlung heute zählt', tag(HEUTE).ergaenzt)
pruefe('Ausstrahlung morgen zählt nicht', !tag('2026-12-26').ergaenzt)
pruefe('ohne Ausstrahlungsdatum zählt nicht', !mitWikiTiteln(liste([...drei, undefined]), [...wiki(drei), { nr: 4, dt: T[3]! }], 4, HEUTE).ergaenzt)
pruefe('„—" ist kein Titel', !mitWikiTiteln(liste([...drei, undefined]), wiki([...drei, '—']), 4, HEUTE).ergaenzt)
pruefe('„Folge 4" ist kein Titel', !mitWikiTiteln(liste([...drei, undefined]), wiki([...drei, 'Folge 4']), 4, HEUTE).ergaenzt)
pruefe('nur angehängt, nichts gefüllt: Merker gesetzt', mitWikiTiteln(liste(drei), wiki(T.slice(0, 4)), 4, HEUTE).ergaenzt)
pruefe('Anhängen endet an der Lücke', zeilen(mitWikiTiteln(liste(drei), wiki([...drei, T[3], undefined, T[5]]), 6, HEUTE).folgen).endsWith(`4:${T[3]}`))
pruefe('Anhängen endet bei der Folgenzahl', mitWikiTiteln(liste(drei), wiki(T.slice(0, 6)), 4, HEUTE).folgen?.length === 4)
pruefe('ohne Folgenzahl kein Anhängen', !mitWikiTiteln(liste(drei), wiki(T.slice(0, 6)), undefined, HEUTE).ergaenzt)
const doppelt = mitWikiTiteln(liste([...T.slice(0, 6), undefined]), wiki([...T.slice(0, 5), 'Eine harte Nuss', T[5]]), 7, HEUTE)
pruefe('Titel steht schon an anderer Nummer: Folge bleibt ohne Titel', doppelt.folgen?.[6]?.de === undefined && !doppelt.ergaenzt, doppelt)
pruefe('angehängt wird kein schon vorhandener Titel', !mitWikiTiteln(liste(drei), wiki([...drei, T[0]]), 4, HEUTE).ergaenzt)
pruefe('nichts zu ergänzen: kein Merker', !mitWikiTiteln(liste(drei), wiki(drei), 3, HEUTE).ergaenzt)
pruefe('ohne Liste / ohne Wikipedia: unverändert', mitWikiTiteln(undefined, wiki(drei), 3, HEUTE).folgen === undefined && mitWikiTiteln(liste(drei), undefined, 3, HEUTE).folgen?.length === 3)

console.log('Aufrufer: schreibeFolgenDateien')
const wurzelRepo = join(import.meta.dirname, '..')
const tsx = createRequire(join(wurzelRepo, 'package.json')).resolve('tsx/cli')
function bau(wikiTitel: string[]): { f: [number, string][]; wp?: [string, string] } | string {
  const wurzel = mkdtempSync(join(tmpdir(), 'folgentitel-wikipedia-'))
  try {
    for (const d of ['data', 'public/data']) mkdirSync(join(wurzel, d), { recursive: true })
    const schreibe = (pfad: string, inhalt: unknown) => writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
    schreibe('data/anisearch.json', { 900700: { anisearchId: 77 } })
    schreibe('data/anisearch-folgen.json', { 77: { folgen: [1, 2, 3, 4, 5].map((nr) => ({ nr, datum: '2025-01-01', ...(nr < 4 ? { de: T[nr - 1] } : { ja: 'ja' }) })) } })
    schreibe('data/wikipedia-folgen.json', { titel: { 900700: { seite: 'Probe (Anime)/Liste', folgen: wiki(wikiTitel) } } })
    for (const datei of ['folgen-hinweise', 'kino-ankuendigungen', 'ankuendigungen']) writeFileSync(join(wurzel, `data/${datei}.yaml`), '[]\n')
    const r = spawnSync(process.execPath, [tsx, join(wurzelRepo, 'pipeline/lib/kulisse-folgen-wikipedia.ts')], { cwd: wurzel, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
    return r.status === 0 ? JSON.parse(r.stdout.trim().split('\n').pop()!) : r.stderr.slice(-600)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}
const mit = bau(T.slice(0, 8))
pruefe('Bau: Titel 4 und 5 gefüllt, 6 bis 8 angehängt', typeof mit !== 'string' && mit.f.map(([nr, t]) => `${nr}:${t}`).join('|') === T.slice(0, 8).map((t, i) => `${i + 1}:${t}`).join('|'), mit)
pruefe('Bau: Seite und Adresse der Liste stehen in der Datei', typeof mit !== 'string' && JSON.stringify(mit.wp) === JSON.stringify(['Probe (Anime)/Liste', 'https://de.wikipedia.org/wiki/Probe_(Anime)%2FListe']), mit)
const fremd = bau(['a', 'b', 'c', 'd', 'e', 'f'])
pruefe('Kontrolle: Liste ohne Titelbeleg ändert nichts, keine Quellenangabe', typeof fremd !== 'string' && fremd.f.length === 5 && fremd.f[3]![1] === '' && !fremd.wp, fremd)

console.log('Quellenzeile im Panel')
const LISTEN: Record<string, unknown> = {
  900701: { f: [[1, 'Eins']], de: [], wp: ['Probe (Anime)/Liste', 'https://de.wikipedia.org/wiki/Probe'] },
  900702: { f: [[1, 'Eins']], de: [] },
}
globalThis.fetch = (async (adresse: unknown) => {
  const url = String(adresse)
  const treffer = /folgen\/(\d+)\.json/.exec(url)
  const daten = url.includes('folgen/index.json') ? Object.keys(LISTEN).map(Number) : treffer ? LISTEN[treffer[1]!] : undefined
  return { ok: Boolean(daten), status: daten ? 200 : 404, json: async () => daten }
}) as unknown as typeof fetch
async function bereich(id: number): Promise<{ text: string; adressen: string[] }> {
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({ src: '', srcset: '', sizes: '', decode: () => Promise.resolve() }))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(FolgenBereich, { titleId: id, wege: [], jetzt: new Date('2026-12-25T12:00:00+01:00') })))
  await act(async () => Promise.resolve())
  const knopf: MiniKnoten | undefined = dom.wurzel.finde((k) => k.tagName === 'BUTTON')[0]
  if (knopf) await act(async () => klicke(dom.wurzel, knopf))
  const text = (dom.wurzel.textContent ?? '').replace(/\s+/g, ' ')
  const adressen = dom.wurzel.finde((k) => k.tagName === 'A').map((a) => String((a as unknown as { getAttribute(n: string): string | null }).getAttribute('href')))
  await act(async () => wurzel.unmount())
  dom.entferne()
  return { text, adressen }
}
const zeile = await bereich(900701)
pruefe('Liste mit `wp`: Quelle mit Link', zeile.text.includes('Titel auch aus Wikipedia („Probe (Anime)/Liste“)') && zeile.adressen.join() === 'https://de.wikipedia.org/wiki/Probe', zeile)
const ohne = await bereich(900702)
pruefe('Kontrolle ohne `wp`: keine Quellenzeile', ohne.text.includes('Eins') && !ohne.text.includes('Wikipedia') && ohne.adressen.length === 0, ohne)

console.log(`check-folgentitel-wikipedia: ${verletzt ? `${verletzt} Fehler` : 'ok'}`)
process.exit(verletzt ? 1 : 0)
