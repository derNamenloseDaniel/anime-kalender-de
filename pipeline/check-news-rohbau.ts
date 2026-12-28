/**
 * Die großen Kacheln der News im HTML (`lib/news-rohbau.ts`, 28.12.2026): Der Bau zeichnet mit den echten Bausteinen, was die Kopfdatei an diesem Tag vorn zeigt. Nie eine
 * zurückgezogene oder ausgeblendete Meldung, nur am Tag des Baus, und die Seite trägt genau den Stand ihrer Daten. Das Skript dazu prüft `check-datenbank-rohbau.ts`.
 * Ohne Bestand. Aufruf: `npm run check:logic` oder `npx tsx pipeline/check-news-rohbau.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { StartKopf } from '../shared/start-koepfe.ts'
import type { DataMeta, NewsEintrag, NewsMeldung, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { HAUPT_RAHMEN } from '../web/src/lib/haupt-rahmen.ts'
import { useAbSm } from '../web/src/lib/use-breit.ts'
import { rohbauMangel, zeichneRohbau, type Rohbau } from './lib/ansicht-rohbau.ts'
import { teileNewsKopf } from './lib/news-kopf-teilen.ts'
import { newsHtml } from './lib/news-rohbau.ts'
import { rohbauMaengel, schreibeRohbauten } from './lib/rohbauten.ts'

const HEUTE = '2026-12-28'
festeUhr(`${HEUTE}T12:00:00Z`)

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const eintrag = (n: number, name: string, am: string, beliebt: number, m: Partial<NewsMeldung>, mehr: Partial<NewsEintrag> = {}): NewsEintrag =>
  ({ titelId: 900000 + n, titel: name, am: `${am}T08:00:00Z`, beliebt, cover: `https://image.tmdb.org/t/p/w500/cover${n}.jpg`, ...mehr, meldungen: [{ art: 'angekuendigt', platform: 'netflix', datum: '2027-01-19', ...m }] }) as unknown as NewsEintrag
const titel = (n: number, name: string, genres: string[]): Title => ({ id: 900000 + n, slug: `t${n}`, titleDe: name, genres, keywords: [], streams: [], dubConfidence: 'high' }) as unknown as Title

/* Der Rang folgt der Beliebtheit: 90 wäre vorn, ist aber Ecchi; 80 ist zurückgezogen; dann die drei sichtbaren. */
const NEWS = [
  eintrag(1, 'Ausgeblendeter Titel', '2026-12-28', 90, {}),
  eintrag(2, 'Widerrufener Titel', '2026-12-27', 80, { zurueckgezogen: { grund: 'x' } }),
  eintrag(3, 'Große Kachel', '2026-12-28', 70, {}, { banner: 'https://image.tmdb.org/t/p/w1280/banner3.jpg' }),
  eintrag(4, 'Kleine Kachel', '2026-12-28', 60, { art: 'kino', platform: 'kino' }),
  eintrag(5, 'Ältere Meldung', '2026-12-26', 50, { art: 'disc', platform: 'disc', datum: '2026-12-20' }),
]
const TITEL = [titel(1, 'Ausgeblendeter Titel', ['Ecchi'])]
const kopfAus = (news: NewsEintrag[]): StartKopf => teileNewsKopf({ titles: TITEL, releases: [], news }, HEUTE).kopf
const meta = { patchnotesStand: '2026-12-28', genres: [], keywords: [], platforms: [], providers: [], years: [2026], titleCount: 5 } as unknown as DataMeta

console.log('\nBau: die erste Bildschirmseite aus der Kopfdatei')
const kopf = kopfAus(NEWS)
const html = await newsHtml(kopf, meta, HEUTE)
const stelle = (name: string): number => html.indexOf(name)
pruefe('die große Kachel vor der kleinen, mit Countdown und Termin', stelle('Große Kachel') > 0 && stelle('Große Kachel') < stelle('Kleine Kachel') && html.includes('noch 22 Tage') && html.includes('19. Januar 2027'))
const bilder = [...html.matchAll(/<img[^>]*src="([^"]*)"/g)].map((m) => m[1])
pruefe('nur ihr Bild, in der Fassung des Vorladens; die anderen warten wie in der Ansicht', bilder.join() === 'https://image.tmdb.org/t/p/w500/banner3.jpg', bilder)
pruefe('die neueste Ausgabe steht darunter, ältere Tage nicht', html.includes('Heute') && html.includes('2 Meldungen') && !html.includes('Ältere Meldung'))
pruefe('der Reiter News ist gewählt, im Rahmen der App', /bg-ak-gewaehlt[^>]*>(?:(?!<\/button>)[^])*>News<\/span>/.test(html) && html.includes(`<div class="${HAUPT_RAHMEN}">`))
pruefe('der Punkt „ungelesen“ ist zu finden: Wer alles gelesen hat, sieht ihn nicht', html.split('ak-ungelesen').length === 2)
pruefe('keine Kennungen und Marken der echten Seite', !/ (?:id|href|role|aria-[a-z]+|data-[a-z-]+)="/.test(html) && !/<main|<link|<script/.test(html))
pruefe('… und kein Rest des Aufräumens', !html.includes('undefined'))

console.log('\nDie Fassung des Handys')
/* Vor gestern steht am Handy ein Eintrag je Bündel offen, am Rechner drei (`offenVorn`). Ihr Termin ist vorbei, darum werden sie keine großen Kacheln. */
const BUENDEL = ['Bündel Eins', 'Bündel Zwei', 'Bündel Drei', 'Bündel Vier']
const vorgestern = [
  eintrag(3, 'Große Kachel', '2026-12-26', 70, {}),
  ...BUENDEL.map((name, i) => eintrag(20 + i, name, '2026-12-26', 40 - i, { art: 'disc', platform: 'disc', datum: '2026-12-20' })),
]
const amHandy = await newsHtml(kopfAus(vorgestern), meta, HEUTE)
const weitere = /(\d+) weitere/.exec(amHandy)?.[1]
pruefe('eine Ausgabe von vorgestern zeigt einen von vier Einträgen, drei hinter dem Knopf: wie die Seite am Handy (am Rechner alle vier)', amHandy.includes('Bündel Eins') && weitere === '3', weitere)
const Breite = () => h('i', null, useAbSm() ? 'breit' : 'schmal')
const breiteMit = (fenster: object | undefined): string => {
  if (fenster) Object.assign(globalThis, { window: fenster })
  try {
    return renderToStaticMarkup(h(Breite))
  } finally {
    delete (globalThis as { window?: unknown }).window
  }
}
const breiten = [undefined, {}, { matchMedia: () => ({ matches: false }) }, { matchMedia: () => ({ matches: true }) }].map(breiteMit)
pruefe('gefragt wird der Browser; ohne ihn oder ohne `matchMedia` gilt die Fassung des Rechners', breiten.join() === '<i>breit</i>,<i>breit</i>,<i>schmal</i>,<i>breit</i>', breiten)

console.log('\nNie eine Meldung, die nicht gilt')
pruefe('ein ausgeblendeter Titel (Ecchi) steht nicht darin, obwohl die Kopfdatei ihn trägt', JSON.stringify(kopf).includes('Ausgeblendeter Titel') && !html.includes('Ausgeblendeter Titel'))
pruefe('eine zurückgezogene ist nie groß', !html.includes('Widerrufener Titel'))
const widerruf = eintrag(6, 'Heute widerrufen', '2026-12-28', 10, { zurueckgezogen: { grund: 'x' } })
const mitWiderruf = await newsHtml(kopfAus([...NEWS, widerruf]), meta, HEUTE)
pruefe('steht eine in der neuesten Ausgabe, fehlt die ganze Ausgabe, die Kacheln bleiben', !mitWiderruf.includes('Heute widerrufen') && !mitWiderruf.includes('Meldungen</span>') && mitWiderruf.includes('Große Kachel'))
pruefe('… und das Kino rückt nicht an ihre Stelle', !(await newsHtml({ ...kopfAus([...NEWS, widerruf]), erst: { ...kopfAus([...NEWS, widerruf]).erst!, kino: 3 } }, meta, HEUTE)).includes('Kino</h2>') && !mitWiderruf.includes('Jetzt im Kino'))
pruefe('eine widerrufene älterer Tage nimmt sie nicht weg: Sie steht dort nicht', (await newsHtml({ ...kopf, news: [...kopf.news!, NEWS[1]!] }, meta, HEUTE)).includes('2 Meldungen'))
pruefe('ein widerrufener Teil unter mehreren zählt auch', !(await newsHtml(kopfAus([...NEWS, { ...widerruf, beliebt: undefined, meldungen: [{ ...widerruf.meldungen[0]!, zurueckgezogen: undefined }, ...widerruf.meldungen] }]), meta, HEUTE)).includes('Heute widerrufen'))

console.log('\nNur, wo es passt')
pruefe('am zweiten Tag nach dem Bau keine: Es könnte eine andere Kachel groß sein', await newsHtml(kopf, meta, '2026-12-30') === '')
pruefe('ohne große Kachel keine', await newsHtml(kopfAus([NEWS[4]!]), meta, HEUTE) === '')
pruefe('ist die einzige große Kachel ausgeblendet, auch keine', await newsHtml(kopfAus([NEWS[0]!, NEWS[4]!]), meta, HEUTE) === '')
pruefe('trägt sie kein Bild, auch keine: Es gäbe nichts, was früher zu sehen wäre', await newsHtml(kopfAus([{ ...NEWS[3]!, cover: undefined }]), meta, HEUTE) === '')
pruefe('eine ungeteilte Kopfdatei (ohne sichtbare Meldung) keine', await newsHtml({ titles: [], releases: [], news: [] }, meta, HEUTE) === '')

console.log('\nDer gemeinsame Rahmen')
const browserDa = (): boolean => 'window' in globalThis || 'document' in globalThis
const gezeichnet = await zeichneRohbau('datenbank', async () => h('p', { id: 'k', className: browserDa() ? 'am-handy' : 'in-node' }, 'Inhalt'))
pruefe('der Inhalt steht im Rahmen, ohne Kennung, und seine Bausteine laden mit dem Browser des Handys', gezeichnet.includes(`<div class="${HAUPT_RAHMEN}"><p class="am-handy">Inhalt</p></div>`), gezeichnet.slice(-200))
const gewaehlt = (seite: string): string | undefined => /bg-ak-gewaehlt[^>]*>(?:(?!<\/button>)[^])*?>([^<>]+)<\/span>/.exec(seite)?.[1]
pruefe('der Reiter der Ansicht ist gewählt, nicht fest die News', gewaehlt(gezeichnet) === 'Datenbank' && gewaehlt(html) === 'News', [gewaehlt(gezeichnet), gewaehlt(html)])
const gescheitert = await zeichneRohbau('news', async () => { throw new Error('kaputt') }).then(() => false, (e: Error) => e.message === 'kaputt')
pruefe('scheitert eine Ansicht, bricht der Bau ab, und danach ist wieder kein Browser da', gescheitert && !browserDa(), gescheitert)

console.log('\nSeite und Wache')
const SEITE = '<html><head><script type="module" crossorigin src="/assets/index-A.js"></script></head><body><div id="root"></div></body></html>'
const dist = mkdtempSync(join(tmpdir(), 'news-rohbau-'))
try {
  for (const ordner of ['data', 'news']) mkdirSync(join(dist, ordner))
  /* Je Versuch eine eigene Datei: Node merkt sich auch gescheiterte. */
  const laedtCss = (name: string): Promise<boolean> => {
    writeFileSync(join(dist, name), 'a{}')
    return import(pathToFileURL(join(dist, name)).href).then(() => true, () => false)
  }
  pruefe('ein Stylesheet lädt nur, solange gezeichnet wird', !(await laedtCss('vor.css')) && (await zeichneRohbau('news', async () => h('p', null, String(await laedtCss('dabei.css'))))).includes('<p>true</p>') && !(await laedtCss('nach.css')))
  const datei = join(dist, 'news/index.html')
  const daten = join(dist, 'data', 'news-kopf.json')
  writeFileSync(join(dist, 'data', 'meta.json'), JSON.stringify(meta))
  writeFileSync(daten, JSON.stringify(kopf))
  writeFileSync(datei, SEITE)
  const einer = (inhalt: string): Rohbau<StartKopf> => ({ ansicht: 'news', kopfDatei: 'news-kopf', html: async (k, m, tag) => inhalt && `${inhalt} ${k.news!.length} ${m.titleCount} ${tag}` })
  const mangel = (inhalt: string, seite: string) => { writeFileSync(datei, seite); return rohbauMangel(einer(inhalt), dist, HEUTE) }
  const genau = `<div id="ak-rohbau" aria-hidden="true">roh ${kopf.news!.length} 5 ${HEUTE}</div>`
  pruefe('ein Mangel, wenn die Seite nicht genau das trägt, was die Daten ergeben', (await mangel('roh', genau)).length === 0 && (await mangel('roh', genau.replace('</div>', '!</div>'))).join() === '/news/ ohne die erste Bildschirmseite im HTML')
  pruefe('keiner, wenn die Ansicht an diesem Tag keinen Rohbau hat', (await mangel('', SEITE)).length === 0)
  writeFileSync(datei, SEITE)
  pruefe('fehlt der Rohbau, meldet es die Wache', (await rohbauMaengel(dist, HEUTE)).join().startsWith('/news/'))
  const meldung = await schreibeRohbauten(dist, HEUTE)
  const seite = readFileSync(datei, 'utf8')
  pruefe('der Bau schreibt ihn in die Seite, die Datenbank ohne Kopfdatei bleibt aus', seite.includes('Große Kachel') && meldung[0]!.startsWith('datenbank/ ohne') && /^news\/ \d+ KB$/.test(meldung[1]!), meldung)
  const regeln = JSON.parse(/\}\)\((\{.*\})\)<\/script>/.exec(seite)?.[1] ?? '{}')
  pruefe('mit Tag, dem Gelesenen und allem, womit die Seite anders aussieht', regeln.tag === HEUTE && regeln.gelesen?.join() === 'pn-gesehen,2026-12-28' && regeln.ohne?.map((o: string[]) => o.join('=')).join() === 'favorites=\\d,hidden=\\d,ecchiZeigen=1', regeln)
  pruefe('die Wache ist still', (await rohbauMaengel(dist, HEUTE)).length === 0)
  writeFileSync(daten, JSON.stringify(kopfAus(NEWS.map((e) => (e.titel === 'Große Kachel' ? { ...e, meldungen: e.meldungen.map((m) => ({ ...m, zurueckgezogen: { grund: 'x' } })) } : e)))))
  pruefe('tragen die Daten einen anderen Stand als die Seite, meldet sie es', (await rohbauMaengel(dist, HEUTE)).length === 1)
} finally {
  rmSync(dist, { recursive: true, force: true })
}

console.log(verletzt ? `\n${verletzt} Prüfungen verletzt` : '\nAlle Prüfungen in Ordnung')
process.exit(verletzt ? 1 : 0)
