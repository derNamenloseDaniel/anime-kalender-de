/**
 * Zusicherung: Ein Hand-Ja gilt auch dem Weg, den eine JustWatch-Runde erst anlegt (06.12.2026).
 *
 * Anlass: Der Anime2You-Automat trug am 06.12. ein Ja für „Suzume“ bei Disney+ in `dub-confirmed.yaml` ein. Den Disney+-Weg legt erst
 * `ergaenzeAboWege` (11-2-3) aus JustWatch an, ohne Urteil; die Runde, die Handbelege anwendet (09-2), läuft früher. `check:handbelege`
 * sah ein Ja ohne Haken am Weg, und jeder Bestandsbau wurde verworfen.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-hand-ja-neue-wege.ts`
 */
import type { StreamLink, Title } from '../shared/types.ts'
import { legeWegeAn } from './bau/11-2-justwatch.ts'
import { belegFuerAus, checksNachPlattform } from './bau/09-1-1-beleg-index.ts'
import { wendeHandJaAufNeueWegeAn } from './bau/11-2-8-hand-ja-neue-wege.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ID = 9000020
const DISNEY = 'https://www.disneyplus.com/browse/entity-test'
const angebot = { anbieter: 'Disney Plus', art: 'FLATRATE', audio: ['de', 'ja'], url: DISNEY }
const neuerTitel = (vorhanden: StreamLink[] = []): Title => ({ id: ID, streams: vorhanden, keywords: [], genres: [] }) as unknown as Title
const beleg = (c: Partial<DubCheck>): DubCheck => ({ anilistId: ID, title: 'Test', platform: 'disneyplus', checkedAt: '2026-12-06', ...c }) as DubCheck

/** Eine Runde über `legeWegeAn` mit den gegebenen Belegen (ein Abo-Angebot bei Disney+ als JustWatch-Eingabe). */
function runde(checks: DubCheck[], vorhanden: StreamLink[] = []): StreamLink[] {
  const t = neuerTitel(vorhanden)
  const titles = new Map([[ID, t]])
  /* Der echte Aufrufer, nur mit mitgegebenen Eingaben statt der Dateien: die Verdrahtung in `legeWegeAn` steht unter Test. */
  legeWegeAn({ titles, tmdbMehrdeutig: new Set(), istTot: () => false }, { jw: { [String(ID)]: { angebote: [angebot] } }, checks })
  return t.streams as StreamLink[]
}

console.log('\nHand-Ja am neu angelegten Abo-Weg (Fixture):')
{
  const neu = runde([beleg({ dub: true })])
  pruefe('der Weg entsteht', neu.length === 1 && neu[0]!.platform === 'disneyplus', neu)
  pruefe('ein Hand-Ja ohne Adresse setzt dub=true am neuen Weg', neu[0]?.dub === true, neu[0])
}
{
  const bereiche = runde([beleg({ dub: true, dubRanges: [{ from: 1, to: 3, dub: true }] })])
  pruefe('die Folgenbereiche des Belegs kommen mit', bereiche[0]?.dubRanges?.length === 1 && bereiche[0]!.dubRanges![0]!.to === 3, bereiche[0])
}
{
  const ohne = runde([])
  pruefe('ohne Beleg bleibt der Ton offen (JustWatch ist kein Beleg)', ohne.length === 1 && ohne[0]!.dub === undefined, ohne[0])
}
{
  const fremd = runde([beleg({ dub: true, platform: 'netflix' })])
  pruefe('ein Ja bei einem anderen Anbieter gilt dem neuen Weg nicht', fremd[0]?.dub === undefined, fremd[0])
}
{
  const nein = runde([beleg({ dub: false })])
  pruefe('ein Hand-Nein wird hier nicht als Ja gelesen', nein[0]?.dub !== true, nein[0])
}
{
  const alt = { platform: 'disneyplus', url: 'https://www.disneyplus.com/browse/entity-alt', zugang: 'abo' } as StreamLink
  const bestand = runde([beleg({ dub: true })], [alt])
  pruefe('ein vorhandener Weg bleibt unberührt (nur neu angelegte bekommen das Urteil)', bestand.length === 1 && bestand[0] === alt && alt.dub === undefined, bestand)
}

{
  const checks = [beleg({ dub: true })]
  const t = neuerTitel([{ platform: 'disneyplus', url: DISNEY, zugang: 'abo', dub: false } as StreamLink])
  const { checksJePlattform } = checksNachPlattform({ alleChecks: checks })
  const n = wendeHandJaAufNeueWegeAn([t], new Set(), belegFuerAus({ checksJePlattform, alleChecks: checks }).belegFuer)
  pruefe('ein neuer Weg mit eigenem Urteil behält es', n === 0 && (t.streams as StreamLink[])[0]!.dub === false, t.streams)
}

{
  const checks = [beleg({ dub: false })]
  const t = neuerTitel([{ platform: 'disneyplus', url: DISNEY, zugang: 'abo' } as StreamLink])
  const { checksJePlattform } = checksNachPlattform({ alleChecks: checks })
  const n = wendeHandJaAufNeueWegeAn([t], new Set(), belegFuerAus({ checksJePlattform, alleChecks: checks }).belegFuer)
  pruefe('ein Hand-Nein macht den Weg direkt nicht zum Ja', n === 0 && (t.streams as StreamLink[])[0]!.dub === undefined, t.streams)
}

{
  /* Zwei Disney+-Ausgaben, das Ja gilt nur der Adresse des alten Wegs: der neue bleibt offen (ab zwei Wegen unterscheidet die Adresse). */
  const ALT = 'https://www.disneyplus.com/browse/entity-alt'
  const checks = [beleg({ dub: true, url: ALT })]
  const alt = { platform: 'disneyplus', url: ALT, zugang: 'abo' } as StreamLink
  const neu = { platform: 'disneyplus', url: DISNEY, zugang: 'abo' } as StreamLink
  const t = neuerTitel([alt, neu])
  const { checksJePlattform } = checksNachPlattform({ alleChecks: checks })
  const n = wendeHandJaAufNeueWegeAn([t], new Set([alt]), belegFuerAus({ checksJePlattform, alleChecks: checks }).belegFuer)
  pruefe('Ja an der Adresse des alten Wegs wandert nicht auf den neuen (zwei Wege)', n === 0 && neu.dub === undefined, neu)
  const gleich = { platform: 'disneyplus', url: ALT, zugang: 'abo' } as StreamLink
  const t2 = neuerTitel([{ ...neu } as StreamLink, gleich])
  const n2 = wendeHandJaAufNeueWegeAn([t2], new Set([t2.streams![0]!]), belegFuerAus({ checksJePlattform, alleChecks: checks }).belegFuer)
  pruefe('… der neue Weg mit genau der Adresse des Ja bekommt es (zwei Wege)', n2 === 1 && gleich.dub === true, gleich)
}

if (verletzt) {
  console.error(`\n${verletzt} Verstoß/Verstöße`)
  process.exit(1)
}
console.log('\nalle Zusicherungen erfüllt')
