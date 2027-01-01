/**
 * **Kachelbilder der Datenbank: kleiner und in der richtigen Reihenfolge** (N-632, 19.12.2026; Befund CI-Lighthouse 19.12.: Seite „Titel“ LCP 7474 ms, 1775 KB vor dem Kachelbild).
 *
 * Geprüft wird:
 * 1. `kachelCover` (web/src/lib/kachel-bild.ts): AniList `medium` statt `large`, TMDB höchstens `w342` statt `w500`, `sizes` unverändert, ohne Adresse leer.
 * 2. `kachelBildPlan`: nur die ersten `KACHEL_BILD_HOCH` Kacheln mit hohem Vorrang und sofort, bis `KACHEL_BILD_FRUEH` mit Quelle, dahinter erst nach der Freigabe; ohne Index das alte Verhalten.
 * 3. `bilderFreigeben`: erst wenn alle frühen Bilder fertig sind oder die Frist (3000 ms) um ist; ohne Bilder nur die Frist.
 *    Aus der Kopfdatei (`fruehe`) sind die frühen nacheinander dran; wer wartet, gilt nicht als fertig (`bildFertig`).
 * 4. `DbRaster` als Markup: der Plan kommt am `<img>` der Kachel an (hoher Vorrang genau bei den ersten zwei, späte ohne Quelle).
 * 5. `DbRaster` im Mini-DOM (Prüfer-Auflage 7364): Effekt und Ref laufen wirklich; Kachel 7 und folgende bekommen ihre Quelle erst, wenn die frühen Bilder fertig sind, und behalten sie bei neuer Liste.
 * 6. `DbRaster` aus der Kopfdatei: erstes Cover, dann das zweite, dann der Rest; hängt das erste, laden nach der Frist alle.
 * Aufruf: `npx tsx pipeline/check-kachel-bild.ts`; Tor: `tools/check-logic-liste.txt`.
 */
import { act, createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, MiniKnoten } from '../tools/mini-dom.ts'

ignoriereCss()
const { beobachteFruehBilder, bilderFreigeben, fruehBilder, kachelBildPlan, kachelCover, KACHEL_BILD_FRIST_MS, KACHEL_BILD_PRUEFUNG_MS, KACHEL_BILD_WAHL, KACHEL_SIZES } = await import('../web/src/lib/kachel-bild.ts')
const { bildFertig, KACHEL_BILD_WARTET } = await import('../web/src/lib/bild-fertig.ts')
const { DbRaster } = await import('../web/src/components/db-bedienung.tsx')

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const anilist = (n: string) => `https://s4.anilist.co/file/anilistcdn/media/anime/cover/${n}/bx21-abc.png`
const tmdb = (w: string) => `https://image.tmdb.org/t/p/${w}/abc.jpg`

console.log('\nkachelCover: kleinste passende Fassung bis Dichte 1,5 (Kachel 262 px, also bis 393 Pixel):')
const a = kachelCover(anilist('large'))
pruefe('AniList large gespeichert: src ist medium', a.src === anilist('medium'), a)
pruefe('AniList: srcset nur small und medium, kein large', a.srcSet === `${anilist('small')} 100w, ${anilist('medium')} 230w`, a)
const t = kachelCover(tmdb('w500'))
pruefe('TMDB w500 gespeichert: src ist w342', t.src === tmdb('w342'), t)
pruefe('TMDB: srcset endet bei w342, kein w500', t.srcSet === `${tmdb('w92')} 92w, ${tmdb('w154')} 154w, ${tmdb('w185')} 185w, ${tmdb('w342')} 342w`, t)
pruefe('sizes ist die der Kachel', a.sizes === KACHEL_SIZES && t.sizes === KACHEL_SIZES && KACHEL_SIZES.endsWith('50vw'), [a.sizes, t.sizes])
pruefe('ältere AniList-Einträge mit nur medium: unverändert medium', kachelCover(anilist('medium')).src === anilist('medium'))
pruefe('ohne Adresse: leer', JSON.stringify(kachelCover(undefined)) === '{}')

console.log('\nkachelBildPlan: Vorrang nur für die ersten Kacheln, späte warten:')
const plaene = [0, 1, 2, 5, 6, 40].map((i) => kachelBildPlan(i, false))
pruefe('Kachel 0 und 1: hoher Vorrang, sofort, mit Quelle', [0, 1].every((i) => plaene[i]!.fetchPriority === 'high' && plaene[i]!.loading === 'eager' && plaene[i]!.mitQuelle), plaene.slice(0, 2))
pruefe('Kachel 2 und 5: kein hoher Vorrang, lazy, mit Quelle', [2, 3].every((i) => plaene[i]!.fetchPriority === undefined && plaene[i]!.loading === 'lazy' && plaene[i]!.mitQuelle), plaene.slice(2, 4))
pruefe('Kachel 6 und 40: ohne Quelle, solange nicht frei', !plaene[4]!.mitQuelle && !plaene[5]!.mitQuelle && plaene[4]!.fetchPriority === undefined, plaene.slice(4))
pruefe(
  'Kachel 6 und 40: mit Quelle, sobald frei (lazy, kein hoher Vorrang)',
  [6, 40].every((i) => {
    const p = kachelBildPlan(i, true)
    return p.mitQuelle && p.loading === 'lazy' && p.fetchPriority === undefined
  }),
)
pruefe('genau zwei Kacheln mit hohem Vorrang unter 50', Array.from({ length: 50 }, (_, i) => kachelBildPlan(i, true)).filter((p) => p.fetchPriority === 'high').length === 2)
pruefe('ohne Index (andere Aufrufer): lazy, mit Quelle, kein Vorrang', JSON.stringify(kachelBildPlan(undefined, false)) === JSON.stringify({ loading: 'lazy', mitQuelle: true, wartet: false }))
{
  const quellen = (fruehe: number, frei = false) => [0, 1, 2, 5, 6].map((i) => { const p = kachelBildPlan(i, frei, fruehe); return p.wartet ? 'wartet' : p.mitQuelle ? 'lädt' : 'später' }).join()
  pruefe('aus der Kopfdatei: erst das erste, dann zwei, dann alle frühen', [quellen(1), quellen(2), quellen(6)].join(' | ') === 'lädt,wartet,wartet,wartet,später | lädt,lädt,wartet,wartet,später | lädt,lädt,lädt,lädt,später', [quellen(1), quellen(2), quellen(6)])
  pruefe('nach der Freigabe wartet keins mehr', quellen(1, true) === 'lädt,lädt,lädt,lädt,lädt', quellen(1, true))
  pruefe('der Vorrang der zweiten Kachel bleibt', kachelBildPlan(1, false, 1).fetchPriority === 'high' && kachelBildPlan(1, false, 1).loading === 'eager' && kachelBildPlan(2, false, 1).fetchPriority === undefined)
}

console.log('\nbilderFreigeben: erst nach den ersten Bildern, spätestens nach der Frist:')
pruefe('Frist ist 3000 ms', KACHEL_BILD_FRIST_MS === 3000, KACHEL_BILD_FRIST_MS)
pruefe('alle früh fertig: frei', bilderFreigeben([{ complete: true }, { complete: true }], 100))
pruefe('eines noch offen, Frist nicht um: nicht frei', !bilderFreigeben([{ complete: true }, { complete: false }], 2999))
pruefe('eines noch offen, Frist genau um: frei', bilderFreigeben([{ complete: true }, { complete: false }], 3000))
pruefe('noch keine Bilder, Frist nicht um: nicht frei', !bilderFreigeben([], 2999))
pruefe('noch keine Bilder, Frist um: frei', bilderFreigeben([], 3000))
{
  /* Der Browser meldet ein `<img>` ohne Quelle als `complete`. */
  const bild = (complete: boolean, kachelBild: string) => ({ complete, dataset: { kachelBild } })
  pruefe('fertig ist geladen und nicht wartend', bildFertig(bild(true, '')) && bildFertig({ complete: true }) && !bildFertig(bild(true, KACHEL_BILD_WARTET)) && !bildFertig(bild(false, '')))
  pruefe('ein wartendes Cover hält die späten auf', !bilderFreigeben([bild(true, ''), bild(true, KACHEL_BILD_WARTET)], 100) && bilderFreigeben([bild(true, ''), bild(true, '')], 100))
}

console.log('\nfruehBilder: die ersten sechs Cover im Raster, gefunden über das Merkmal der Kachel:')
{
  const gefragt: string[] = []
  const bilderImRaster = Array.from({ length: 9 }, (_, i) => ({ complete: false, nr: i }))
  const fruehe = fruehBilder({ querySelectorAll: (wahl) => (gefragt.push(wahl), bilderImRaster) })
  pruefe('die ersten sechs, in Reihenfolge', fruehe.length === 6 && fruehe.every((b, i) => (b as unknown as { nr: number }).nr === i), fruehe)
  pruefe('gesucht wird das Merkmal, das die Kachel setzt', gefragt.join() === KACHEL_BILD_WAHL && KACHEL_BILD_WAHL === 'img[data-kachel-bild]', gefragt)
  pruefe('ohne Raster: keine', fruehBilder(null).length === 0)
  pruefe('weniger als sechs Bilder: alle', fruehBilder({ querySelectorAll: () => bilderImRaster.slice(0, 3) }).length === 3)
}

console.log('\nMini-DOM: das Raster wird mit der echten Wahl gefunden (`tools/mini-dom.ts`):')
{
  const knoten = (name: string, merkmal?: string) => {
    const k = new MiniKnoten(1, name, null)
    if (merkmal) k.setAttribute(merkmal, '')
    return k
  }
  const raster = knoten('div')
  const zeile = raster.appendChild(knoten('div', 'data-kachel-bild'))
  raster.appendChild(knoten('img'))
  const tief = zeile.appendChild(knoten('img', 'data-kachel-bild'))
  const flach = raster.appendChild(knoten('img', 'data-kachel-bild'))
  raster.appendChild(knoten('img', 'data-anderes'))
  const gefunden = fruehBilder(raster) as unknown[]
  pruefe('nur Bilder mit dem Merkmal, auch verschachtelte, in Dokumentreihenfolge', gefunden.length === 2 && gefunden[0] === tief && gefunden[1] === flach, gefunden.length)
  let meldung = ''
  try {
    raster.querySelectorAll('img')
  } catch (e) {
    meldung = (e as Error).message
  }
  pruefe('eine Wahl, die das Mini-DOM nicht kann, wirft', meldung === 'Mini-DOM: Wahl nicht unterstützt: img', meldung)
}

console.log('\nbeobachteFruehBilder: prüft im Takt, ruft einmal `frei`, räumt auf:')
{
  let jetzt = 1000
  let takt: (() => void) | undefined
  const gestellt: number[] = []
  const gestoppt: unknown[] = []
  const uhr = {
    setInterval: (f: () => void, ms: number) => ((takt = f), gestellt.push(ms), 'T1'),
    clearInterval: (h: unknown) => void gestoppt.push(h),
    jetzt: () => jetzt,
  }
  const bilder = [{ complete: false }, { complete: false }]
  let frei = 0
  const ab = beobachteFruehBilder(() => ({ querySelectorAll: () => bilder }), () => void frei++, uhr)
  pruefe('Takt 200 ms', gestellt.join() === '200' && KACHEL_BILD_PRUEFUNG_MS === 200, gestellt)
  jetzt += 200
  takt?.()
  pruefe('Bilder noch offen, Frist nicht um: nichts', frei === 0 && gestoppt.length === 0, [frei, gestoppt])
  bilder[0]!.complete = true
  takt?.()
  pruefe('nur ein Bild fertig: nichts', frei === 0)
  bilder[1]!.complete = true
  takt?.()
  pruefe('alle fertig: `frei` einmal, Zeitgeber angehalten', frei === 1 && gestoppt.join() === 'T1', [frei, gestoppt])
  ab()
  pruefe('Aufräumen hält den Zeitgeber an', gestoppt.length === 2)
  /* Frist: Bilder bleiben offen, nach 3000 ms seit dem Start kommt `frei`. */
  frei = 0
  gestoppt.length = 0
  jetzt = 5000
  bilder.forEach((b) => (b.complete = false))
  beobachteFruehBilder(() => null, () => void frei++, uhr)
  jetzt += 2999
  takt?.()
  pruefe('ohne Raster, 2999 ms: noch nicht', frei === 0)
  jetzt += 1
  takt?.()
  pruefe('ohne Raster, 3000 ms: frei durch die Frist', frei === 1 && gestoppt.length === 1, [frei, gestoppt])
  /* `gezeichnet`: fertig geladen ist noch nicht zu sehen; frei erst eine Prüfung später. */
  frei = 0
  gestoppt.length = 0
  beobachteFruehBilder(() => ({ querySelectorAll: () => bilder }), () => void frei++, uhr, true)
  takt?.()
  takt?.()
  pruefe('gezeichnet: solange Bilder offen sind, zählt keine Prüfung', frei === 0 && gestoppt.length === 0)
  bilder.forEach((b) => (b.complete = true))
  takt?.()
  pruefe('gezeichnet: fertig geladen reicht noch nicht', frei === 0 && gestoppt.length === 0, [frei, gestoppt])
  takt?.()
  pruefe('gezeichnet: bei der nächsten Prüfung frei, Zeitgeber angehalten', frei === 1 && gestoppt.join() === 'T1', [frei, gestoppt])
}

console.log('\nDbRaster: der Plan kommt am <img> der Kachel an:')
const titel = (id: number) => ({ id, titleDe: `Titel ${id}`, format: 'TV', streams: [], coverImage: `https://image.tmdb.org/t/p/w500/c${id}.jpg` }) as unknown as Title
const liste = Array.from({ length: 8 }, (_, i) => ({ main: titel(100 + i), members: [titel(100 + i)] }))
const rest = {
  data: { releasesByTitle: new Map<number, Release[]>() } as never,
  today: '2026-12-19',
  grouped: false,
  favorites: new Set<number>(),
  hidden: new Set<number>(),
  onToggleFavorite() {},
  onToggleHidden() {},
  onOpenTitle() {},
  share: () => Promise.resolve(),
  copiedSlug: undefined,
}
const bilder = renderToStaticMarkup(h(DbRaster, { liste, zahlen: {}, ...rest })).match(/<img [^>]*data-kachel-bild[^>]*>/g) ?? []
const hoch = (b: string) => /fetchpriority="high"/i.test(b)
pruefe('acht Kacheln, acht Cover-Bilder', bilder.length === 8, bilder.length)
pruefe('hoher Vorrang und sofort: genau die ersten zwei', bilder.map(hoch).join() === 'true,true,false,false,false,false,false,false' && bilder.slice(0, 2).every((b) => !b.includes('loading="lazy"')), bilder.map(hoch))
pruefe('Kachel 2 bis 5: lazy, mit kleiner Quelle (w342)', bilder.slice(2, 6).every((b) => b.includes('loading="lazy"') && b.includes('/w342/')), bilder.slice(2, 6))
pruefe('Kachel 6 und 7: noch keine Quelle (warten auf die ersten Bilder)', bilder.slice(6).every((b) => !/ src=| srcSet=| srcset=/.test(b)), bilder.slice(6))

console.log('\nDbRaster im Mini-DOM: Freigabe erreicht die späten Kacheln (Effekt, Ref, setFrei):')
{
  const uhr = attrappeUhr()
  const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  /* Takt des Beobachters: `setInterval` des Laufs wird festgehalten und von Hand ausgelöst (es zählt nur `complete`, nicht die Zeit). */
  const g = globalThis as { setInterval: unknown; clearInterval: unknown }
  const echt = { setInterval: g.setInterval, clearInterval: g.clearInterval }
  const takte = new Map<number, () => void>()
  let nr = 0
  g.setInterval = (f: () => void) => (takte.set(++nr, f), nr)
  g.clearInterval = (n: number) => void takte.delete(n)
  const { createRoot } = await import('react-dom/client')
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const zeige = (n: number) => act(async () => wurzel.render(h(DbRaster, { liste: [...liste, { main: titel(200), members: [titel(200)] }].slice(0, n), zahlen: {}, ...rest })))
  const tick = () => act(async () => takte.forEach((f) => f()))
  const coverKnoten = () => (dom.wurzel as unknown as MiniKnoten).finde((k) => k.localName === 'img' && k.hasAttribute('data-kachel-bild'))
  const quellen = () => coverKnoten().map((k) => k.hasAttribute('src'))
  try {
    await zeige(8)
    pruefe('Mini-DOM: acht Cover, die ersten sechs mit Quelle, Kachel 7 und 8 ohne', quellen().join() === 'true,true,true,true,true,true,false,false', quellen())
    pruefe('Beobachter läuft (ein Takt gestellt)', takte.size === 1, takte.size)
    await tick()
    pruefe('Bilder noch nicht fertig: Kachel 7 und 8 bleiben ohne Quelle', quellen().slice(6).join() === 'false,false' && takte.size === 1, quellen())
    coverKnoten().slice(0, 6).forEach((k) => Object.assign(k, { complete: true }))
    await tick()
    pruefe('frühe Bilder fertig: Kachel 7 und 8 haben nach dem Takt eine Quelle', quellen().join() === 'true,true,true,true,true,true,true,true', quellen())
    pruefe('nach der Freigabe läuft kein Takt mehr', takte.size === 0, takte.size)
    await zeige(9)
    pruefe('neue Liste (mehr Titel): Kachel 9 hat sofort eine Quelle (frei bleibt)', quellen().length === 9 && quellen().every(Boolean) && takte.size === 0, quellen())
    await act(async () => wurzel.unmount())
    /* Neuer Aufstieg der Seite: `frei` startet wieder mit false, und Verlassen vor der Freigabe hält den Takt an. */
    const wurzel2 = createRoot(dom.wurzel as unknown as Element)
    await act(async () => wurzel2.render(h(DbRaster, { liste, zahlen: {}, ...rest })))
    pruefe('zweiter Aufbau: Takt gestellt, Quelle wieder nur für die ersten sechs', takte.size === 1 && quellen().filter(Boolean).length === 6, [takte.size, quellen()])
    await act(async () => wurzel2.unmount())
    pruefe('Verlassen der Seite hält den Takt an', takte.size === 0, takte.size)
  } finally {
    Object.assign(g, echt)
    dom.entferne()
  }
}

console.log('\nDbRaster aus der Kopfdatei: ein Cover nach dem anderen')
{
  const proto = MiniKnoten.prototype
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  const g = globalThis as unknown as Record<string, unknown>
  const echt = Object.fromEntries(['setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame'].map((n) => [n, g[n]]))
  let takt: (() => void) | undefined
  let zeichnungen: (() => void)[] = []
  Object.assign(g, { setInterval: (f: () => void) => ((takt = f), 1), clearInterval: () => (takt = undefined), requestAnimationFrame: (f: () => void) => zeichnungen.push(f), cancelAnimationFrame() {} })
  const { createRoot } = await import('react-dom/client')
  const cover = () => (dom.wurzel as unknown as MiniKnoten).finde((k) => k.localName === 'img' && k.hasAttribute('data-kachel-bild'))
  const stand = () => cover().map((k) => (k.hasAttribute('src') ? 'x' : k.getAttribute('data-kachel-bild') === KACHEL_BILD_WARTET ? 'w' : '-')).join('')
  /* `complete` wie im Browser: ohne Quelle wahr, mit Quelle erst nach dem Laden. */
  const geladen = new Set<MiniKnoten>()
  Object.defineProperty(proto, 'complete', { configurable: true, get(this: MiniKnoten) { return !this.hasAttribute('src') || geladen.has(this) } })
  Object.defineProperty(proto, 'dataset', { configurable: true, get(this: MiniKnoten) { return { kachelBild: this.getAttribute('data-kachel-bild') ?? undefined } } })
  /* Nur die Hörer mit `once`: Die übrigen gehören React. */
  const hoerer = new Map<MiniKnoten, [art: string, f: () => void][]>()
  const lade = async (i: number, art = 'load') => { const k = cover()[i]!; geladen.add(k); await act(async () => { for (const [a, f] of hoerer.get(k) ?? []) if (a === art) f() }) }
  const binde = MiniKnoten.prototype.addEventListener
  MiniKnoten.prototype.addEventListener = function (this: MiniKnoten, art: string, f: (e: unknown) => void, o?: boolean | { capture?: boolean; once?: boolean }) {
    if (typeof o === 'object' && o.once) hoerer.set(this, [...(hoerer.get(this) ?? []), [art, () => f(undefined)]])
    else binde.call(this, art, f, o)
  }
  const zeichne = () => act(async () => { for (let i = 0; i < 2; i++) { const jetzt = zeichnungen; zeichnungen = []; for (const f of jetzt) f() } })
  const raster = (mehr: object) => h(DbRaster, { liste, zahlen: {}, ...rest, ausKopf: true, ...mehr })
  const baue = async (mehr: object = {}) => { const w = createRoot(dom.wurzel as unknown as Element); await act(async () => w.render(raster(mehr))); return w }
  try {
    const w = await baue()
    pruefe('zuerst lädt nur das erste, die nächsten fünf warten', stand() === 'xwwwww--', stand())
    await act(async () => takt?.())
    pruefe('… und die Prüfung hält sie nicht für fertig', stand() === 'xwwwww--', stand())
    await zeichne()
    pruefe('… solange es lädt, auch nach weiteren Bildern des Browsers', stand() === 'xwwwww--', stand())
    await lade(0)
    pruefe('geladen ist noch nicht zu sehen', stand() === 'xwwwww--', stand())
    await zeichne()
    pruefe('ist das erste zu sehen, lädt das zweite', stand() === 'xxwwww--', stand())
    await zeichne()
    pruefe('… und die übrigen warten auf dessen Bild', stand() === 'xxwwww--', stand())
    await lade(1, 'error')
    await zeichne()
    pruefe('danach die übrigen frühen, auch wenn das zweite scheitert', stand() === 'xxxxxx--', stand())
    for (const i of [2, 3, 4, 5]) geladen.add(cover()[i]!)
    await act(async () => takt?.())
    pruefe('sind alle da, laden die späten', stand() === 'xxxxxxxx', stand())
    await act(async () => w.unmount())
    const v = await baue()
    await act(async () => v.render(raster({ ausKopf: false })))
    pruefe('steht die ganze Liste, warten die frühen nicht mehr aufeinander', stand() === 'xxxxxx--', stand())
    await act(async () => v.unmount())
    festeUhr('2026-12-28T12:00:00.000Z')
    const u = await baue()
    festeUhr('2026-12-28T12:00:02.999Z')
    await act(async () => takt?.())
    pruefe('hängt das erste Cover, warten die übrigen bis zur Frist', stand() === 'xwwwww--', stand())
    festeUhr('2026-12-28T12:00:03.000Z')
    await act(async () => takt?.())
    pruefe('… danach laden alle', stand() === 'xxxxxxxx', stand())
    await act(async () => u.unmount())
  } finally {
    Object.assign(g, echt)
    dom.entferne()
  }
}

console.log(`\n${gesamt - verletzt} von ${gesamt} Prüfungen bestanden`)
process.exit(verletzt === 0 ? 0 : 1)
