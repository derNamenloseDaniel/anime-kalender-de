/**
 * Prozesstest zu pipeline/check-trailer-bestand.ts: Der Wächter ist rot (Exit 1, `VERSTÖSSE: 1`), wenn der Trailerbestand ein Review enthält,
 * und grün (Exit 0, `VERSTÖSSE: 0`) bei sauberem Bestand. Eigene Fixtures in einem Temp-Ordner, kein Lesen des echten Bestands.
 * Aufruf: node tools/trailer-bestand.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const wurzel = mkdtempSync(join(tmpdir(), 'trailer-bestand-'))
const schreibe = (name, inhalt) => {
  const pfad = join(wurzel, name)
  writeFileSync(pfad, JSON.stringify(inhalt))
  return pfad
}

const STANDARD_TITEL = [{ id: 7, titleEn: 'Call of the Night' }, { id: 8, titleEn: 'Ranking of Kings' }]

function lauf(trailer, titel = STANDARD_TITEL) {
  const r = spawnSync(
    process.execPath,
    [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-trailer-bestand.ts'), `--trailer=${schreibe('trailer.json', trailer)}`, `--titles=${schreibe('titles.json', titel)}`],
    { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 120_000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
}

try {
  const review = lauf({ 7: { video: 'abcdefghijk', titel: 'CALL OF THE NIGHT | Der beste Anime der Sommer-Season 2022 | Anime Review' } })
  assert.equal(review.status, 1, review.ausgabe)
  assert.match(review.ausgabe, /^VERSTÖSSE: 1$/m)
  assert.match(review.ausgabe, /7 review/)

  const sauber = lauf({ 7: { video: 'abcdefghijk', titel: 'CALL OF THE NIGHT | Offizieller Trailer' }, 8: { video: 'bcdefghijkl', titel: 'Ranking of Kings | Offizieller Trailer' } })
  assert.equal(sauber.status, 0, sauber.ausgabe)
  assert.match(sauber.ausgabe, /^VERSTÖSSE: 0$/m)

  const leer = lauf({})
  assert.equal(leer.status, 0, leer.ausgabe)
  assert.match(leer.ausgabe, /^VERSTÖSSE: 0$/m)
  /* Kotobuki-Fall: ein Video an Titeln verschiedener Werke. Der Videotitel nennt keinen der Namen, also greift kein Ablehnungsgrund: nur die Werk-Prüfung sieht es. */
  const kotobuki = { video: 'VZnUZ5GYk2w', titel: 'TRAILER - The Magnificent Kotobuki - Deutsch (Gerb Dub)' }
  const zweiFilme = [{ id: 21, format: 'MOVIE', franchiseId: 21, titleEn: 'Labyrinth' }, { id: 22, format: 'MOVIE', franchiseId: 22, titleEn: 'The Little Anglers' }]
  const fremd = lauf({ 21: kotobuki, 22: kotobuki }, zweiFilme)
  assert.equal(fremd.status, 1, fremd.ausgabe)
  assert.match(fremd.ausgabe, /^VERSTÖSSE: 1$/m)
  assert.match(fremd.ausgabe, /Video VZnUZ5GYk2w hängt an Titeln verschiedener Werke: 21, 22/)
  assert.match(fremd.ausgabe, /^QUARANTAENE \{"titleId":21,"pruefung":"trailer-bestand"/m)
  assert.match(fremd.ausgabe, /^QUARANTAENE \{"titleId":22,"pruefung":"trailer-bestand"/m)

  /* Gegenfälle: zwei Teile derselben Reihe (gleiche franchiseId; verschiedene franchiseId bei gleichem Anfangswort) teilen ein Video zu Recht. */
  const teil = { video: 'gFuNXUCG4Bs', titel: 'Digimon - Der Film | Offizieller Trailer' }
  const gleicheReihe = lauf({ 31: teil, 32: teil }, [{ id: 31, franchiseId: 552, titleEn: 'Digimon: Our War Game' }, { id: 32, franchiseId: 552, titleEn: 'Digimon: Hurricane Touchdown' }])
  assert.equal(gleicheReihe.status, 0, gleicheReihe.ausgabe)
  const lupin = { video: 'b2Bv07zduZ0', titel: 'Lupin the IIIrd | Offizieller Trailer' }
  const gleichesWort = lauf({ 41: lupin, 42: lupin }, [{ id: 41, franchiseId: 1412, titleEn: 'Lupin the IIIrd: Jigens Gravestone' }, { id: 42, franchiseId: 97619, titleDe: 'Lupin III.: Fujiko Mines Lüge' }])
  assert.equal(gleichesWort.status, 0, gleichesWort.ausgabe)
  assert.match(gleichesWort.ausgabe, /^VERSTÖSSE: 0$/m)

  /* Grenzen der Verwandtschaft: je Fall entscheidet genau eine Bedingung. */
  const video = (id) => ({ video: `v${id}`, titel: 'Offizieller Trailer' })
  const gleichesVideo = (a, b, titel) => lauf({ [a]: video(0), [b]: video(0) }, titel)
  const rot = (r, was) => {
    assert.equal(r.status, 1, `${was}: ${r.ausgabe}`)
    assert.match(r.ausgabe, /^VERSTÖSSE: 1$/m, was)
  }
  const gruen = (r, was) => assert.equal(r.status, 0, `${was}: ${r.ausgabe}`)
  /* ohne franchiseId (beide undefined) sind zwei fremde Titel nicht dieselbe Reihe */
  rot(gleichesVideo(71, 72, [{ id: 71, titleEn: 'Eclipse Saga' }, { id: 72, titleEn: 'Another Story' }]), 'ohne franchiseId')
  rot(gleichesVideo(73, 74, [{ id: 73, titleEn: 'Mirror Lake' }, { id: 74, titleDe: 'Wolkenmeer' }]), 'ohne franchiseId, zweites Paar')
  /* gleiche franchiseId trägt allein, auch ohne gemeinsames Wort */
  gruen(gleichesVideo(75, 76, [{ id: 75, franchiseId: 7, titleEn: 'Eclipse Saga' }, { id: 76, franchiseId: 7, titleEn: 'Another Story' }]), 'gleiche franchiseId')
  gruen(gleichesVideo(77, 78, [{ id: 77, franchiseId: 8, titleEn: 'Mirror Lake' }, { id: 78, franchiseId: 8, titleDe: 'Wolkenmeer' }]), 'gleiche franchiseId, zweites Paar')
  /* nur das erste längere Wort zählt; ein kurzes Anfangswort (Artikel) wird übersprungen */
  rot(gleichesVideo(79, 80, [{ id: 79, franchiseId: 79, titleEn: 'Sword Quest' }, { id: 80, franchiseId: 80, titleEn: 'Magic Quest' }]), 'zweites Wort gleich')
  gruen(gleichesVideo(81, 82, [{ id: 81, franchiseId: 81, titleEn: 'The Garden of Sinners' }, { id: 82, franchiseId: 82, titleEn: 'A Garden Chapter' }]), 'Artikel übersprungen')
  /* ein Wort unter fünf Buchstaben ist kein Werk, genau fünf schon */
  rot(gleichesVideo(83, 84, [{ id: 83, franchiseId: 83, titleEn: 'Tayo Mission' }, { id: 84, franchiseId: 84, titleEn: 'Tayo Abenteuer' }]), 'vier Buchstaben')
  gruen(gleichesVideo(85, 86, [{ id: 85, franchiseId: 85, titleEn: 'Lupin Rising' }, { id: 86, franchiseId: 86, titleEn: 'Lupin Falling' }]), 'fünf Buchstaben')
  /* verwandt über jede Schreibweise: deutscher Name, Romaji, TMDB-Name (aus data/tmdb-titles.json der Wegwerf-Wurzel) */
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'data', 'tmdb-titles.json'), JSON.stringify({ 94: { nameDe: 'Silberstern Chronik' }, 95: { nameDe: 'Silberstern Legende' } }))
  gruen(gleichesVideo(94, 95, [{ id: 94, franchiseId: 94, titleEn: 'Alpha' }, { id: 95, franchiseId: 95, titleEn: 'Omega' }]), 'TMDB-Name')
  rot(gleichesVideo(96, 97, [{ id: 96, franchiseId: 96, titleEn: 'Alpha' }, { id: 97, franchiseId: 97, titleEn: 'Omega' }]), 'TMDB-Name fehlt für diese Kennungen')
  gruen(gleichesVideo(87, 88, [{ id: 87, franchiseId: 87, titleEn: 'Moonlight Tale' }, { id: 88, franchiseId: 88, titleDe: 'Moonlight Märchen' }]), 'deutscher Name')
  gruen(gleichesVideo(89, 90, [{ id: 89, franchiseId: 89, titleRomaji: 'Tsukiyo Monogatari' }, { id: 90, franchiseId: 90, titleRomaji: 'Tsukiyo Densetsu' }]), 'Romaji-Name')
  /* Verwandtschaft ist transitiv: A–B über „Gundam“, B–C über „Zeitgeist“, A und C teilen nichts; Reihenfolge der Kennungen A, C, B */
  const drei = [
    { id: 91, franchiseId: 91, titleEn: 'Gundam Origin' },
    { id: 92, franchiseId: 92, titleEn: 'Zeitgeist Nacht' },
    { id: 93, franchiseId: 93, titleEn: 'Gundam Zeta', titleDe: 'Zeitgeist Reise' },
  ]
  gruen(lauf({ 91: video(0), 92: video(0), 93: video(0) }, drei), 'transitiv')
  rot(lauf({ 91: video(0), 92: video(0) }, drei), 'A und C allein')
  /* Kennungen A, B, C: C ist nur mit A verwandt, die Gruppe [B, A] muss A weiter kennen und reicht ein Mitglied */
  const kette = [
    { id: 101, franchiseId: 101, titleEn: 'Gundam Origin', titleDe: 'Zeitgeist Reise' },
    { id: 102, franchiseId: 102, titleEn: 'Gundam Zeta' },
    { id: 103, franchiseId: 103, titleEn: 'Zeitgeist Nacht' },
  ]
  gruen(lauf({ 101: video(0), 102: video(0), 103: video(0) }, kette), 'Kette über das erste Mitglied')
  rot(lauf({ 102: video(0), 103: video(0) }, kette), 'B und C allein')

  /* Ein Titel, den titles.json nicht kennt (Cartoon-Bestand), urteilt nicht mit: Spycies- und Rohirrim-Fall. */
  const unbekannt = lauf({ 51: kotobuki, 98: kotobuki, 99: kotobuki }, [{ id: 51, franchiseId: 51, titleEn: 'Spycies' }])
  assert.equal(unbekannt.status, 0, unbekannt.ausgabe)

  /* Zweite Gruppe rot, neben einer grünen: gezählt wird je Video, die grüne Gruppe bleibt ohne Marke. */
  const zwei = lauf({ 21: kotobuki, 22: kotobuki, 31: teil, 32: teil, 61: lupin, 62: lupin }, [
    ...zweiFilme,
    { id: 31, franchiseId: 552, titleEn: 'Digimon: Our War Game' },
    { id: 32, franchiseId: 552, titleEn: 'Digimon: Hurricane Touchdown' },
    { id: 61, franchiseId: 61, titleEn: 'Sinbad' },
    { id: 62, franchiseId: 62, titleDe: 'Das Himmelsbuch' },
  ])
  assert.equal(zwei.status, 1, zwei.ausgabe)
  assert.match(zwei.ausgabe, /^VERSTÖSSE: 2$/m)
  assert.doesNotMatch(zwei.ausgabe, /"titleId":3[12]/)

  console.log('trailer-bestand.test: grün')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
