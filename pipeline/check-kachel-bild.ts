/**
 * **Kachelbilder der Datenbank: kleiner und in der richtigen Reihenfolge** (N-632, 19.12.2026; Befund CI-Lighthouse 19.12.: Seite „Titel“ LCP 7474 ms, 1775 KB vor dem Kachelbild).
 *
 * Geprüft wird:
 * 1. `kachelCover` (web/src/lib/kachel-bild.ts): AniList `medium` statt `large`, TMDB höchstens `w342` statt `w500`, `sizes` unverändert, ohne Adresse leer.
 * 2. `kachelBildPlan`: nur die ersten `KACHEL_BILD_HOCH` Kacheln mit hohem Vorrang und sofort, bis `KACHEL_BILD_FRUEH` mit Quelle, dahinter erst nach der Freigabe; ohne Index das alte Verhalten.
 * 3. `bilderFreigeben`: erst wenn alle frühen Bilder fertig sind oder die Frist (3000 ms) um ist; ohne Bilder nur die Frist.
 * 4. `DbRaster` als Markup: der Plan kommt am `<img>` der Kachel an (hoher Vorrang genau bei den ersten zwei, späte ohne Quelle).
 * 5. `DbRaster` im Mini-DOM (Prüfer-Auflage 7364): Effekt und Ref laufen wirklich; Kachel 7 und folgende bekommen ihre Quelle erst, wenn die frühen Bilder fertig sind, und behalten sie bei neuer Liste.
 * Aufruf: `npx tsx pipeline/check-kachel-bild.ts`; Tor: `tools/check-logic-liste.txt`.
 */
import { act, createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, MiniKnoten } from '../tools/mini-dom.ts'

ignoriereCss()
const { beobachteFruehBilder, bilderFreigeben, fruehBilder, kachelBildPlan, kachelCover, KACHEL_BILD_FRIST_MS, KACHEL_BILD_PRUEFUNG_MS, KACHEL_BILD_WAHL, KACHEL_SIZES } = await import('../web/src/lib/kachel-bild.ts')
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
pruefe('ohne Index (andere Aufrufer): lazy, mit Quelle, kein Vorrang', JSON.stringify(kachelBildPlan(undefined, false)) === JSON.stringify({ loading: 'lazy', mitQuelle: true }))

console.log('\nbilderFreigeben: erst nach den ersten Bildern, spätestens nach der Frist:')
pruefe('Frist ist 3000 ms', KACHEL_BILD_FRIST_MS === 3000, KACHEL_BILD_FRIST_MS)
pruefe('alle früh fertig: frei', bilderFreigeben([{ complete: true }, { complete: true }], 100))
pruefe('eines noch offen, Frist nicht um: nicht frei', !bilderFreigeben([{ complete: true }, { complete: false }], 2999))
pruefe('eines noch offen, Frist genau um: frei', bilderFreigeben([{ complete: true }, { complete: false }], 3000))
pruefe('noch keine Bilder, Frist nicht um: nicht frei', !bilderFreigeben([], 2999))
pruefe('noch keine Bilder, Frist um: frei', bilderFreigeben([], 3000))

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
  /* Das Mini-DOM kennt kein querySelectorAll; die Attrappe sucht wie der Browser nach dem Merkmal der Kachel. */
  const proto = MiniKnoten.prototype as unknown as { querySelectorAll?: (wahl: string) => MiniKnoten[] }
  proto.querySelectorAll = function (this: MiniKnoten, wahl: string) {
    return this.finde((k) => `${k.localName}[data-kachel-bild]` === wahl && k.hasAttribute('data-kachel-bild'))
  }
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

console.log(`\n${gesamt - verletzt} von ${gesamt} Prüfungen bestanden`)
process.exit(verletzt === 0 ? 0 : 1)
