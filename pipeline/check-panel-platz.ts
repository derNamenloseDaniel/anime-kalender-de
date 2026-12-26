/**
 * Zusicherungen zum ruhigen Aufbau des Detail-Panels (25.12.2026, CLS bis 0,26 bei direkt geöffneten Titeln):
 * 1. Kopf: Kommt die Reihe erst nach dem Öffnen, behält der Kopf mindestens die Höhe seines ersten Zeichnens (`web/src/components/detail/kopf-platz.tsx`),
 *    ohne Textknoten; fehlt die Unterzeile und gehört der Titel sicher zu einer Reihe, ist ihre Zeile von Anfang an frei.
 * 2. Abschnitte: Handlung erscheint erst, wenn der Antwortkasten feststeht, Neuigkeiten und alles darunter erst, wenn auch Handlung und Meldungen da sind,
 *    spätestens nach 3 s (`web/src/components/detail/panel-ruhe.ts`). Gerendert wird das echte `DetailPanel`.
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-panel-platz.ts`.
 */
import { readFileSync } from 'node:fs'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { gruppeVon } from '../shared/synopsis-gruppe.ts'
import type { Title } from '../shared/types.ts'
import type { Ruhe } from '../web/src/components/detail/panel-ruhe.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Netz: Jede Datei wartet, bis der Test sie freigibt; ohne Eintrag kommt 404. */
const ID = 900103
/** Weitere Titel, jeder in einer anderen Gruppe von Handlungen und Disc-Ausgaben. */
const ZWEI = 900604
const DREI = 900605
const HANDLUNG = 'Ein Junge zieht aus, um der Beste zu werden.'
const INHALT: Record<string, unknown> = {
  synopses: { [ID]: { satz: HANDLUNG } },
  [`synopses/${gruppeVon(ZWEI)}.json`]: { [ZWEI]: { satz: HANDLUNG } },
  [`disc/${gruppeVon(ZWEI)}.json`]: {},
  [`synopses/${gruppeVon(DREI)}.json`]: { [DREI]: { satz: HANDLUNG } },
  'news.json': [ID, ZWEI].map((id) => ({ am: '2026-11-01', titelId: id, titel: 'Probe', slug: `probe-${id}`, meldungen: [{ art: 'neu', platform: 'netflix', anbieter: 'Netflix' }] })),
  'geschichte.json': {},
  'index.json': [],
  disc: {},
}
const tore = new Map<string, { offen: Promise<void>; auf: () => void }>()
function tor(name: string): { offen: Promise<void>; auf: () => void } {
  let t = tore.get(name)
  if (!t) {
    let auf = (): void => {}
    const offen = new Promise<void>((f) => (auf = f))
    tore.set(name, (t = { offen, auf }))
  }
  return t
}
const gefragt: string[] = []
/** Dateien, die gerade 404 liefern: Ein Fehlschlag wird nicht gemerkt, der nächste Titel fragt neu. */
const fehlt = new Set<string>(['geschichte.json'])
const netz = async (url: string) => {
  /* Genaue Dateien vor den Ordnern (`synopses`, `disc`). */
  const name = Object.keys(INHALT).sort((a, b) => b.length - a.length).find((k) => !fehlt.has(k) && String(url).includes(k.endsWith('.json') ? `/${k}` : `/${k}/`))
  gefragt.push(String(url).split('/data/')[1]?.split('?')[0] ?? url)
  if (!name) return { ok: false, status: 404, json: async () => ({}), text: async () => '' }
  await tor(name).offen
  return { ok: true, status: 200, json: async () => INHALT[name], text: async () => JSON.stringify(INHALT[name]) }
}

const speicher = new Map<string, string>()
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
Object.assign(globalThis, { IntersectionObserver: Beobachter, ResizeObserver: Beobachter, history: { replaceState() {}, pushState() {}, state: null }, location: ort, localStorage: lager, sessionStorage: lager })
Object.assign(globalThis, { fetch: netz, cancelAnimationFrame() {}, requestAnimationFrame: () => 0 })
ignoriereCss()
const { DetailPanel } = await import('../web/src/components/DetailPanel.tsx')
const { KopfText } = await import('../web/src/components/detail/kopf-text.tsx')
const { teilnameKommt } = await import('../web/src/components/detail/kopf-platz.tsx')
const { RUHE_FRIST_MS, ruheKlasse, usePanelRuhe, warteAufRuhe } = await import('../web/src/components/detail/panel-ruhe.ts')
const dom = installiereMiniDom(
  { ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: ort, scrollTo() {}, innerWidth: 400, getComputedStyle: () => ({}) } as never,
  () => ({}),
)
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], title: 'Start' })
Object.assign(Object.getPrototypeOf(dom.wurzel), { querySelector: () => null, closest: () => null })
const ruhig = () => act(async () => void (await new Promise((f) => setTimeout(f, 5))))

console.log('\nKopf: der Platz des ersten Zeichnens bleibt')
{
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const zeige = async (id: number, name: string, unter: string, kommt = false, fsk?: { text: string }) => {
    await act(async () => wurzel.render(h(KopfText, { title: { id, titleDe: name, titleRomaji: 'Umschrift' } as unknown as Title, name, unter, fsk, meta: '94 Min.', unterzeileKommt: kommt })))
    const platz = dom.wurzel.finde((k) => k.getAttribute('data-kopf-platz') !== null)[0]
    return { zeilen: platz?.childNodes.map((k) => (k as MiniKnoten).getAttribute('data-text')), platz, text: dom.wurzel.textContent }
  }
  const erst = await zeige(1, 'Probe: The Movie - Ein langer Name', '', false, { text: 'FSK 16' })
  pruefe('erstes Zeichnen: kein zweiter Satz Zeilen', erst.platz === undefined, erst.zeilen)
  const dann = await zeige(1, 'Probe', 'The Movie - Ein langer Name', false, { text: 'FSK 16' })
  pruefe('die Reihe kommt dazu: die Zeilen des ersten Zeichnens halten den Platz (Name, Unterzeile, Rest samt weiteren Titeln)', JSON.stringify(dann.zeilen) === '["Probe: The Movie - Ein langer Name","FSK 16","94 Min. · 1 weitere Schreibweisen"]', dann.zeilen)
  pruefe('der Platzhalter ist unsichtbar, stumm für Vorleser und liegt in derselben Rasterzelle', dann.platz?.getAttribute('aria-hidden') === 'true' && /(^| )invisible( |$)/.test(dann.platz?.getAttribute('class') ?? '') && (dann.platz?.getAttribute('class') ?? '').includes('col-start-1 row-start-1'), dann.platz?.getAttribute('class'))
  pruefe('er trägt keinen Textknoten: der Name steht nur einmal im Text', dann.platz?.textContent === '' && dann.text.split('Ein langer Name').length === 2, dann.text)
  const anderer = await zeige(2, 'Zweiter Titel', 'Staffel 2')
  pruefe('ein anderer Titel beginnt neu', anderer.platz === undefined, anderer.zeilen)
  const frei = await zeige(3, 'Dritter Titel', '', true)
  pruefe('sicher Teil einer Reihe, Unterzeile fehlt noch: ihre Zeile ist schon frei', frei.zeilen?.[1] === '\u00a0' && frei.zeilen.length === 3, frei.zeilen)
  const ohne = await zeige(4, 'Vierter Titel', '')
  pruefe('ein einzelner Titel ohne Unterzeile bekommt keine leere Zeile', ohne.platz === undefined, ohne.zeilen)
  await act(async () => wurzel.unmount())
  pruefe('die Unterzeile kommt nur bei einem Glied einer noch ungeladenen Reihe', teilnameKommt({ id: 2, franchiseId: 1 }, false) && !teilnameKommt({ id: 1, franchiseId: 1 }, false) && !teilnameKommt({ id: 1 }, false) && !teilnameKommt({ id: 2, franchiseId: 1 }, true))
}

console.log('\nStufen: der Reihe nach, höchstens drei Sekunden')
{
  const uhr = attrappeUhr()
  const [setT, clearT] = [globalThis.setTimeout, globalThis.clearTimeout]
  const kurz = () => new Promise<void>((f) => setImmediate(f))
  const lauf = async () => {
    const [disc, folgen, text, news] = ['a', 'b', 'c', 'd'].map(() => {
      let auf = (): void => {}
      let zu = (): void => {}
      const p = new Promise<void>((f, w) => ((auf = f), (zu = () => w(new Error('404')))))
      return { p, auf, zu }
    })
    const gemeldet: string[] = []
    Object.assign(globalThis, { setTimeout: uhr.setTimeout, clearTimeout: uhr.clearTimeout })
    const ende = warteAufRuhe({ kasten: () => [disc!.p, folgen!.p], darunter: () => [text!.p, news!.p] }, (r) => void gemeldet.push(r))
    Object.assign(globalThis, { setTimeout: setT, clearTimeout: clearT })
    return { disc: disc!, folgen: folgen!, text: text!, news: news!, gemeldet, ende }
  }
  pruefe('die Frist ist 3000 ms', RUHE_FRIST_MS === 3000)
  const l = await lauf()
  l.text.auf()
  l.news.auf()
  l.disc.auf()
  await kurz()
  pruefe('solange eine Datei des Kastens fehlt, erscheint nichts, auch wenn Handlung und Meldungen da sind', l.gemeldet.length === 0, l.gemeldet)
  l.folgen.zu()
  Object.assign(globalThis, { clearTimeout: uhr.clearTimeout })
  await kurz()
  Object.assign(globalThis, { clearTimeout: clearT })
  pruefe('ein gescheiterter Abruf zählt als fertig: erst der Kasten, dann alles, die Frist ist weg', l.gemeldet.join() === 'kasten,alles' && uhr.offen() === 0, [l.gemeldet, uhr.offen()])
  const teil = await lauf()
  teil.disc.auf()
  teil.folgen.auf()
  teil.text.auf()
  await kurz()
  pruefe('fehlen die Meldungen noch, steht nur die Handlung', teil.gemeldet.join() === 'kasten', teil.gemeldet)
  await uhr.schiebe(2999, async (f) => f())
  pruefe('nach 2999 ms noch nicht mehr', teil.gemeldet.join() === 'kasten', teil.gemeldet)
  await uhr.schiebe(1, async (f) => f())
  pruefe('nach 3000 ms stehen alle Abschnitte da', teil.gemeldet.join() === 'kasten,alles', teil.gemeldet)
  teil.news.auf()
  await kurz()
  pruefe('kommt die Datei danach, meldet sich nichts ein zweites Mal', teil.gemeldet.length === 2, teil.gemeldet)
  const zu = await lauf()
  Object.assign(globalThis, { clearTimeout: uhr.clearTimeout })
  zu.ende()
  Object.assign(globalThis, { clearTimeout: clearT })
  for (const p of [zu.disc, zu.folgen, zu.text, zu.news]) p.auf()
  await kurz()
  pruefe('Titel gewechselt oder Panel zu: keine Meldung mehr, keine Frist offen', zu.gemeldet.length === 0 && uhr.offen() === 0, [zu.gemeldet, uhr.offen()])
  pruefe('Hülle: ohne eigene Fläche, unsichtbar bis zu ihrer Stufe', ruheKlasse('offen', 'kasten') === 'invisible contents' && ruheKlasse('kasten', 'kasten') === 'contents' && ruheKlasse('kasten', 'alles') === 'invisible contents' && ruheKlasse('alles', 'kasten') === 'contents' && ruheKlasse('alles', 'alles') === 'contents')
}

console.log('\nEchtes Panel: jeder Abschnitt erscheint erst, wenn über ihm nichts mehr dazukommt')
{
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const probe = (id: number) => ({ id, slug: `probe-${id}`, format: 'TV', jpYear: 2020, titleDe: 'Probe Eins', genres: ['Action'], keywords: ['Schule'], franchiseId: id, streams: [], watchLinks: [{ kind: 'stream', name: 'X', url: 'https://example.invalid/' }] }) as unknown as Title
  const titel = [ID, ZWEI, DREI].map(probe)
  const data = { titles: titel, titleById: new Map(titel.map((x) => [x.id, x])), releases: [], releaseBySlug: new Map(), events: [], eventsByDate: new Map(), nurUntertitelByTitle: new Map(), releasesByTitle: new Map(), meta: {} }
  const oeffne = async (titleId: number) => {
    await act(async () => wurzel.render(h(DetailPanel as never, { data, titleId, favorites: new Set<number>(), hidden: new Set(), onToggleFavorite() {}, onToggleHidden() {}, onClose() {}, onFilterBy() {}, onOpenTitle() {} } as never)))
    await ruhig()
  }
  const oeffneTore = async (...namen: string[]) => {
    for (const n of namen) tor(n).auf()
    await ruhig()
  }
  /** Sichtbar heißt: der Text steht im Panel und keine Hülle darüber trägt `invisible`. */
  const zustand = (wort: string): string => {
    const treffer = dom.wurzel.finde((k) => k.textContent.includes(wort)).at(-1)
    if (!treffer) return 'fehlt'
    for (let k: MiniKnoten | null = treffer; k; k = k.parentNode as MiniKnoten | null) if (/(^| )invisible( |$)/.test(k.getAttribute?.('class') ?? '')) return 'unsichtbar'
    return 'sichtbar'
  }
  const bild = () => [zustand(HANDLUNG), zustand('Zum Werk'), zustand('Keywords')].join()
  await oeffne(ID)
  pruefe('ohne Dateien: die unteren Abschnitte liegen an ihrem Platz, aber unsichtbar', bild() === 'fehlt,unsichtbar,unsichtbar', bild())
  await oeffneTore('synopses', 'disc')
  pruefe('nur das Folgenverzeichnis fehlt noch: die Handlung ist da, aber unsichtbar', bild() === 'unsichtbar,unsichtbar,unsichtbar', bild())
  await oeffneTore('index.json')
  pruefe('Kasten steht, nur die Meldungen fehlen noch (die Geschichte gibt es nicht, 404): nur die Handlung', bild() === 'sichtbar,unsichtbar,unsichtbar' && zustand('Neuigkeiten') === 'fehlt', [bild(), zustand('Neuigkeiten')])
  await oeffneTore('news.json')
  pruefe('alles da: alle Abschnitte sichtbar', bild() === 'sichtbar,sichtbar,sichtbar' && zustand('Neuigkeiten') === 'sichtbar', [bild(), zustand('Neuigkeiten')])
  pruefe('kein zusätzlicher Abruf: jede Datei genau einmal, keine für Film und Titel ohne Weg', new Set(gefragt).size === gefragt.length && !gefragt.some((g) => /kino-zuletzt|ohne-weg/.test(g)), gefragt)

  fehlt.clear()
  await oeffne(ZWEI)
  await oeffneTore(`synopses/${gruppeVon(ZWEI)}.json`)
  pruefe('nächster Titel: nur seine Disc-Ausgaben (und die Geschichte) fehlen noch: die Handlung ist da, aber unsichtbar', bild() === 'unsichtbar,unsichtbar,unsichtbar', bild())
  await oeffneTore(`disc/${gruppeVon(ZWEI)}.json`)
  pruefe('nur die Geschichte fehlt noch: die Handlung steht, die Neuigkeiten sind da, aber unsichtbar', bild() === 'sichtbar,unsichtbar,unsichtbar' && zustand('Neuigkeiten') === 'unsichtbar', [bild(), zustand('Neuigkeiten')])
  await oeffneTore('geschichte.json')
  pruefe('mit der Geschichte stehen alle Abschnitte da', bild() === 'sichtbar,sichtbar,sichtbar' && zustand('Neuigkeiten') === 'sichtbar', [bild(), zustand('Neuigkeiten')])
  await oeffne(DREI)
  pruefe('dritter Titel: nur die Handlung fehlt noch, was darunter liegt, bleibt unsichtbar', bild() === 'fehlt,unsichtbar,unsichtbar', bild())
  await oeffneTore(`synopses/${gruppeVon(DREI)}.json`)
  pruefe('mit der Handlung stehen alle Abschnitte da', bild() === 'sichtbar,sichtbar,sichtbar', bild())
  /* Zwei Teile einer Reihe im Kalender, `franchises.json` ist noch nicht da (404): Der zweite hält die Zeile des Teilnamens frei, der erste nicht. */
  const platzZeilen = () => dom.wurzel.finde((k) => k.getAttribute('data-kopf-platz') !== null)[0]?.childNodes.map((k) => (k as MiniKnoten).getAttribute('data-text'))
  Object.assign(titel[2]!, { franchiseId: ID, format: 'MOVIE' })
  await oeffne(ZWEI)
  await oeffne(DREI)
  pruefe('echtes Panel: ein Glied ohne Unterzeile hält ihre Zeile frei, solange die Reihe fehlt', platzZeilen()?.[1] === '\u00a0', platzZeilen())
  await oeffne(ID)
  pruefe('echtes Panel: der erste Teil nicht', platzZeilen() === undefined, platzZeilen())
  /* Ein Titel, den der Kalender nicht kennt: Das Verzeichnis läuft schon neben `titles.json`, nicht erst danach (hier ist es längst gemerkt, darum am Quelltext). */
  pruefe('Titel außerhalb des Kalenders: das Folgenverzeichnis wird mit dem Bestand zusammen angefordert', /versucht\.current = titleId\n[^\n]*\n\s+void holeVerzeichnis\(\)\n\s+ladeTitelBestand\(data, titleId\)/.test(readFileSync(new URL('../web/src/components/detail/panel-laden.ts', import.meta.url), 'utf8')))
  await act(async () => wurzel.unmount())
}

console.log('\nNeustart im selben Titel: Gezeigtes bleibt stehen')
{
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const stufen: Ruhe[] = []
  const stufe = () => stufen.at(-1)
  const Probe = ({ title, kino }: { title: Title; kino: boolean }) => (stufen.push(usePanelRuhe(title, kino)), null)
  /* Zwei Titel in zwei Gruppen, deren Handlung nie ankommt: „alles“ gibt es nur über die Frist. */
  const [A, B] = [900706, 900810].map((id) => ({ id, streams: [], watchLinks: [{ kind: 'stream', name: 'X', url: 'https://example.invalid/' }] }) as unknown as Title)
  for (const t of [A!, B!]) INHALT[`synopses/${gruppeVon(t.id)}.json`] = {}
  const uhr = attrappeUhr()
  const setze = async (title: Title, kino: boolean): Promise<void> => {
    const [setT, clearT] = [globalThis.setTimeout, globalThis.clearTimeout]
    await act(async () => {
      Object.assign(globalThis, { setTimeout: uhr.setTimeout, clearTimeout: uhr.clearTimeout })
      wurzel.render(h(Probe, { title, kino }))
    })
    Object.assign(globalThis, { setTimeout: setT, clearTimeout: clearT })
    await ruhig()
  }
  const frist = async () => {
    await act(async () => void (await uhr.schiebe(RUHE_FRIST_MS, async (f) => f())))
  }
  await setze(A!, false)
  pruefe('Handlung hängt: nur der Kasten steht', stufe() === 'kasten', stufe())
  await frist()
  pruefe('nach der Frist steht alles', stufe() === 'alles', stufe())
  await setze(A!, true)
  pruefe('der Kasten fragt jetzt nach dem Kinostart: das Gezeigte verschwindet nicht', stufe() === 'alles', stufe())
  await setze({ ...A!, watchLinks: [] }, true)
  pruefe('der Titel verliert seinen Streaming-Weg (Grund wird nachgefragt): das Gezeigte verschwindet nicht', stufe() === 'alles', stufe())
  await setze(B!, false)
  pruefe('ein anderer Titel beginnt trotzdem neu und zeigt erst den Kasten', stufe() === 'kasten', stufe())
  await frist()
  pruefe('und nach seiner Frist alles', stufe() === 'alles', stufe())
  await act(async () => wurzel.unmount())
}

dom.entferne()
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\ncheck-panel-platz: alle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
