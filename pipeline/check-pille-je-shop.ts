/**
 * Zusicherung (23.12.2026, zu PR 7812): **Bezugswege** tragen ihren Anbieter an die Pille. Je Bereich steht eine Pille pro Anbieter, und jede Adresse
 * bleibt erreichbar. Gemeldet: „Aura“ (zweimal „freenet meinVOD“), „Der Junge und das Biest“ („Prime Video“ neben „Amazon Prime“, dahinter nur
 * der erste von zwei Kanälen verlinkt). Feste Zeit, keine Uhr, eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { StreamLink, Title, WatchLink } from '../shared/types.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { zeilenGruppen } from '../web/src/components/detail/legende-zeilen.ts'
import { AbBlase, KopfSagtOffen, Pille } from '../web/src/components/detail/pille.tsx'
import { anbieterDesShops } from '../web/src/components/detail/pille-name.ts'
import { AlsOption } from '../web/src/components/detail/sammel-pille.tsx'
import { gruppeVon } from '../web/src/components/detail/stream-pillen.ts'
import { sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { translate } from '../web/src/lib/i18n.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const DEUTSCH = [{ from: 1, to: 1, dub: true }]
const weg = (name: string, url: string, zugang: 'abo' | 'kauf', rest: Partial<WatchLink> = {}): WatchLink =>
  ({ name, url, zugang, kind: 'stream', dubRanges: DEUTSCH, ...rest }) as WatchLink
const film = (streams: StreamLink[], watchLinks: WatchLink[]): Title =>
  ({ id: 900001, titleRomaji: 'Probe', format: 'MOVIE', episodes: 1, streams, watchLinks }) as unknown as Title
const stream = (platform: string, url: string, rest: Partial<StreamLink> = {}): StreamLink =>
  ({ platform, url, dub: true, zugang: 'abo', ...rest }) as StreamLink

/** Der Kasten wie im Panel: Wege sortiert und nach Sichtbarkeit gefiltert, Stream-Zeilen, Bereiche. */
function kasten(title: Title, kopfOffen = false): string {
  const sortiert = sichtbareWege(sortiereNachZugang({ title }), title, [])
  const pillen = streamZeilen({
    sortiertNachZugang: sortiert,
    title,
    t: translate,
    today: '2026-12-23',
    folgenAngabeFuer: () => '',
    dubZeilen: () => [],
    streamReleases: [],
    releases: [],
    tvVorbei: [],
  } as unknown as Parameters<typeof streamZeilen>[0])
  const gruppen = new Map(zeilenGruppen(sortiert, title, []))
  const raster = createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: (p: unknown) => gruppeVon(gruppen, p as never), T: translate } as never)
  return renderToStaticMarkup(createElement(KopfSagtOffen.Provider, { value: kopfOffen }, raster))
}

interface Angabe {
  kopf: string
  optionen: { text: string; href?: string }[]
  hrefs: string[]
}

const sichtbar = (h: string): string => h.replace(/<span[^>]*sr-only[^>]*>.*?<\/span>/gs, '').replace(/^[^<>]*>/, '').replace(/<[^<>]+>/g, ' ').replace(/<[^>]*$/, '').replace(/\s+/g, ' ').trim()
const hrefsVon = (h: string): string[] => [...h.matchAll(/<a href="([^"]*)"/g)].map((m) => m[1]!)

/** Je Bereich die Angaben (eine Rasterzelle je Anbieter) mit ihren Optionen; den Bereich nennt sein Reiter. */
function bereiche(html: string): Record<string, Angabe[]> {
  const namen = Object.fromEntries((['abo', 'kauf', 'offen'] as const).map((g) => [translate(`bereich.${g}`), g]))
  return Object.fromEntries(
    html.split('rounded-br-lg rounded-tl-lg').slice(1).map((teil) => [
      namen[sichtbar(teil.slice(teil.indexOf('</svg>') + 5, teil.indexOf('</span>', teil.indexOf('</svg>'))))] ?? 'sonst',
      teil.split('style="z-index:').slice(1).map((zelle) => {
        const [kopf, ...optionen] = zelle.split('data-option')
        return { kopf: sichtbar(kopf!), hrefs: hrefsVon(zelle), optionen: optionen.map((o) => ({ text: sichtbar(o), href: hrefsVon(o)[0] })) }
      }),
    ]),
  )
}

const amazon = (gti: string): string => `https://watch.amazon.de/detail?gti=${gti}`
const koepfe = (a: Angabe[] | undefined): string[] => (a ?? []).map((x) => x.kopf)

/* „Aura“: zwei freenet-Shops auf verschiedenen Hosts, dazu andere Händler. */
const aura = bereiche(kasten(film([], [
  weg('Rakuten TV', 'https://rakuten.tv/movies/probe', 'kauf'),
  weg('freenet meinVOD', 'https://freenet-video.meinvod.de/probe', 'kauf'),
  weg('freenet meinVOD', 'https://shop.freenet-video.de/probe', 'kauf'),
  weg('maxdome', 'https://store.maxdome.de/probe', 'kauf'),
])))
const freenet = aura.kauf?.filter((a) => a.kopf.startsWith('freenet meinVOD')) ?? []
pruefe('Aura: genau eine freenet-Pille unter „Kauf / Leihe“', freenet.length === 1 && aura.kauf?.length === 3, koepfe(aura.kauf))
pruefe('Aura: beide Shop-Adressen als Optionen', JSON.stringify(freenet[0]?.optionen.map((o) => o.href)) === JSON.stringify(['https://freenet-video.meinvod.de/probe', 'https://shop.freenet-video.de/probe']), freenet)
pruefe('Aura: keine Option ist leer', Boolean(freenet[0]?.optionen.length && freenet[0].optionen.every((o) => o.text.includes('freenet meinVOD'))), freenet[0]?.optionen)

/* „Der Junge und das Biest“: Prime-Seite und zwei Kanäle, deren Bezugswege sich einen Host teilen. */
const biest = bereiche(kasten(film([stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0PRIME')], [
  weg('Rtl+', 'https://plus.rtl.de/probe', 'abo'),
  weg('Amazon Prime (Rtl+ Max)', amazon('rtlmax'), 'abo'),
  weg('Mubi', 'https://mubi.com/films/probe', 'abo'),
  weg('Amazon Prime (Mubi)', amazon('mubikanal'), 'abo'),
])))
const prime = biest.abo?.filter((a) => /^(?:Prime Video|Amazon Prime)/.test(a.kopf)) ?? []
pruefe('Biest: genau eine Prime-Pille unter „Abo“, RTL+ und Mubi bleiben eigene', prime.length === 1 && biest.abo?.length === 3, koepfe(biest.abo))
pruefe('Biest: Prime-Abo, RTL+-Max- und Mubi-Kanal mit je eigener Adresse', JSON.stringify(prime[0]?.optionen.map((o) => [o.text, o.href?.replace(/.*(?:gti=|detail\/)/, '').replace(/\?.*/, '')])) === JSON.stringify([['Prime-Abo', 'B0PRIME'], ['Rtl+ Max-Kanal', 'rtlmax'], ['Mubi-Kanal', 'mubikanal']]), prime[0]?.optionen)

/* Gleiche Anbieter unter anderem Namen; verschiedene Angebote bleiben getrennt. */
const namen = ['Netflix', 'Netflix standard with Ads', 'Animation Digital Network', 'Amazon Prime', 'Amazon Prime Video', 'Paramount+ (über TMDB)', 'Wow']
pruefe('Schreibweisen führen zur Plattform', namen.map((n) => anbieterDesShops(n).id).join(',') === 'netflix,netflix,adn,primevideo,primevideo,paramountplus,wow', namen.map((n) => anbieterDesShops(n).id))
const getrennt = ['Paramount+ über Apple TV', 'Amazon Video', 'Amazon (DVD / Blu-ray)', 'Kino On Demand', 'Paramount+ (Testangebot)', 'maxdome']
pruefe('andere Angebote behalten ihren Namen', getrennt.every((n) => anbieterDesShops(n).id === n), getrennt.map((n) => anbieterDesShops(n).id))
pruefe('Kanal aus dem Namen', JSON.stringify(anbieterDesShops('Amazon Prime (ADN)')) === JSON.stringify({ id: 'primevideo', kanal: 'ADN' }))

/* Plattform-Verweis und gleichnamiger Bezugsweg sind eine Pille. */
const netflix = bereiche(kasten(film([stream('netflix', 'https://www.netflix.com/title/1')], [weg('Netflix', 'https://www.netflix.com/title/2', 'abo')])))
pruefe('Verweis und Bezugsweg derselben Plattform: eine Pille, beide Adressen', netflix.abo?.length === 1 && netflix.abo[0]!.hrefs.length === 2, netflix.abo)

/* Derselbe Weg doppelt (Name und Adresse) steht einmal; zwei Kanäle auf derselben Seite bleiben zwei. */
const doppel = bereiche(kasten(film([], [
  weg('maxdome', 'https://store.maxdome.de/probe', 'kauf'),
  weg('maxdome', 'https://store.maxdome.de/probe', 'kauf'),
  weg('Amazon Prime (ProSieben Fun)', amazon('gemeinsam'), 'abo'),
  weg('Amazon Prime (Seven Entertainment)', amazon('gemeinsam'), 'abo'),
])))
pruefe('ganz gleicher Weg steht einmal', doppel.kauf?.length === 1 && doppel.kauf[0]!.hrefs.length === 1, doppel.kauf)
pruefe('zwei Kanäle auf einer Seite bleiben beide genannt', JSON.stringify(doppel.abo?.[0]?.optionen.map((o) => o.text)) === JSON.stringify(['ProSieben Fun-Kanal', 'Seven Entertainment-Kanal']), doppel.abo)

/* Gebündelte Wege: die Adresse bleibt, auch neben dem Verweis desselben Kanals. Ein einzelner Bezugsweg weicht ihm weiter. */
const verweis = stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0VERWEIS', { kanal: 'Aniverse' })
const buendel = kasten(film([verweis], [
  weg('Amazon Prime (Aniverse)', 'https://www.amazon.de/gp/video/detail/B0WEG', 'abo'),
  weg('Amazon Prime (Seven Entertainment)', 'https://www.amazon.de/gp/video/detail/B0SEVEN', 'abo'),
]))
pruefe('gebündelter Kanalweg bleibt erreichbar', buendel.includes('B0WEG') && buendel.includes('B0SEVEN') && buendel.includes('B0VERWEIS'), hrefsVon(buendel))
const allein = kasten(film([verweis], [weg('Amazon Prime (Aniverse)', 'https://www.amazon.de/gp/video/detail/B0WEG', 'abo')]))
pruefe('einzelner Bezugsweg desselben Kanals weicht dem Verweis wie bisher', !allein.includes('B0WEG') && allein.includes('B0VERWEIS'), hrefsVon(allein))

/* Ein belegter Bezugsweg verdrängt den Verweis desselben Kanals ohne Sprachurteil. */
const ohneUrteil = stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0OHNE', { kanal: 'Aniverse', dub: undefined })
const belegterWeg = kasten(film([ohneUrteil], [weg('Amazon Prime (Aniverse)', 'https://www.amazon.de/gp/video/detail/B0WEG', 'abo')]))
pruefe('belegter Bezugsweg ersetzt den Verweis ohne Urteil', belegterWeg.includes('B0WEG') && !belegterWeg.includes('B0OHNE'), hrefsVon(belegterWeg))

/* Alle Optionen desselben Kanals: der Kopf nennt ihn, eine Option ohne Folgen und Schild trägt ihren Namen. */
const einKanal = bereiche(kasten(film([stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0EINS', { kanal: 'Crunchyroll' })], [
  weg('Amazon Prime (Crunchyroll)', 'https://www.amazon.de/gp/video/detail/B0ZWEI', 'abo'),
  weg('Amazon Prime (Aniverse)', 'https://www.amazon.de/gp/video/detail/B0DREI', 'kauf'),
  weg('Amazon Prime (Aniverse)', 'https://www.amazon.de/gp/video/detail/B0VIER', 'kauf'),
])))
pruefe('„nur mit Kanal“: keine Option ist leer', Boolean(einKanal.kauf?.[0]?.optionen.length === 2 && einKanal.kauf[0].optionen.every((o) => o.text === 'Aniverse-Kanal')), einKanal.kauf)
pruefe('„nur mit Kanal“ steht im Kopf', Boolean(einKanal.kauf?.[0]?.kopf.includes('nur mit Aniverse-Kanal')), koepfe(einKanal.kauf))

/* Sagt der Bereich „Sprache offen“ schon, ist das Schild stumm: die Option trägt den Namen. */
const offen = [
  weg('Pluto TV', 'https://pluto.tv/probe-eins', 'abo', { dubRanges: undefined }),
  weg('Pluto TV', 'https://pluto.tv/probe-zwei', 'abo', { dubRanges: undefined }),
]
const texte = (kopfOffen: boolean): string[] => bereiche(kasten(film([], offen), kopfOffen)).offen?.[0]?.optionen.map((o) => o.text) ?? []
pruefe('Kopf sagt „offen“: Option trägt den Namen', JSON.stringify(texte(true)) === JSON.stringify(['Pluto TV', 'Pluto TV']), texte(true))
pruefe('Schild sichtbar: Option trägt nur das Schild', texte(false).length === 2 && texte(false).every((t) => t === 'Sprache offen'), texte(false))

/* Kopf eines Shops ohne Plattform: seine Farbe, ohne Farbe durchsichtig (sonst fiele der Ring weg). */
const farbeVon = (name: string): string | undefined =>
  /data-sammel-pille="[^"]*" style="--marke:([^"]*)"/.exec(kasten(film([], [weg(name, 'https://example.org/eins', 'kauf'), weg(name, 'https://example.org/zwei', 'kauf')])))?.[1]
pruefe('Shop-Pille trägt die Farbe des Shops', farbeVon('freenet meinVOD') === '#84bc34', farbeVon('freenet meinVOD'))
pruefe('Shop ohne Farbe: durchsichtiger Markenstreifen', farbeVon('Akibapass') === 'transparent', farbeVon('Akibapass'))

/* Ein Schild mit Bereich („teilweise“) sagt schon etwas: kein Name dazu. */
const halb = [{ from: 1, to: 5, dub: true }, { from: 6, to: 10, dub: false }]
const teil = bereiche(
  kasten({ ...film([stream('netflix', 'https://www.netflix.com/title/3', { dubRanges: halb }), stream('netflix', 'https://www.netflix.com/title/4', { dubRanges: halb, kanal: undefined, zugang: 'abo', dubBeleg: 'meldung' })], [weg('Netflix', 'https://www.netflix.com/title/5', 'abo')]), format: 'TV', episodes: 10 } as Title),
).abo?.[0]?.optionen.map((o) => o.text)
pruefe('Option mit Teilbereich-Schild trägt keinen Namen dazu', Boolean(teil?.[0]?.includes('1–5') && !teil[0].includes('Netflix')), teil)

/* Die Kanalmarke steht, wo die Optionen verschiedene Kanäle haben; nennt der Kopf den Kanal, tragen die Optionen keine. */
const marken = (name: string): boolean[] => kasten(film([], [weg(`Amazon Prime (${name})`, amazon('eins'), 'abo'), weg('Amazon Prime (Mubi)', amazon('zwei'), 'abo')])).split('data-option').slice(1).map((o) => o.includes('data-kanal'))
pruefe('verschiedene Kanäle: jede Option trägt ihre Marke', JSON.stringify(marken('ADN')) === '[true,true]', marken('ADN'))
pruefe('gleicher Kanal: keine Option trägt die Marke', JSON.stringify(marken('Mubi')) === '[false,false]', marken('Mubi'))

/* Eine Option ohne Schild (Terminzeile) trägt den Namen; ein anderes Schild als `DubStatus` sagt selbst etwas. */
const option = (rest: Record<string, unknown>): string =>
  sichtbar(`>${renderToStaticMarkup(createElement(AlsOption.Provider, { value: { gruppe: 'kauf', nurKanal: false } }, createElement(Pille, { name: 'Shopname', ...rest } as never)))}`)
pruefe('Option ohne Schild trägt den Namen', option({}).includes('Shopname'), option({}))
pruefe('Option mit Datums-Schild trägt keinen Namen dazu', !option({ status: createElement(AbBlase, { ab: { text: 'ab 24.12.', vorlesen: 'ab 24. Dezember' } }) }).includes('Shopname'))

/* Was die Pille sonst trägt, trägt auch die Option. */
const mit = (rest: Record<string, unknown>): string =>
  renderToStaticMarkup(createElement(AlsOption.Provider, { value: { gruppe: 'kauf', nurKanal: false } }, createElement(Pille, { name: 'Shopname', ...rest } as never)))
pruefe('Option behält die Durchstreichung', mit({ durchgestrichen: true }).includes('line-through') && !mit({}).includes('line-through'))
pruefe('Option behält ihre Knöpfe', mit({ aktion: createElement('i', null, 'AKTION'), fuss: createElement('i', null, 'FUSS') }).includes('<i>AKTION</i><i>FUSS</i>'), mit({ aktion: createElement('i', null, 'AKTION'), fuss: createElement('i', null, 'FUSS') }))
pruefe('Option behält ihren Hinweis', mit({ titel: 'HINWEISTEXT', ziel: { url: 'https://example.org/' } }) !== mit({ ziel: { url: 'https://example.org/' } }), mit({ titel: 'HINWEISTEXT' }))

if (verletzt) {
  console.error(`check-pille-je-shop: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-pille-je-shop: in Ordnung')
