/**
 * Verdrahtung der Quellenzeile unter der Handlung im Detail-Panel (24.11.2026, The Mighty Nein): `usePanelSynopse` (Cartoon, negative Kennung)
 * → `plotVon` → `HandlungAbschnitt`. Die Handlung kommt aus `synopses/c<n>.json`; die Karte gleicht der aus der Zeit, als sie am Titel stand (26.12.2026). Cartoon mit `tmdbId` zeigt „Quelle: TMDB" mit der Seite des Titels, ohne `tmdbId` keine Quellenzeile.
 * Mini-DOM wie `check-aktive-chips.ts`. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { FranchiseMember, Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
ignoriereCss()
await import('../web/src/lib/i18n-spaet.ts')
const { usePanelSynopse } = await import('../web/src/components/detail/panel-synopse.ts')
const { HandlungAbschnitt } = await import('../web/src/components/detail/abschnitte.tsx')
const { useErsatzHandlung } = await import('../web/src/components/detail/ersatz-handlung.ts')
const { plotVon } = await import('../web/src/components/detail/plot.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Die Gruppendateien: 219080 % 32 = 8, 219081 % 32 = 9; Anime 40 liegt in Gruppe 8. */
const QUELLE = { name: 'themoviedb.org', url: 'https://www.themoviedb.org/tv/219080' }
const DATEIEN: Record<string, unknown> = {
  'c8.json': { [-219080]: { de: 'Ein Text aus TMDB.', deSource: QUELLE, satz: 'Unser Satz.' }, [-219112]: { satz: 'Nur ein Satz.' } },
  '8.json': { 40: { de: 'Text eines Anime.', satz: 'Satz eines Anime.' } },
}
const abrufe: string[] = []
globalThis.fetch = (async (adresse: unknown) => {
  const datei = /synopses\/([^?]+)/.exec(String(adresse))?.[1] ?? String(adresse)
  abrufe.push(datei)
  return DATEIEN[datei] ? new Response(JSON.stringify(DATEIEN[datei]), { status: 200, headers: { 'content-type': 'application/json' } }) : new Response('', { status: 404 })
}) as typeof fetch

const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))

/** Rendert das Panel-Stück für einen Cartoon: der Haken liefert die Handlung, der Abschnitt zeigt sie (statisch, `t` gibt den Schlüssel zurück). */
async function abschnittFuer(titel: Partial<Title>): Promise<string> {
  let gesehen: ReturnType<typeof usePanelSynopse> | undefined
  const Sonde = () => {
    gesehen = usePanelSynopse(titel.id!, titel as Title)
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Sonde)))
  await act(async () => void (await new Promise((r) => setImmediate(r))))
  await act(async () => wurzel.unmount())
  const { plot } = plotVon({ synopsis: gesehen!.synopsis, anilistId: undefined, ersatz: undefined })
  return renderToStaticMarkup(h(HandlungAbschnitt, { plot, t: (k: string) => k, plotOffen: false, setPlotOffen: () => {} }))
}

const mit = await abschnittFuer({ id: -219080, synopsis: 'Ein Text aus TMDB.', tmdbId: 219080 })
pruefe('Cartoon mit tmdbId: die Handlung steht da', mit.includes('Ein Text aus TMDB.'), mit)
pruefe('Cartoon mit tmdbId: Quellenzeile verlinkt die TMDB-Seite des Titels', mit.includes('href="https://www.themoviedb.org/tv/219080"'), mit)
pruefe('Cartoon mit tmdbId: Anbieter heißt TMDB, nicht aniSearch', mit.includes('>TMDB ↗<') && !/aniSearch|anisearch/.test(mit), mit)

const ohne = await abschnittFuer({ id: -5, synopsis: 'Ein Text ohne Herkunft.' })
pruefe('Cartoon ohne tmdbId: die Handlung steht trotzdem da', ohne.includes('Ein Text ohne Herkunft.'), ohne)
pruefe('Cartoon ohne tmdbId: keine Quellenzeile, kein Link', !ohne.includes('detail.plotQuelle') && !ohne.includes('<a '), ohne)

pruefe('Handlung noch am Titel (Stand vor dem ersten Bau): kein Abruf', abrufe.length === 0, abrufe)
const ausgelagert = await abschnittFuer({ id: -219080, tmdbId: 219080 })
pruefe('Handlung aus der Gruppendatei: die Karte ist Zeichen für Zeichen dieselbe', ausgelagert === mit, ausgelagert)
pruefe('genau eine Datei geholt, die der Cartoons', abrufe.join() === 'c8.json', abrufe)
pruefe('Cartoon nur mit Satz: weiter keine Karte', (await abschnittFuer({ id: -219112, tmdbId: 219112 })) === '')
pruefe('Cartoon ohne Gruppendatei: keine Karte, kein Fehler', (await abschnittFuer({ id: -219081, tmdbId: 219081 })) === '')
pruefe('Anime: sein Satz steht weiter auf der Karte', (await abschnittFuer({ id: 40 })).includes('Satz eines Anime.'))

/** Der Ersatztext aus der Reihe für einen Titel ohne Handlung. */
async function ersatzAus(id: number): Promise<string | undefined> {
  let ersatz: ReturnType<typeof useErsatzHandlung>
  const teile = [{ id: 7 }, { id, jpYear: 2020 }, { id: 71, jpYear: 2018 }] as FranchiseMember[]
  const titel = { id: 7, jpYear: 2026 } as Title
  const Sonde = () => {
    ersatz = useErsatzHandlung({ titleId: 7, title: titel, synopsis: undefined, reihenTeile: teile })
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(Sonde)))
  await act(async () => void (await new Promise((r) => setImmediate(r))))
  await act(async () => wurzel.unmount())
  return ersatz?.plot.de
}
pruefe('Ersatz aus der Reihe: ein Anime leiht seinen Text aus', (await ersatzAus(40)) === 'Text eines Anime.')
pruefe('Ersatz aus der Reihe: ein Cartoon nicht (wie vor den Gruppendateien)', (await ersatzAus(-219080)) === undefined)

if (verletzt) process.exit(1)
