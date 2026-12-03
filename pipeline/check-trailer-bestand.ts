/**
 * Bestandsprüfung zu `lib/trailer-ablehnung.ts`: Der gesammelte Trailerbestand enthält kein Review, keine Reaktion, keinen ganzen Film
 * und kein Video, das an Titeln verschiedener Werke hängt (`lib/trailer-werk.ts`).
 * Liest den gebauten Bestand (Animenamen aus public/data/titles.json), darum in check:bestand statt check:logic.
 * `--trailer=<Datei>` und `--titles=<Datei>` ersetzen die beiden Dateien, nur für den Prozesstest `tools/trailer-bestand.test.mjs`.
 */
import { meldeVerletzte } from './lib/quarantaene.ts'
import { animeNamen, entferneAbgelehnte } from './lib/trailer-ablehnung.ts'
import { ladeTrailerSperre } from './lib/trailer-hand.ts'
import { videosMitFremdemWerk, type WerkTitel } from './lib/trailer-werk.ts'
import { readJson } from './lib/util.ts'

const argument = (name: string, standard: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? standard

const echt = readJson<Record<string, { video: string; titel: string }>>(argument('trailer', 'data/trailer.json'), {})
const titles = new Map(readJson<WerkTitel[]>(argument('titles', 'public/data/titles.json'), []).map((t) => [String(t.id), t]))
const tmdbNamen = readJson<Record<string, { nameDe?: string }>>('data/tmdb-titles.json', {})
const uebrig = entferneAbgelehnte({ ...echt }, (id) => animeNamen(titles.get(id) ?? {}, tmdbNamen[id]?.nameDe), ladeTrailerSperre())
/* Marke je Titel: der Bau stellt ihn zurück, statt dass ein einzelnes Review den ganzen Bestandsbau sperrt. */
meldeVerletzte(uebrig.map((e) => ({ ...e, id: Number(e.id) })), 'trailer-bestand', 'Trailer ist kein Trailer (Review, Reaktion, ganzer Film)', () => true)
for (const e of uebrig) console.error(`  ✖ data/trailer.json enthält Nicht-Trailer: ${e.id} ${e.grund} ${e.titel}`)
/* Ein Video an Titeln verschiedener Werke: welcher Titel falsch ist, sagt die Prüfung nicht, darum bekommen alle Titel des Videos die Marke. */
const fremd = videosMitFremdemWerk(echt, new Map([...titles].map(([id, t]) => [id, { ...t, tmdbName: tmdbNamen[id]?.nameDe }])))
meldeVerletzte(fremd.flatMap((f) => f.ids.map((id) => ({ id }))), 'trailer-bestand', 'Trailer hängt an Titeln verschiedener Werke', () => true)
for (const f of fremd) console.error(`  ✖ data/trailer.json: Video ${f.video} hängt an Titeln verschiedener Werke: ${f.ids.join(', ')}`)
const verstoesse = uebrig.length + fremd.length
console.log(`Trailerbestand: ${Object.keys(echt).length} Einträge, ${uebrig.length} Nicht-Trailer, ${fremd.length} Videos an verschiedenen Werken`)
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
