/**
 * Zusicherungen (Daniel, 19.12.2026, Black Clover Staffel 2): Eine Pille, zu der keine Quelle Folgen oder Start nennt, sagt das einmal in der
 * Legende (statt leer zu bleiben), und der JustWatch-Stand an der Pille heißt „JustWatch-Stand“ (er ist kein Starttermin).
 * Nichts wird erfunden: Die Legende nennt keine Zahl und kein Datum. Aufruf: `npm run check:logic`.
 */
import type { Release, StreamLink, Title, WatchLink } from '../shared/types.ts'
import { bereichText } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { legendeDerZeilen } from '../web/src/components/detail/legende-zeilen.ts'
import { pilleUnten } from '../web/src/components/detail/pille-unten.ts'
import { sichtbareWege } from '../web/src/components/detail/wege-sichtbar.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { TEXTE_ZEILEN } from '../web/src/lib/i18n-zeilen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-19'
const t = ((k: string, p?: Record<string, string>) => (TEXTE_ZEILEN[k as keyof typeof TEXTE_ZEILEN] ?? k).replace(/\{(\w+)\}/g, (_, n) => p?.[n] ?? '')) as never
const titel = (extra: Partial<Title>, streams: StreamLink[], watchLinks: WatchLink[] = []): Title =>
  ({ id: 1, slug: 'x', episodes: 12, format: 'TV', genres: [], keywords: [], dubConfidence: 'high', streams, watchLinks, ...extra }) as unknown as Title
const disney = { platform: 'disneyplus', url: 'https://www.disneyplus.com/browse/entity-484054dc-6486-477a-a31a-87163fbbb65a', zugang: 'abo', dubQuelle: 'justwatch', dubStand: '2026-12-12', dubHintOnly: true } as StreamLink
const crunchy = { platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/GRE50KV36/black-clover', zugang: 'abo', dub: true, dubRanges: [{ from: 1, to: 7, dub: true }] } as StreamLink
const netflix = { name: 'Netflix', url: 'https://www.netflix.com/title/80238012', kind: 'stream', zugang: 'abo' } as WatchLink
const termin = { slug: 'cr', titleId: 1, platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-11-07', episodeCount: 12 } } as unknown as Release
const legende = (ti: Title, rs: Release[] = [], folgen: (s: StreamLink) => string = () => '') =>
  legendeDerZeilen({ sortiert: sichtbareWege(sortiereNachZugang({ title: ti }), ti, rs), title: ti, releases: rs, folgenAngabeFuer: folgen, t })

console.log('\nLegende „keine Quelle nennt sie“:')
const satz = TEXTE_ZEILEN['detail.legendeOhneAngabe']
pruefe('Pille ohne Folgen und Start (Disney+ laut JustWatch) → Legende nennt es', legende(titel({}, [disney]))?.includes(satz) === true, legende(titel({}, [disney])))
pruefe('Bezugsweg ohne Beleg („Weitere Anbieter“) → Legende nennt es', legende(titel({}, [], [netflix]))?.includes(satz) === true)
pruefe('Pille mit Folgen → keine Zeile', !legende(titel({}, [crunchy]), [termin], () => 'Fg. 1–7')?.includes(satz))
pruefe('Pille ohne Folgen, aber mit belegtem Start → keine Zeile', !legende(titel({}, [{ ...crunchy, dubRanges: undefined }]), [termin])?.includes(satz))
pruefe('Film → keine Zeile (hat keine Folgenzahl)', !legende(titel({ format: 'MOVIE', episodes: 1 }, [disney]))?.includes(satz))
pruefe('Einfolgiges Werk (kein Film) → keine Zeile', !legende(titel({ format: 'TV', episodes: 1 }, [disney]))?.includes(satz))
pruefe('Film mit Folgenzahl 12 → keine Zeile', !legende(titel({ format: 'MOVIE', episodes: 12 }, [disney]))?.includes(satz))
const folgenNurCr = (s: StreamLink): string => (s.platform === 'crunchyroll' ? 'Fg. 1–7' : '')
pruefe('Zwei Pillen, nur eine ohne Folgen → Legende nennt es', legende(titel({}, [crunchy, disney]), [termin], folgenNurCr)?.includes(satz) === true)
const prime = { platform: 'primevideo', kanal: 'Aniverse', url: 'https://www.amazon.de/gp/video/detail/B0TEST', zugang: 'abo', dub: true } as StreamLink
const terminKanal = { slug: 'pk', titleId: 1, platform: 'primevideo', kanal: 'Aniverse', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-11-07', episodeCount: 12 } } as unknown as Release
pruefe('Pille eines Prime-Kanals mit belegtem Start des Kanals → keine Zeile', !legende(titel({}, [prime]), [terminKanal])?.includes(satz))
const netflixBelegt = { ...netflix, dubRanges: [{ from: 1, to: 12, dub: true }] } as WatchLink
pruefe('Bezugsweg mit Sprachbeleg → keine Zeile', !legende(titel({}, [], [netflixBelegt]))?.includes(satz), legende(titel({}, [], [netflixBelegt])))
pruefe('Legende nennt keine Zahl und kein Datum', !/\d/.test(satz))

console.log('\nJustWatch-Stand an der Pille:')
const unten = pilleUnten({ title: titel({}, [disney]), s: disney, releases: [], folgenAngabe: '', today: HEUTE, t })
pruefe('Zeile heißt „JustWatch-Stand 12.12.2026“, nicht „Stand …“ allein', unten === 'JustWatch-Stand 12.12.2026', unten)

console.log('\nÜberschrift über Anbietern ohne Sprachbeleg (Daniel, 27.12.2026, Ray Gunn):')
const kopf = (gruppen: Parameters<typeof bereichText>[1], kopfOffen = true): string => TEXTE_ZEILEN[bereichText('offen', gruppen, kopfOffen) as keyof typeof TEXTE_ZEILEN]
pruefe('nur Netflix, sonst nichts → „Zu sehen bei“', kopf(['offen']) === 'Zu sehen bei', kopf(['offen']))
pruefe('mehrere, alle ohne Beleg → „Zu sehen bei“', kopf(['offen', 'offen']) === 'Zu sehen bei')
pruefe('ein belegter Anbieter steht darüber → „Weitere Anbieter“', kopf(['abo', 'offen']) === 'Weitere Anbieter')
pruefe('die Karte „Termin offen“ nennt schon einen Anbieter → „Weitere Anbieter“', kopf(['offen'], false) === 'Weitere Anbieter')
pruefe('andere Bereiche behalten ihren Text', bereichText('abo', ['abo'], true) === 'bereich.abo')

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen gelten.')
