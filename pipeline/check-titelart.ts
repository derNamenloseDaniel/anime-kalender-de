/**
 * Die Art eines Titels (Serie, Film, Special …) ist im Panel auf den ersten Blick erkennbar (Issue 7914): eine Zuordnung in
 * `shared/titelart.ts`, die Marke über dem Titel, das Wort nicht doppelt in der Metazeile, Film-Zeichen an den Film-Reitern.
 */
import { createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { titelartVon, TITELART_WORT } from '../shared/titelart.ts'
import type { FranchiseMember, Title } from '../shared/types.ts'
import { ArtStreifen } from '../web/src/components/detail/art-zeichen.tsx'
import { PanelBuehne } from '../web/src/components/detail/buehne.tsx'
import { metaVon } from '../web/src/components/detail/kopf-texte.ts'
import { reihenKarte } from '../web/src/components/detail/reihen-inhalt.tsx'
import { angabenZeile } from '../web/src/components/detail/reihen-teil.ts'
import { ReihenReiterZeile } from '../web/src/components/detail/reihen-reiter.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, ist?: unknown) {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : `: ${JSON.stringify(ist)}`}`)
  if (!ok) verletzt++
}

console.log('Zuordnung:')
const faelle: [string, { format?: string; episodes?: number; runtimeMin?: number }, string | undefined][] = [
  ['TV mit 26 Folgen', { format: 'TV', episodes: 26, runtimeMin: 24 }, 'serie'],
  ['TV ohne Folgenzahl', { format: 'TV' }, 'serie'],
  ['TV mit 15 Minuten ist Kurzserie', { format: 'TV', episodes: 12, runtimeMin: 15 }, 'kurzserie'],
  ['TV mit 16 Minuten ist Serie', { format: 'TV', episodes: 12, runtimeMin: 16 }, 'serie'],
  ['TV_SHORT', { format: 'TV_SHORT', episodes: 12, runtimeMin: 24 }, 'kurzserie'],
  ['Film', { format: 'MOVIE', episodes: 1, runtimeMin: 90 }, 'film'],
  ['Kurzfilm bleibt Film', { format: 'MOVIE', episodes: 1, runtimeMin: 5 }, 'film'],
  ['Special mit vielen Folgen', { format: 'SPECIAL', episodes: 26, runtimeMin: 1 }, 'special'],
  ['Musikvideo', { format: 'MUSIC', episodes: 1 }, 'musikvideo'],
  ['OVA mit einer Folge', { format: 'OVA', episodes: 1, runtimeMin: 45 }, 'special'],
  ['OVA mit zwei Folgen', { format: 'OVA', episodes: 2, runtimeMin: 24 }, 'serie'],
  ['ONA mit einer Folge', { format: 'ONA', episodes: 1, runtimeMin: 10 }, 'special'],
  ['ONA mit Folgen', { format: 'ONA', episodes: 8, runtimeMin: 24 }, 'serie'],
  ['ONA kurz', { format: 'ONA', episodes: 8, runtimeMin: 5 }, 'kurzserie'],
  ['ONA ohne Folgenzahl', { format: 'ONA' }, undefined],
  ['OVA ohne Folgenzahl', { format: 'OVA', runtimeMin: 24 }, undefined],
  ['ohne Format', { episodes: 12 }, undefined],
  ['unbekanntes Format', { format: 'XYZ' }, undefined],
]
for (const [name, t, soll] of faelle) pruefe(name, titelartVon(t) === soll, titelartVon(t))
pruefe('Wörter', Object.values(TITELART_WORT).join() === 'Serie,Kurzserie,Film,Special,Musikvideo')

console.log('\nPanelkopf:')
const film = { id: 8035, titleRomaji: 'Film', titleDe: 'Ein Film', format: 'MOVIE', episodes: 1, runtimeMin: 90, studios: ['8-bit'], streams: [] } as unknown as Title
const t = ((k: string, v?: { n?: unknown }) => `${k}:${v?.n ?? ''}`) as never
pruefe('Metazeile nennt die Art nicht mehr', !metaVon(film, undefined, t).includes('Film') && metaVon(film, undefined, t).includes('8-bit'), metaVon(film, undefined, t))
const marke = renderToStaticMarkup(h(ArtStreifen, { art: 'film' }))
pruefe('Streifen: Zeichen und Wort zusammen', marke.includes('<svg') && marke.includes('aria-hidden="true"') && marke.includes('Film') && marke.includes('data-titelart="film"'), marke)
const kopf = (title: Title) => renderToStaticMarkup(
  h(PanelBuehne, {
    reihenName: 'Ein langer Name der Reihe',
    teilName: '',
    reihenTeile: [],
    buehnenBild: undefined,
    title,
    onToggleHidden() {},
    favorites: new Set<number>(),
    onToggleFavorite() {},
    onClose() {},
    t,
    folgenImKasten: false,
    eigenerTeil: undefined,
    kinoRelease: undefined,
  }) as ReactElement,
)
const html = kopf(film)
pruefe('Streifen liegt am Poster, nicht über dem Titel', html.indexOf('data-poster') < html.indexOf('data-titelart') && html.indexOf('data-titelart') < html.indexOf('<h2'), html)
pruefe('Klicks gehen durch den Streifen an das Poster', marke.includes('pointer-events-none'), marke)
const flaeche = (art: 'serie' | 'film' | 'special' | 'musikvideo' | 'kurzserie') => renderToStaticMarkup(h(ArtStreifen, { art })).match(/bg-ak-[a-z]+/)![0]
pruefe('Film, Serie, Special und Musikvideo je eigene Fläche', new Set([flaeche('serie'), flaeche('film'), flaeche('special'), flaeche('musikvideo')]).size === 4 && flaeche('kurzserie') === flaeche('serie'))
pruefe('kein Stern für Special', !renderToStaticMarkup(h(ArtStreifen, { art: 'special' })).includes('2.7 5.6'))
pruefe('ohne Format keine Marke', !kopf({ ...film, format: undefined } as Title).includes('data-titelart'))

console.log('\nReihenliste:')
const teil = (format: string, episodes: number) => ({ id: 1, name: 'x', format, episodes, jpYear: 2020 }) as FranchiseMember
pruefe('ONA mit einer Folge heißt Special', angabenZeile(teil('ONA', 1), false, t).startsWith('Special'), angabenZeile(teil('ONA', 1), false, t))
pruefe('OVA-Folgen heißen Serie', angabenZeile(teil('OVA', 3), false, t).startsWith('Serie'), angabenZeile(teil('OVA', 3), false, t))
pruefe('TV-Staffel ohne Wort', angabenZeile(teil('TV', 12), false, t).startsWith('2020'), angabenZeile(teil('TV', 12), false, t))

pruefe('kurze ONA heißt in der Liste Kurzserie wie im Panel', angabenZeile(teil('ONA', 8), false, t, 5).startsWith('Kurzserie'), angabenZeile(teil('ONA', 8), false, t, 5))
const karte = reihenKarte({ ...teil('ONA', 8), id: 7 }, { kuenftig: () => false, istHauptstaffel: () => false, nummern: new Map(), unterschied: new Map(), staffelLabel: new Map() } as never, {
  t,
  reihenName: 'x',
  title: film,
  favorites: new Set<number>(),
  wechsleZu() {},
  titleById: new Map([[7, { ...film, id: 7, runtimeMin: 5 }]]),
}) as ReactElement<{ angaben: string }>
pruefe('die Karte der Liste reicht die Laufzeit durch', karte.props.angaben.startsWith('Kurzserie'), karte.props.angaben)

console.log('\nFilm-Reiter:')
const reiter = (art?: 'film') => renderToStaticMarkup(
  h(ReihenReiterZeile, { reiter: [{ id: 1, label: '1', name: 'a', art, ohneSynchro: false, nochNichtErschienen: false }], aktiv: 1, lagen: new Map(), farbe: '', kennung: 'k', beiWahl() {} }),
)
pruefe('Film-Reiter trägt das Film-Zeichen', reiter('film').includes('<svg') && reiter('film').includes('>1</span>'), reiter('film'))
pruefe('Staffel-Reiter ohne Zeichen', !reiter().includes('<svg'), reiter())

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\ncheck-titelart: ok')
process.exit(verletzt ? 1 : 0)
