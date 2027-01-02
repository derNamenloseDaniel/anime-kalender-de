/**
 * Bestandsteil von `check-cartoon-zwilling.ts`: Kein ausgelieferter Cartoon hat einen Anime-Zwilling; der Umzug ist vollständig (`cartoons.json`, `titles.json`, `ohne-synchro.json`).
 * Liest `public/data` und gehört deshalb in `check:bestand`, nicht in `check:logic` (der Bestand liegt hinter neueren Rohdaten zurück;
 * PR-Ketten wurden daran rot, 12.10.2026). Die Einheitenprüfungen ohne Dateizugriff stehen in `check-cartoon-zwilling.ts`.
 */
import { readFileSync } from 'node:fs'
import type { Title } from '../shared/types.ts'
import { findeZwillinge, tmdbJeAnimeAus, ZWILLING_AUSNAHMEN } from './lib/cartoon-zwilling.ts'
import { cartoonUmzug, ladeAkVon } from './lib/ausgabe-kennung.ts'
import { umleiteKarte, umleiteListe } from '../web/src/lib/ak-umleiten.ts'
import { loadDubChecks, neinHandbelege } from './lib/dub-confirmed.ts'
import type { CartoonEintrag } from './lib/cartoons.ts'
import { readJson } from './lib/util.ts'
import { istFilmKennung } from '../shared/film-kennung.ts'
import { hatAufnahmeBeleg, ohneTote, SERIE_VON_HAND } from './lib/cartoon-aufnahme.ts'
import { meldeTitel, mitZurueckgestellten } from './lib/quarantaene.ts'
import { cartoonsAusRoh, fehlendeAnbieter } from './bau/cartoon-zu-anime.ts'
import { urteilJaJeWeg } from './bau/urteil-schliesst-luecken.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Zusicherung „keiner dieser Titel“, je betroffenem Titel mit Marke. */
function keiner(name: string, ids: number[], gefunden?: unknown): void {
  meldeTitel(ids, 'cartoon-zwilling', `verletzt: ${name}`)
  pruefe(name, ids.length === 0, gefunden)
}

const lies = <T>(pfad: string): T => JSON.parse(readFileSync(pfad, 'utf8')) as T

console.log('\nCartoon oder Anime (ausgelieferter Datensatz):')
{
  const cartoons = lies<Title[]>('public/data/cartoons.json')
  const anime = [...lies<Title[]>('public/data/titles.json'), ...lies<Title[]>('public/data/ohne-synchro.json')]
  const { zwillinge, unsicher } = findeZwillinge(cartoons, anime, tmdbJeAnimeAus(lies('data/tmdb-titles.json')))
  keiner('Kein ausgelieferter Cartoon hat einen Anime-Zwilling (AniList, aniSearch, MAL); gefunden = Cartoon- und Anime-Kennung', zwillinge.map((z) => z.cartoonId), zwillinge.map((z) => [z.cartoonId, z.zwilling]))
  const mitAnimeKennung = cartoons.filter((c) => c.malId || c.anisearchId || c.id > 0)
  keiner('Kein ausgelieferter Cartoon trägt eine AniList- (positive Kennung), MAL- oder aniSearch-Kennung (was dort als Anime geführt wird, ist kein Cartoon)', mitAnimeKennung.map((c) => c.id), mitAnimeKennung.map((c) => c.id))
  const offen = unsicher.filter((u) => !(u.cartoonId in ZWILLING_AUSNAHMEN))
  keiner('Jeder Cartoon mit gleichnamigem, aber unpassendem Anime-Eintrag steht begründet in ZWILLING_AUSNAHMEN', offen.map((u) => u.cartoonId), offen)
  pruefe('Jede Ausnahme nennt ihren Grund', Object.values(ZWILLING_AUSNAHMEN).every((g) => g.length > 20))
  const ids = new Set(cartoons.map((c) => c.id))
  pruefe('Jede Ausnahme gehört zu einem noch ausgelieferten Cartoon (sonst streichen)', Object.keys(ZWILLING_AUSNAHMEN).every((id) => ids.has(Number(id))), Object.keys(ZWILLING_AUSNAHMEN).filter((id) => !ids.has(Number(id))))

  const umzug = lies<[number, number][]>('data/cartoon-umzug.json')
  /* Ein zurückgestellter Anime (Titel-Quarantäne) fehlt mit Grund. */
  const anIds = mitZurueckgestellten(new Set(anime.map((a) => a.id)))
  /* Das Ziel ist ein Anime, der bleibende Cartoon eines doppelten oder der Film statt der Serie. Ein Cartoon darf fehlen, wenn TMDB ihn inzwischen selbst nicht mehr führt oder belegt. */
  const filmIds = new Set(readJson<Title[]>('public/data/animationsfilme.json', []).map((f) => f.id))
  const rohAlle = lies<Record<string, CartoonEintrag>>('data/cartoons.json')
  const westlichDa = (a: number) => ids.has(a) || filmIds.has(a)
  const zuRechtWeg = (a: number) => !istFilmKennung(a) && !(rohAlle[String(a)] && hatAufnahmeBeleg(rohAlle[String(a)]!))
  const zielDa = (a: number) => (a < 0 ? westlichDa(a) || zuRechtWeg(a) : anIds.has(a))
  pruefe('Umzug: jeder umgezogene Cartoon ist weg, sein Ziel wird ausgeliefert', umzug.every(([c, a]) => c < 0 && !westlichDa(c) && zielDa(a)), umzug.filter(([c, a]) => westlichDa(c) || !zielDa(a)))
  const doppelte = cartoons.filter((c) => c.id in SERIE_VON_HAND).map((c) => c.id)
  keiner('Kein doppelter Cartoon (SERIE_VON_HAND) wird noch ausgeliefert', doppelte, doppelte)
  pruefe('Umzug: eine Cartoon-Kennung steht nur einmal im Umzug', new Set(umzug.map(([c]) => c)).size === umzug.length)
  const { akVon } = ladeAkVon('data/kennungen.json')
  const paare = cartoonUmzug('data/kennungen.json', akVon)
  pruefe('Umzug: ak-umleitung.json führt jede alte Cartoon-Kennung auf die ak des Anime-Titels oder den bleibenden Cartoon', paare.length === umzug.length && paare.every(([c, ak], i) => c === umzug[i]![0] && ak === akVon(umzug[i]![1]) && (ak > 0 || umzug[i]![1] < 0)), paare)
  /* Projektziel 4: Die Anbieter des Cartoons (TMDB, Deutschland) bleiben am Zwilling erhalten, nur ohne Sprachangabe. */
  const roh = ohneTote(rohAlle)
  const nachId = new Map(anime.map((a) => [a.id, a]))
  const handNein = neinHandbelege(loadDubChecks())
  const ausRoh = new Map(cartoonsAusRoh(roh, readJson('data/justwatch-audio.json', {})).map((t) => [t.id, t]))
  const fehlend = umzug.flatMap(([c, a]) => (ausRoh.get(c) && nachId.get(a) ? fehlendeAnbieter(ausRoh.get(c)!, nachId.get(a)!, handNein).map((s) => [c, a, s.platform]) : []))
  keiner('Umzug: kein Anbieter des umgezogenen Cartoons fehlt am Anime-Titel', fehlend.map(([, a]) => a as number), fehlend)
  const gemessen = urteilJaJeWeg()
  const spracheErlaubt = (a: Title, t: Title['streams'][number]) => t.dub === undefined || (t.dub === true && gemessen.has(`${a.id}|${t.platform}`))
  const uebernahmeFalsch = (a: Title) => (a.streams ?? []).some((t) => t.herkunft === 'tmdb' && (!spracheErlaubt(a, t) || (a.streams ?? []).filter((s) => s.platform === t.platform).length !== 1))
  keiner('Umzug: ein übernommener Anbieter trägt nur eine gemessene Sprachangabe und steht am Titel nicht noch einmal', anime.filter(uebernahmeFalsch).map((a) => a.id))
  const belege = new Set(loadDubChecks().map((b) => b.anilistId))
  pruefe('Umzug: kein Handbeleg hängt noch an einem umgezogenen Cartoon (sonst auf den Anime-Titel umhängen)', umzug.every(([c]) => !belege.has(c)), umzug.filter(([c]) => belege.has(c)))
  const abbild = new Map(paare)
  const [alt, neu] = paare[0] ?? [-1, 1]
  pruefe('Umzug (Browser): Favoriten und Karten mit der Cartoon-Kennung ziehen auf den Anime, ohne Doppel', umleiteListe([alt, neu, 3], abbild).join() === `${neu},3` && umleiteKarte({ [alt]: '2026-10-01' }, abbild)[neu] === '2026-10-01')
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
