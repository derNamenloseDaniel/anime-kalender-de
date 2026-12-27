/**
 * Bestandsteil zu den Filmreihen: Zwei ausgelieferte Filme derselben TMDB-Reihe (`data/animationsfilme.json`, Feld `reihe`) haben eine gemeinsame Reihe,
 * stehen beide in `franchises.json`, und keine Nummer einer Filmreihe führt auf eine Kennung ohne Titel. Regel: `filmReihenFehler` (`lib/film-reihen.ts`).
 */
import type { Franchises, Title } from '../shared/types.ts'
import { FILM_DATEI, type FilmRoh } from './lib/animationsfilm-roh.ts'
import { filmReihenFehler } from './lib/film-reihen.ts'
import { meldeTitel } from './lib/quarantaene.ts'
import { readJson } from './lib/util.ts'

/** Untergrenze gegen einen stillen Ausfall (27.12.2026: 653 Filme in 233 Reihen); nie auf den Messwert des Tages ziehen. */
const MINDESTENS_FILME = 500

const lies = (datei: string): Title[] => readJson<Title[]>(`public/data/${datei}.json`, [])
const filme = lies('animationsfilme')
const bekannt = new Set([...filme, ...lies('titles'), ...lies('cartoons'), ...lies('ohne-synchro')].map((t) => t.id))
const funde = filmReihenFehler(filme, readJson<Record<string, FilmRoh>>(FILM_DATEI, {}), readJson<Franchises>('public/data/franchises.json', {}), bekannt)
const fehler = funde.map((f) => f.text)
const mitReihe = filme.filter((t) => t.franchiseId !== undefined).length
if (mitReihe < MINDESTENS_FILME) fehler.push(`Nur ${mitReihe} Filme mit Reihe, erwartet mindestens ${MINDESTENS_FILME}`)

meldeTitel(funde.map((f) => f.id), 'film-reihen', 'Filmreihe unvollständig oder Nummer ohne Titel')
for (const f of fehler.slice(0, 20)) console.error(`  ✖ ${f}`)
if (!fehler.length) console.log(`  ✓ ${mitReihe} westliche Filme mit Reihe, jede TMDB-Reihe zusammen, keine Nummer ohne Titel`)
console.log(`VERSTÖSSE: ${fehler.length}`)
process.exit(fehler.length ? 1 : 0)
