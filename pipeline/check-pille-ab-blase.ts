/**
 * Zusicherung (Daniel, 09.12.2026, Banana Fish auf Netflix): Ein Weg ohne deutsche Fassung, aber mit künftigem Start trägt „ab …“
 * als Abzeichen oben rechts an der Pille, an der Stelle von „✓ Deutsch“ (beides schließt sich aus); die graue Zeile darunter
 * nennt das Datum dann nicht mehr. „≈“ bei geschätztem Tag bleibt, vorgelesen wird „ab etwa 10.12.2026“.
 * Termin-Pille (`TerminZeile`) und Anbieter-Pille (`pillenAngaben`) gleich. Feste Zeit, keine Uhr. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { TerminZeile } from '../web/src/components/detail/termin-zeile.tsx'
import { abBlasenAngabe } from '../web/src/components/detail/seit-datum.ts'
import { pillenAngaben } from '../web/src/components/detail/pille-unten.ts'
import { translate } from '../web/src/lib/i18n.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const t = translate as never

const HEUTE = '2026-12-09'
const QUELLE = 'https://www.nudlaug.eu/2026/11/banana-fish-voraussichtlich-ab-10-dezember-bei-netflix-in-oesterreich-und-deutschland/'
/* Der Netflix-Termin von Banana Fish, wörtlich aus dem Datenstand vom 09.12.2026 (Kennung auf Testbereich gesetzt). */
const netflix = (extra: object = {}, schedule: object = {}): Release =>
  ({
    slug: 'banana-fish-netflix',
    titleId: 900388,
    name: 'BANANA FISH',
    platform: 'netflix',
    platformUrl: 'https://www.netflix.com/title/81218604',
    releaseType: 'batch',
    dateMeaning: 'available-from',
    sprache: 'offen',
    schedule: { firstEpisodeDate: '2026-12-10', episodeCount: 24, episodeCountAssumed: true, estimated: true, ...schedule },
    year: 2026,
    sources: [QUELLE],
    ...extra,
  }) as unknown as Release

console.log('\nabBlasenAngabe: nur ein künftiger Tag, kurz sichtbar, voll vorgelesen')
pruefe('heute: kein Abzeichen', abBlasenAngabe('2026-12-09', HEUTE, t) === undefined)
pruefe('gestern: kein Abzeichen', abBlasenAngabe('2026-12-08', HEUTE, t) === undefined)
pruefe('ohne Datum: kein Abzeichen', abBlasenAngabe(undefined, HEUTE, t) === undefined)
const morgen = abBlasenAngabe('2026-12-10', HEUTE, t)
pruefe('morgen, belegt: „ab 10.12.“', morgen?.text === 'ab 10.12.', morgen)
pruefe('morgen, belegt: vorgelesen „ab 10.12.2026“', morgen?.vorlesen === 'ab 10.12.2026', morgen)
const geschaetzt = abBlasenAngabe('2026-12-10', HEUTE, t, true)
pruefe('geschätzt: „ab ≈ 10.12.“', geschaetzt?.text === 'ab ≈ 10.12.', geschaetzt)
pruefe('geschätzt: vorgelesen „ab etwa 10.12.2026“', geschaetzt?.vorlesen === 'ab etwa 10.12.2026', geschaetzt)

const zeile = (release: Release, deutsch?: { folgen: string }) => renderToStaticMarkup(createElement(TerminZeile, { release, today: HEUTE, deutsch }))
const ohneTags = (html: string) => html.replace(/<[^>]+>/g, '')

console.log('\nTermin-Pille: Banana Fish auf Netflix, Sprache offen, Start geschätzt')
{
  const html = zeile(netflix())
  pruefe('Abzeichen steht da', html.includes('data-ab-blase'), html)
  pruefe('Abzeichen nennt „ab ≈ 10.12.“', /data-ab-blase[^>]*>(<[^>]+>)*ab ≈ 10\.12\.</.test(html), html)
  pruefe('Abzeichen wird als „ab etwa 10.12.2026“ vorgelesen', html.includes('aria-label="ab etwa 10.12.2026"'), html)
  pruefe('die graue Zeile nennt das Datum nicht mehr', !ohneTags(html).includes('10.12.2026'), ohneTags(html))
  pruefe('Abzeichen in der Akzentfarbe, nicht grau', /data-ab-blase[^>]*bg-ak-akzent text-ak-auf-akzent/.test(html), html)
  pruefe('kein „✓ Deutsch“ daneben', !html.includes('✓ Deutsch'))
  pruefe('Abzeichen sitzt in der zweiten Zeile der Pille, nicht mehr absolut darüber (Daniel, 20.12.2026)', !/data-ab-blase[^>]*absolute/.test(html), html)
}
{
  const html = zeile(netflix({ tvLetzteSichtung: '2026-12-01' }))
  pruefe('Anbieter-Termin aus TV-Sichtung: kein Abzeichen', !html.includes('data-ab-blase'), html)
}
{
  const html = renderToStaticMarkup(createElement(TerminZeile, { release: netflix(), today: HEUTE, tvText: { text: 'Fg. 1 · morgen 20:15' } as never }))
  pruefe('mit Sendezeile (tvText): kein Abzeichen', !html.includes('data-ab-blase'), html)
}
{
  const html = zeile(netflix({}, { estimated: false }))
  pruefe('belegter Tag: „ab 10.12.“ ohne ≈', /data-ab-blase[^>]*>(<[^>]+>)*ab 10\.12\.</.test(html), html)
}
console.log('\nTermin-Pille: wo das Abzeichen nicht steht')
{
  const html = zeile(netflix(), { folgen: '24 Fg.' })
  pruefe('mit deutscher Fassung: kein sichtbares Schild, kein „ab“-Abzeichen', html.includes('data-beleg') && !html.includes('✓ Deutsch') && !html.includes('data-ab-blase'), html)
  pruefe('mit deutscher Fassung: das Datum bleibt in der Zeile', ohneTags(html).includes('ab ≈ 10.12.2026'), ohneTags(html))
}
{
  const html = zeile(netflix({}, { firstEpisodeDate: '2026-12-01' }))
  pruefe('schon gestartet: kein Abzeichen, „seit“ in der Zeile', !html.includes('data-ab-blase') && ohneTags(html).includes('seit ≈ 01.12.2026'), ohneTags(html))
}
{
  const html = zeile(netflix({ platform: 'disc', releaseType: 'disc', name: 'Banana Fish – Vol. 3', sprache: undefined }))
  pruefe('Disc-Termin: kein Abzeichen (Datum steht hervorgehoben in der Zeile)', !html.includes('data-ab-blase'), html)
}
{
  const html = zeile(netflix({ platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'weekly' }))
  pruefe('TV-Termin: kein Abzeichen', !html.includes('data-ab-blase'), html)
}

console.log('\nAnbieter-Pille: Weg ohne Urteil mit künftigem belegtem Termin desselben Anbieters')
{
  const s = { platform: 'netflix', url: 'https://www.netflix.com/title/81218604', kind: 'stream', zugang: 'abo' } as unknown as StreamLink
  const titel = { id: 900388, streams: [s] } as unknown as Title
  const termin = netflix({}, { estimated: false })
  const offen = pillenAngaben({ title: titel, s, releases: [termin], folgenAngabe: '', today: HEUTE, t })
  pruefe('Sprache offen: Abzeichen „ab 10.12.“', offen.ab?.text === 'ab 10.12.', offen)
  pruefe('Sprache offen: Zeile ohne Datum', !(offen.unten ?? '').includes('10.12.'), offen)
  const sD = { ...s, dub: true }
  const deutsch = pillenAngaben({ title: { ...titel, streams: [sD] } as Title, s: sD, releases: [termin], folgenAngabe: '', today: HEUTE, t })
  pruefe('Deutsch belegt: kein Abzeichen, „ab 10.12.2026“ bleibt in der Zeile', !deutsch.ab && deutsch.unten === 'ab 10.12.2026', deutsch)
}

if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Abzeichen „ab …“ an der Pille in Ordnung')
