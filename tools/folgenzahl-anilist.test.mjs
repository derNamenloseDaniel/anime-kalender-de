/** Test für pipeline/lib/folgenzahl-anilist.ts: AniList löst eine angenommene Folgenzahl nur ab, wo Jahr und Zahl passen. Erfundene Releases, kein Netz. */
import assert from 'node:assert/strict'
import { hebeAnnahmeDurchAnilist, hebeFolgenzahlDurchAnilistAuf } from '../pipeline/lib/folgenzahl-anilist.ts'

const release = (slug, titleId, schedule) => ({
  slug,
  titleId,
  platform: 'netflix',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-10-04', episodeCount: 12, episodeCountAssumed: true, ...schedule },
})
const titel = (id, episodes, jpYear = 2026) => [id, { id, episodes, jpYear }]
const titles = new Map([titel(1, 12), titel(2, 12, 2025), titel(10, 12, 2024), titel(3, 12, 2020), titel(4, 13), titel(5, undefined), titel(6, 12), titel(7, 12), titel(8, 12), titel(9, 12)])

const releases = [
  release('passt', 1, {}),
  release('jahr-ein-daneben', 2, {}),
  release('jahr-zu-weit', 3, {}),
  release('jahr-zwei-daneben', 10, {}),
  release('zahl-weicht-ab', 4, {}),
  release('anilist-ohne-zahl', 5, {}),
  release('quelle-aniSearch', 6, { episodeCountSource: 'anisearch' }),
  release('zweiter-teil', 7, { firstEpisodeNumber: 2, episodeCount: 11 }),
  release('nur-gesichtet', 8, { episodeCountNurGesichtet: true }),
  release('schon-belegt', 9, { episodeCountAssumed: undefined }),
  release('ohne-titel', 99, {}),
  release('ohne-zahl', 1, { episodeCount: undefined }),
  release('ohne-start', 1, { firstEpisodeDate: undefined }),
]
const geloest = hebeAnnahmeDurchAnilist(releases, titles)
const je = (slug) => releases.find((r) => r.slug === slug).schedule

assert.deepEqual(
  geloest.map((g) => g.slug),
  ['passt', 'jahr-ein-daneben', 'quelle-aniSearch', 'zweiter-teil'],
  'gelöst: Zahl und Jahr passen; ein Jahr Abstand gilt (wie beim Ergänzen), zweiter Teil rechnet erste Folge + Zahl − 1',
)
assert.equal(geloest[0].episodes, 12)
assert.equal(je('passt').episodeCountAssumed, undefined)
assert.equal(je('passt').episodeCount, 12, 'die Zahl selbst bleibt')
assert.equal(je('quelle-aniSearch').episodeCountSource, undefined, 'die vorläufige Herkunft fällt mit der Annahme weg')
assert.equal(je('jahr-zu-weit').episodeCountAssumed, true, 'Titel von 2020 passt nicht zu einem Start 2026')
assert.equal(je('jahr-zwei-daneben').episodeCountAssumed, true, 'zwei Jahre Abstand passen nicht')
assert.equal(je('zahl-weicht-ab').episodeCountAssumed, true, 'AniList 13 gegen 12: ≈ bleibt')
assert.equal(je('anilist-ohne-zahl').episodeCountAssumed, true)
assert.equal(je('nur-gesichtet').episodeCountAssumed, true, 'höchste gesichtete Folge ist keine Gesamtzahl')
assert.equal(je('ohne-titel').episodeCountAssumed, true)
assert.equal(je('ohne-zahl').episodeCountAssumed, true)
assert.equal(je('ohne-start').episodeCountAssumed, true)

const nochmal = hebeAnnahmeDurchAnilist(releases, titles)
assert.deepEqual(nochmal, [], 'zweiter Lauf findet nichts mehr')

/* Bau-Schritt hebeFolgenzahlDurchAnilistAuf: dieselbe Ablösung, mit Protokollzeile. */
const schritt = [release('schritt', 1, {})]
hebeFolgenzahlDurchAnilistAuf(schritt, titles)
assert.equal(schritt[0].schedule.episodeCountAssumed, undefined, 'der Bau-Schritt löst ab')

console.log('folgenzahl-anilist.test: ok')
