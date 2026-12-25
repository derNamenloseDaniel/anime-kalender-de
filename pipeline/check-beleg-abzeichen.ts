/**
 * Zusicherungen zum Hinweis am Abzeichen „✓ Deutsch“ und zu den Bereichsköpfen (Daniel, 03.12.2026). Aufruf: `npm run check:logic`.
 */
import { createElement, Fragment } from 'react'
import type { StreamLink, Title } from '../shared/types.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { renderToStaticMarkup } from 'react-dom/server'
import { belegText } from '../web/src/components/detail/beleg-text.ts'
import { BereichKasten } from '../web/src/components/detail/bereich-kopf.tsx'
import { DubStatus } from '../web/src/components/detail/pille.tsx'
import { TEXTE_ZEILEN } from '../web/src/lib/i18n-zeilen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const t = (k: string, v?: Record<string, string | number>) => (TEXTE_ZEILEN[k as keyof typeof TEXTE_ZEILEN] ?? k).replace('{datum}', String(v?.datum ?? ''))

console.log('\nHinweis am Abzeichen:')
pruefe('belegt ohne Herkunft: allgemeiner Satz', belegText('belegt', undefined, t) === t('detail.belegDeutsch'))
pruefe('Handbeleg: nennt den Handbeleg', belegText('belegt', { herkunft: 'handbeleg' }, t).includes('Handbeleg'))
pruefe('andere Herkunft behauptet keinen Handbeleg', !belegText('belegt', { herkunft: 'justwatch' }, t).startsWith('Deutsche Synchro belegt per Handbeleg'))
const jw = belegText('jwDeutsch', { stand: '2026-11-20' }, t)
pruefe('JustWatch: Quelle und Stand (deutsches Datum) genannt', jw.includes('JustWatch') && jw.includes('20.11.2026'), jw)
const mit = (beleg: string) => belegText('belegt', { beleg }, t)
pruefe('Beleg hand@Datum: „Von Hand geprüft“ mit deutschem Datum', mit('hand@2026-11-12') === 'Von Hand geprüft, Stand 12.11.2026.', mit('hand@2026-11-12'))
pruefe('Beleg katalog@Datum: Crunchyroll-Katalog mit Datum', mit('katalog@2026-11-23') === 'Deutscher Ton im Katalog von Crunchyroll, Stand 23.11.2026.', mit('katalog@2026-11-23'))
pruefe('Beleg meldung: Sprachangabe der Anbieterseite', mit('meldung') === 'Die Seite des Anbieters nennt Deutsch als Sprache.', mit('meldung'))
pruefe('Beleg adn: ADN mit deutschem Ton', mit('adn') === 'ADN führt diese Folgen mit deutschem Ton.', mit('adn'))
pruefe('Beleg tonspur: Streaming-Datenbank', mit('tonspur').includes('Streaming-Datenbank'), mit('tonspur'))
pruefe('Beleg artikel@Datum: der Artikel und die ungeprüfte Seite, nie „von Hand“', mit('artikel@2026-12-15') === 'Deutsch laut einem Artikel, beim Anbieter nicht geprüft.', mit('artikel@2026-12-15'))
pruefe('Kennzeichen anderswo: sagt, dass diese Seite nicht geprüft ist, nicht „belegt“', mit('anderswo') === 'An dieser Seite nicht geprüft: Deutsch stammt von einer anderen Seite dieses Anbieters.', mit('anderswo'))
pruefe('Kennzeichen netflix-eigen: Eigenproduktion, an dieser Seite nicht geprüft', mit('netflix-eigen') === 'Netflix-Eigenproduktion mit deutscher Synchro, an dieser Seite nicht geprüft.', mit('netflix-eigen'))
pruefe('JustWatch-Stand steht nicht im Satz eines anderen Belegs', belegText('belegt', { stand: '2026-11-20', beleg: 'hand@2026-11-12' }, t) === 'Von Hand geprüft, Stand 12.11.2026.')
pruefe('hand ohne Datum: Kurzfassung ohne „Stand“', mit('hand') === 'Von Hand geprüft.' && mit('katalog') === 'Deutscher Ton im Katalog von Crunchyroll.')
pruefe('unbekannte Art oder kaputtes Datum erfindet nichts', mit('ahnung@2026-01-01') === t('detail.belegDeutsch') && !mit('hand@morgen').includes('morgen'))
pruefe('Beleg schlägt die Herkunft handbeleg nicht ohne Eintrag: Herkunft allein bleibt', belegText('belegt', { herkunft: 'handbeleg', beleg: '' }, t).includes('Handbeleg'))

console.log('\nAbzeichen im Markup:')
const blase = (art: Parameters<typeof DubStatus>[0]['art'], teilweise?: string) => renderToStaticMarkup(createElement(DubStatus, { art, teilweise }))
/* Daniel, 20.12.2026: voll deutsch trägt kein sichtbares Schild; nur der Bereich einer teilweise deutschen Pille trägt den Hinweis. */
pruefe('voll deutsch: kein sichtbares Schild, nur Vorlesetext', !blase('belegt').includes('ring-2') && /sr-only">Deutsche Synchro</.test(blase('belegt')), blase('belegt'))
pruefe('teilweise deutsch: „Deutsch Fg. 1–5“ ist fokussierbar (Tooltip-Anker, tabindex 0)', /tabindex="0"[^>]*>Deutsch Fg\. 1–5/.test(blase('belegt', '1–5')), blase('belegt', '1–5'))
pruefe('jwDeutsch ebenso', /tabindex="0"[^>]*>Deutsch Fg\. 1–5/.test(blase('jwDeutsch', '1–5')))
pruefe('„laut JustWatch“ bleibt ohne Hinweis (Legende erklärt es)', !blase('justwatch').includes('tabindex'))
pruefe('Text im Schild: „Deutsch Fg. 1–5“ ohne Haken', blase('belegt', '1–5').replace(/<[^>]+>/g, '') === 'Deutsch Fg. 1–5')

console.log('\nVerdrahtung (echte Zeilen und echter Kasten):')
const weg = (extra: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: 'https://www.netflix.com/title/1', zugang: 'abo', ...extra }) as StreamLink
const zeilen = (s: StreamLink): string => {
  const titel = { id: 900003, slug: 'z', format: 'TV', episodes: 12, streams: [s], watchLinks: [] } as unknown as Title
  const pillen = streamZeilen({
    sortiertNachZugang: sortiereNachZugang({ title: titel }),
    title: titel,
    t: ((k: string) => k) as never,
    today: '2026-12-03',
    folgenAngabeFuer: () => '',
    dubZeilen: () => [],
    releaseJePlattform: new Map(),
    streamReleases: [],
    releases: [],
    tvVorbei: [],
  })
  return renderToStaticMarkup(createElement(Fragment, null, ...pillen))
}
const mitBeleg = (s: StreamLink, art: string): boolean => zeilen(s).includes(`data-beleg="${art}"`)
pruefe('Stream mit Handbeleg-Herkunft: Abzeichen trägt data-beleg=handbeleg', mitBeleg(weg({ dub: true, herkunft: 'handbeleg' }), 'handbeleg'))
pruefe('gemessener Stream ohne Herkunft: data-beleg=allgemein', mitBeleg(weg({ dub: true }), 'allgemein'))
pruefe('Ton nur laut JustWatch: data-beleg=justwatch', mitBeleg(weg({ dubQuelle: 'justwatch', dubStand: '2026-11-20' }), 'justwatch'))
for (const art of ['hand@2026-11-12', 'katalog@2026-11-23', 'adn', 'meldung', 'tonspur', 'artikel@2026-12-15', 'netflix-eigen', 'anderswo']) {
  pruefe(`Stream mit dubBeleg ${art}: Abzeichen trägt data-beleg=${art.split('@')[0]}`, mitBeleg(weg({ dub: true, dubBeleg: art }), art.split('@')[0]!))
}
const GRUPPEN = ['frei', 'abo', 'kauf', 'tv', 'unbekannt'] as const
const kasten = (g: (typeof GRUPPEN)[number]): string => renderToStaticMarkup(createElement(KastenPillen, {
  pillen: [createElement('i', { key: 'a' })],
  mitBereichen: true,
  gruppeVon: () => g,
  kostenlosKopf: 'bereich.frei',
  T: (k: string) => k,
}))
const kopfDa = (g: (typeof GRUPPEN)[number]): boolean => kasten(g).includes('<svg') && kasten(g).includes(`bereich.${g}`)
pruefe('KastenPillen setzt den Bereichskopf mit Zeichen und Text je Gruppe', GRUPPEN.every(kopfDa))
pruefe('KastenPillen: Kauf trägt die Münze', kasten('kauf').includes('M14.8 9.3'))

console.log('\nBereichskästen:')
const kopf = (g: Parameters<typeof BereichKasten>[0]['gruppe']) => renderToStaticMarkup(createElement(BereichKasten, { gruppe: g, text: 'X', children: createElement('i') }))
const klassen = (['frei', 'abo', 'kauf', 'tv', 'unbekannt', 'offen'] as const).map((g) => [g, kopf(g)] as const)
for (const [g, h] of klassen) pruefe(`${g}: Reiter mit Zeichen (SVG, aria-hidden) und Text, darunter der Inhalt`, h.includes('<svg') && h.includes('aria-hidden="true"') && h.includes('X</span>') && h.endsWith('<i></i></div></div>'))
pruefe('jede Zeichnung ist eigen', new Set(klassen.map(([, h]) => h.match(/<svg.*<\/svg>/)![0])).size === 6)
pruefe('Reiter bündig oben links gerundet, Kasten mit Rand', klassen.every(([, h]) => h.includes('rounded-tl-lg') && h.includes('rounded-br-lg') && h.includes('ring-1')))
pruefe('Kauf: Münze (Kreis mit Euro-Strich), Warnungs-Farbe, gefüllter Reiter', kopf('kauf').includes('bg-ak-warnung-grund') && kopf('kauf').includes('M14.8 9.3') && kopf('kauf').includes('bg-ak-warnung-text text-ak-flaeche'))
pruefe('Frei grün, Abo blau, TV eigene Rolle', kopf('frei').includes('bg-ak-gut-grund') && kopf('abo').includes('bg-ak-info-grund') && kopf('tv').includes('bg-ak-tv/10'))
pruefe('nur ak-Rollen, keine alten Farbklassen', klassen.every(([, h]) => !/(?:bg|text|ring)-(?:red|green|blue|amber|yellow|orange|zinc|slate|gray|neutral|white|black)\b/.test(h)))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Beleg-Abzeichen und Bereichsköpfe: Zusicherungen ok')
