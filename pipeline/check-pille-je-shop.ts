/**
 * Zusicherung (23.12.2026, zu PR 7812): **Bezugswege** tragen ihren Anbieter an die Pille. Je Bereich steht eine Pille pro Anbieter, und jede Adresse
 * bleibt erreichbar. Gemeldet: „Aura“ (zweimal „freenet meinVOD“), „Der Junge und das Biest“ („Prime Video“ neben „Amazon Prime“, dahinter nur
 * der erste von zwei Kanälen verlinkt). Feste Zeit, keine Uhr, eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { einzelneWege } from '../web/src/components/detail/gleiche-wege.ts'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { StreamLink, Title, WatchLink } from '../shared/types.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { zeilenGruppen } from '../web/src/components/detail/legende-zeilen.ts'
import { AbBlase, KopfSagtOffen, Pille } from '../web/src/components/detail/pille.tsx'
import { anbieterDesShops } from '../web/src/lib/anbieter-des-wegs.ts'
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
  const namen = { ...Object.fromEntries((['abo', 'kauf', 'offen'] as const).map((g) => [translate(`bereich.${g}`), g])), [translate('bereich.offenAllein')]: 'offen' }
  return Object.fromEntries(
    html.split('rounded-br-lg rounded-tl-lg').slice(1).map((teil) => [
      namen[sichtbar(teil.slice(teil.indexOf('</svg>') + 5, teil.indexOf('</span>', teil.indexOf('</svg>'))))] ?? 'sonst',
      teil.split('style="z-index:').slice(1).map((zelle) => {
        const [kopf, ...seiten] = zelle.split('data-seite')
        const optionen = seiten.flatMap((s) => s.split('data-option').slice(1).map((o) => ({ text: sichtbar(o), href: hrefsVon(s)[0] })))
        return { kopf: sichtbar(kopf!), hrefs: hrefsVon(zelle), optionen }
      }),
    ]),
  )
}

/* Kennungen im echten Format: `adressKern` liest nur 36 Stellen aus 0-9, a-f und Strich. */
const GTI: Record<string, string> = { rtlmax: 'a1', mubikanal: 'b2', gemeinsam: 'c3', eins: 'd4', zwei: 'e5' }
const amazon = (name: string): string => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.${GTI[name]!.repeat(18)}`
const seitenName = (href: string | undefined): string => Object.keys(GTI).find((k) => href?.includes(GTI[k]!.repeat(18))) ?? href?.replace(/.*detail\//, '').replace(/\?.*/, '') ?? ''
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
const biest = bereiche(kasten(film([stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0KANAL', { kanal: 'Aniverse' }), stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0PRIME', { imPrimeAbo: true })], [
  weg('Rtl+', 'https://plus.rtl.de/probe', 'abo'),
  weg('Amazon Prime (Rtl+ Max)', amazon('rtlmax'), 'abo'),
  weg('Mubi', 'https://mubi.com/films/probe', 'abo'),
  weg('Amazon Prime (Mubi)', amazon('mubikanal'), 'abo'),
])))
const prime = biest.abo?.filter((a) => /^(?:Prime Video|Amazon Prime)/.test(a.kopf)) ?? []
pruefe('Biest: genau eine Prime-Pille unter „Abo“, RTL+ und Mubi bleiben eigene', prime.length === 1 && biest.abo?.length === 3, koepfe(biest.abo))
pruefe('Biest: „In Prime enthalten“ zuerst, jeder Kanal mit eigener Adresse', JSON.stringify(prime[0]?.optionen.map((o) => [o.text, seitenName(o.href)])) === JSON.stringify([['In Prime enthalten', 'B0PRIME'], ['Aniverse-Kanal', 'B0KANAL'], ['Rtl+ Max-Kanal', 'rtlmax'], ['Mubi-Kanal', 'mubikanal']]), prime[0]?.optionen)

/* „Pinocchio im Zauberdorf“: drei Angebote auf watch.amazon.de ohne gemeinsamen Namen; der erste darf den anderen nicht seinen geben. */
const dorfSeite = 'https://watch.amazon.de/detail?gti=probe'
const dorf = bereiche(kasten(film([], [weg('Die Biene Maja & Friends', dorfSeite, 'abo'), weg('Amazon Prime (ZDF Select)', dorfSeite, 'abo'), weg('Amazon Prime (ZDFtivi)', dorfSeite, 'abo')])))
pruefe('Zauberdorf: Biene Maja und Prime Video sind zwei Pillen', dorf.abo?.length === 2, koepfe(dorf.abo))
pruefe('Zauberdorf: die Prime-Pille nennt beide Kanäle', koepfe(dorf.abo)?.includes('Prime Video ZDF Select-Kanal ZDFtivi-Kanal'), koepfe(dorf.abo))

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
const gleich = { url: 'https://store.maxdome.de/probe' }
pruefe('einzelneWege: gleicher Name und gleiche Adresse nur einmal', einzelneWege([{ shop: 'maxdome', eintraege: [gleich, { ...gleich }, { url: 'https://store.maxdome.de/zwei' }] }]).length === 2)
pruefe('zwei Kanäle auf einer Seite: ein Knopf, beide genannt', doppel.abo?.[0]?.kopf === 'Prime Video ProSieben Fun-Kanal Seven Entertainment-Kanal' && doppel.abo[0].hrefs.length === 1 && !doppel.abo[0].optionen.length, doppel.abo)

const seite = 'https://www.amazon.de/gp/video/detail/B0GLEICH'

/* Abo und Kauf auf derselben Seite: ein Knopf im Abo, „Kauf / Leihe“ steht dabei; auf eigener Seite bleibt der Kauf im Kaufbereich. */
const aboUndKauf = (kaufSeite: string) => bereiche(kasten(film([stream('primevideo', seite, { imPrimeAbo: true }), stream('primevideo', kaufSeite, { zugang: 'kauf' })], [])))
const zusammen = aboUndKauf(seite)
pruefe('Kauf auf der Abo-Seite steht mit im Abo', !zusammen.kauf && zusammen.abo?.[0]?.hrefs.length === 1 && zusammen.abo[0].optionen.some((o) => o.text.startsWith('Kauf / Leihe')), zusammen)
const auseinander = aboUndKauf('https://www.amazon.de/gp/video/detail/B0ANDERS')
pruefe('Kauf auf eigener Seite bleibt unter „Kauf / Leihe“ und nennt es nicht doppelt', auseinander.kauf?.[0]?.hrefs.length === 1 && !auseinander.kauf[0].kopf.includes('Kauf'), auseinander)

/* Ein Anbieter wird nicht auf „Abo“ und „Weitere Anbieter“ verteilt; dann sagt jede Zeile ihre Sprache selbst. */
const teilOffen = bereiche(kasten(film([stream('primevideo', seite, { imPrimeAbo: true }), stream('primevideo', 'https://www.amazon.de/gp/video/detail/B0OFFEN', { kanal: 'Aniverse', dub: undefined }), stream('netflix', 'https://www.netflix.com/title/9', { dub: undefined })], [])))
pruefe('offener Weg steht beim belegten desselben Anbieters', teilOffen.abo?.length === 1 && teilOffen.abo[0]!.optionen.length === 2 && teilOffen.offen?.length === 1, teilOffen)
pruefe('nur dort steht „Deutsch“ und „Sprache offen“ je Zeile', JSON.stringify(teilOffen.abo?.[0]?.optionen.map((o) => [o.text.includes('Deutsch'), o.text.includes('Sprache offen')])) === '[[true,false],[false,true]]' && !JSON.stringify(biest.abo).includes('Deutsch'), teilOffen.abo)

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
pruefe('Kauf über denselben Kanal: jede Zeile nennt ihn', Boolean(einKanal.kauf?.[0]?.optionen.length === 2 && einKanal.kauf[0].optionen.every((o) => o.text === 'Aniverse-Kanal')), einKanal.kauf)
const kaufKanal = bereiche(kasten(film(['B0FUENF', 'B0SECHS'].map((k, i) => stream('primevideo', `https://www.amazon.de/gp/video/detail/${k}`, { kanal: i ? 'Aniverse' : 'Mubi', zugang: 'kauf' })), []))).kauf?.[0]
pruefe('unter „Kauf / Leihe“ sagt keine Zeile es noch einmal', kaufKanal?.optionen.length === 2 && !JSON.stringify(kaufKanal).includes('Kauf / Leihe'), kaufKanal)
pruefe('der Kopf nennt nur den Anbieter', einKanal.kauf?.[0]?.kopf === 'Prime Video', koepfe(einKanal.kauf))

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

/* Nur Teilbereiche, kein voll deutscher Weg daneben: Das Schild spricht weiter für sich. */
const nurHalb = bereiche(kasten({ ...film([5, 4].map((bis) => stream('netflix', `https://www.netflix.com/title/${bis}`, { dubRanges: [{ from: 1, to: bis, dub: true }, { from: bis + 1, to: 10, dub: false }] })), []), format: 'TV', episodes: 10 } as Title))
const halbTexte = Object.values(nurHalb).flatMap((a) => a ?? []).flatMap((a) => a.optionen.map((o) => o.text))
pruefe('nur Teilbereiche: kein Name an der Zeile', halbTexte.length > 0 && halbTexte.every((x) => !x.includes('Netflix')), halbTexte)

/* Der Kanal steht an jeder Zeile gleich, auch wenn alle Zeilen denselben haben (eine Beschriftung für dieselbe Aussage). */
const marken = (name: string): boolean[] => kasten(film([], [weg(`Amazon Prime (${name})`, amazon('eins'), 'abo'), weg('Amazon Prime (Mubi)', amazon('zwei'), 'abo')])).split('data-option').slice(1).map((o) => o.includes('data-kanal'))
pruefe('verschiedene Kanäle: jede Option trägt ihre Marke', JSON.stringify(marken('ADN')) === '[true,true]', marken('ADN'))
pruefe('gleicher Kanal: jede Zeile trägt ihn trotzdem', JSON.stringify(marken('Mubi')) === '[true,true]', marken('Mubi'))

/* Eine Option ohne Schild (Terminzeile) trägt den Namen; ein anderes Schild als `DubStatus` sagt selbst etwas. */
const option = (rest: Record<string, unknown>): string =>
  sichtbar(`>${renderToStaticMarkup(createElement(AlsOption.Provider, { value: { gruppe: 'kauf' } }, createElement(Pille, { name: 'Shopname', ...rest } as never)))}`)
pruefe('Option ohne Schild trägt den Namen', option({}).includes('Shopname'), option({}))
pruefe('Option mit Datums-Schild trägt keinen Namen dazu', !option({ status: createElement(AbBlase, { ab: { text: 'ab 24.12.', vorlesen: 'ab 24. Dezember' } }) }).includes('Shopname'))

/* Was die Pille sonst trägt, trägt auch die Option. */
const mit = (rest: Record<string, unknown>): string =>
  renderToStaticMarkup(createElement(AlsOption.Provider, { value: { gruppe: 'kauf' } }, createElement(Pille, { name: 'Shopname', ...rest } as never)))
pruefe('Option behält die Durchstreichung', mit({ durchgestrichen: true }).includes('line-through') && !mit({}).includes('line-through'))
pruefe('Option behält ihre Knöpfe', mit({ aktion: createElement('i', null, 'AKTION'), fuss: createElement('i', null, 'FUSS') }).includes('<i>AKTION</i><i>FUSS</i>'), mit({ aktion: createElement('i', null, 'AKTION'), fuss: createElement('i', null, 'FUSS') }))
const mitHinweis = kasten(film([], [weg('Amazon Prime (Mubi)', amazon('eins'), 'abo'), weg('Amazon Prime (ADN)', amazon('zwei'), 'abo')]))
const ohneHinweis = kasten(film([], [weg('Pluto TV', 'https://pluto.tv/a', 'abo'), weg('Pluto TV', 'https://pluto.tv/b', 'abo')]))
pruefe('jeder Knopf mit Kanal hat einen Hinweis, ohne Text keinen', mitHinweis.split('!absolute inset-0').length === 3 && !ohneHinweis.includes('!absolute inset-0'), [mitHinweis.split('!absolute inset-0').length, ohneHinweis.split('!absolute inset-0').length])

if (verletzt) {
  console.error(`check-pille-je-shop: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-pille-je-shop: in Ordnung')
