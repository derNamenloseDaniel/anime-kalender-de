/**
 * Bestandsteil zu den westlichen Animationsfilmen (`data/animationsfilme.json`): kein Film teilt eine Kennung mit Serien oder Anime,
 * und kein bekannter Film in Deutschland (ab 1000 Stimmen, mit Anbieter) fällt durch die Aufnahme-Regel.
 */
import { readJson } from './lib/util.ts'
import { meldeTitel } from './lib/quarantaene.ts'
import { ohneTote } from './lib/cartoon-aufnahme.ts'
import type { CartoonEintrag } from './lib/cartoons.ts'
import { hatDeutschenAnbieter, verworfenWeil } from './lib/animationsfilm.ts'
import { animeFilmIndex } from './lib/animationsfilm-zwilling.ts'
import { FILM_DATEI, type FilmRoh } from './lib/animationsfilm-roh.ts'
import { filmKennung, istFilmKennung } from '../shared/film-kennung.ts'
import { todayIso } from '../shared/time.ts'
import type { Title } from '../shared/types.ts'

/** So viele Stimmen machen einen Film zum bekannten. */
const BELIEBT_AB = 1000

const roh = readJson<Record<string, FilmRoh>>(FILM_DATEI, {})
const filme = Object.entries(roh)
const serien = new Set(Object.keys(ohneTote(readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {}))))
const titel = [...readJson<Title[]>('public/data/titles.json', []), ...readJson<Title[]>('public/data/ohne-synchro.json', [])]
const anime = animeFilmIndex(titel, readJson('data/tmdb-titles.json', {}))

const fehler: string[] = []
const betroffen: number[] = []
if (!filme.length) fehler.push(`${FILM_DATEI} ist leer`)
for (const [k, f] of filme) {
  if (!istFilmKennung(f.id) || f.id !== filmKennung(f.tmdbId) || k !== String(f.id)) fehler.push(`Kennung ${k} passt nicht zu Film ${f.tmdbId}`)
  if (serien.has(k)) fehler.push(`Kennung ${k} trägt auch eine Serie`)
}
if (titel.some((t) => istFilmKennung(t.id))) fehler.push('Ein Titel des Anime-Bestands trägt eine Film-Kennung')

/* Kurzfilme unter der Stimmengrenze und Japanisches sind keine Lücke; alles andere Bekannte mit deutschem Anbieter muss Titel sein. */
const heute = todayIso()
for (const [, f] of filme) {
  if ((f.stimmen ?? 0) < BELIEBT_AB || !hatDeutschenAnbieter(f)) continue
  const grund = verworfenWeil(f, anime, heute)
  if (!grund || grund === 'anime' || grund === 'japanisch') continue
  betroffen.push(f.id)
  fehler.push(`Beliebter Film ohne Eintrag: ${f.titleDe ?? f.titleOrig} (${f.tmdbId}, ${grund})`)
}

meldeTitel(betroffen, 'animationsfilm', 'beliebter Film ohne Eintrag')
if (fehler.length) {
  for (const f of fehler.slice(0, 20)) console.error(`  ✖ ${f}`)
  console.log(`VERSTÖSSE: ${fehler.length}`)
  process.exit(1)
}
console.log(`  ✓ ${filme.length} Filme im Rohbestand, Kennungen eindeutig, kein beliebter Film verworfen`)
console.log('VERSTÖSSE: 0')
