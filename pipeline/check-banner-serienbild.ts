/**
 * Serienbild nur, wenn die TMDB-Serie genau diesen Titel umfasst (`bau/banner-serienbild.ts`, `bannerNachRegel`): Anlass JoJo 2012
 * (AniList 14719, live /t/6041/) trug das Hintergrundbild von Steel Ball Run (27.11.2026). Erst die reine Regel, dann der Bau-Leser und die Bauschleife
 * an einer Kulisse (`AK_ROOT`) statt an den Bestandsdaten. Aufruf: `npx tsx pipeline/check-banner-serienbild.ts` (`check:logic`).
 */
import { geteilteSerien, nurStaffelDerReihe, ohneTmdbTreffer, serienbildFremd, type SerienFolgen, type SerienZuordnung } from './bau/banner-serienbild.ts'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const staffeln = (...folgenJe: number[]) => folgenJe.flatMap((n, i) => Array.from({ length: n }, () => ({ s: i + 1 })))
const zuordnung: SerienZuordnung = { 1: { tmdbId: 10, kind: 'tv' }, 2: { tmdbId: 20, kind: 'tv' }, 3: { tmdbId: 20, kind: 'tv' }, 4: { tmdbId: 40, kind: 'movie' }, 5: { tmdbId: 50, kind: 'tv' }, 6: null }
const folgen: SerienFolgen = { 1: { tmdbId: 10, folgen: [{ s: 0 }, ...staffeln(26, 48)] }, 5: { tmdbId: 50, folgen: [{ s: 0 }, { s: 0 }, ...staffeln(12)] } }
const geteilt = geteilteSerien(zuordnung)
const fremd = (id: number, episodes?: number, f: SerienFolgen = folgen) => serienbildFremd({ id, episodes }, zuordnung, f, geteilt)

console.log('Regel')
pruefe('geteilte Serie: nur TV-Kennungen mit mehr als einem Titel', [...geteilt].join() === '20', [...geteilt])
pruefe('Serie mit zwei Staffeln, Titel nur die erste: fremd', fremd(1, 26))
pruefe('Titel umfasst alle regulären Folgen: eigen', !fremd(1, 74))
pruefe('Folgenzahl unbekannt: kein Urteil aus den Staffeln', !fremd(1, undefined))
pruefe('zwei Titel auf derselben Serie: fremd, auch ohne Folgen', fremd(2, 12) && fremd(3, 12))
pruefe('Film: nie fremd', !fremd(4, 1))
pruefe('Specials (Staffel 0) zählen nicht als zweite Staffel', !fremd(5, 12))
pruefe('ohne Zuordnung: eigen', !fremd(6, 12) && !fremd(7, 12))
pruefe('Folgen einer anderen TMDB-Kennung zählen nicht', !fremd(1, 26, { 1: { tmdbId: 99, folgen: staffeln(26, 48) } }))

/* Reihe 1: Serie bei Titel 1, Teil 11 mit Staffelplakat, Teil 12 ohne Plakat · Reihe 4: Serie ist ein Film · Titel 13: Plakat, aber keine Reihenserie */
const reihenTitel = [{ id: 1 }, { id: 11, franchiseId: 1 }, { id: 12, franchiseId: 1 }, { id: 4 }, { id: 41, franchiseId: 4 }, { id: 13 }]
const plakate: Record<number, { p?: string } | null> = { 11: { p: '/s11.jpg' }, 12: null, 41: { p: '/s41.jpg' }, 13: { p: '/s13.jpg' } }
const nurStaffel = nurStaffelDerReihe(reihenTitel, zuordnung, (id) => plakate[id])
pruefe('nur Staffel der Reihe: Teil ohne eigene Kennung mit Plakat der Reihenserie zählt dazu', nurStaffel.has(11), [...nurStaffel])
pruefe('nur Staffel der Reihe: Teil ohne Plakat bleibt draußen (kein Beleg einer Staffel)', !nurStaffel.has(12))
pruefe('nur Staffel der Reihe: Film als Reihenwerk zählt nicht (Filme haben keine Staffeln)', !nurStaffel.has(41))
pruefe('nur Staffel der Reihe: eigene Kennung und Titel ohne Reihenserie bleiben draußen', !nurStaffel.has(1) && !nurStaffel.has(13))

/* Ohne Treffer: 1 und 2 `miss` ohne Vermerk, Plakatsuche leer (2 mit Grund „kein Treffer“) → Beleg · Gegenfälle: 3 `suchfehler`, 4 und 5 Grund „unsicher“ bzw. „kein Plakat“, 6 Plakat nie gesucht,
   7 eigene Kennung, 8 TMDB-Cover (Kennung verworfen), 9 ohne Eintrag, 10 Eintrag ohne Kennung und ohne `miss` */
const anilistCover = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx.jpg'
const ohneTitel = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((id) => ({ id, coverImage: id === 8 ? 'https://image.tmdb.org/t/p/w500/x.jpg' : anilistCover }))
const ohneZuordnung: SerienZuordnung = { 1: { miss: true }, 2: { miss: true }, 3: { miss: true, suchfehler: true }, 4: { miss: true }, 5: { miss: true }, 6: { miss: true }, 7: { miss: true, tmdbId: 7 }, 8: { miss: true }, 10: {} }
const ohneGrund = { 2: { grund: 'kein Treffer' }, 4: { grund: 'unsicher' }, 5: { grund: 'kein Plakat' } }
const ohnePlakat = (id: number) => (id === 6 ? undefined : null)
const ohneTreffer = ohneTmdbTreffer(ohneTitel, ohneZuordnung, ohnePlakat, ohneGrund)
pruefe('ohne Treffer: `miss` ohne Vermerk und leere Plakatsuche zählen, mit und ohne Grund „kein Treffer“', ohneTreffer.has(1) && ohneTreffer.has(2), [...ohneTreffer])
pruefe('ohne Treffer: gescheiterter Abruf (`suchfehler`) ist kein Beleg', !ohneTreffer.has(3))
pruefe('ohne Treffer: Grund „unsicher“ und „kein Plakat“ (TMDB kennt ein Werk) bleiben draußen', !ohneTreffer.has(4) && !ohneTreffer.has(5))
pruefe('ohne Treffer: Plakat nie gesucht, eigene Kennung, TMDB-Cover, fehlender und leerer Eintrag bleiben draußen', !ohneTreffer.has(6) && !ohneTreffer.has(7) && !ohneTreffer.has(8) && !ohneTreffer.has(9) && !ohneTreffer.has(10))
pruefe('ohne Treffer: genau die Titel 1 und 2', [...ohneTreffer].join() === '1,2', [...ohneTreffer])

console.log('Bau-Leser und Bauschleife an einer Kulisse (AK_ROOT, keine Bestandsdaten)')
const AL = 'https://s4.anilist.co/file/anilistcdn/media/anime/banner/14719-m7Hv2AxcNNjM.jpg'
const kulisse = mkdtempSync(join(tmpdir(), 'banner-serienbild-'))
const schreibe = (datei: string, inhalt: unknown): void => {
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  writeFileSync(join(kulisse, 'data', datei), JSON.stringify(inhalt))
}
const bild = (p: string) => ({ p, w: 1280, h: 720 })
/* 14719: eine TMDB-Serie mit 2 Staffeln (26 + 48), Titel nur die erste · 384/395: teilen eine Serie · 1: Serie = Titel · 8: fremd, AniList ohne Banner · 9: TMDB ohne Banner */
schreibe('tmdb-banner.json', { 14719: bild('/jojo.jpg'), 384: bild('/gantz.jpg'), 395: bild('/gantz.jpg'), 1: bild('/bebop.jpg'), 8: bild('/acht.jpg'), 501: bild('/gleich.jpg'), 502: bild('/gleich.jpg') })
schreibe('tmdb-titles.json', { 14719: { tmdbId: 10, kind: 'tv' }, 384: { tmdbId: 20, kind: 'tv' }, 395: { tmdbId: 20, kind: 'tv' }, 1: { tmdbId: 50, kind: 'tv' }, 8: { tmdbId: 30, kind: 'tv' }, 501: { tmdbId: 61, kind: 'tv' }, 502: { tmdbId: 62, kind: 'tv' } })
schreibe('tmdb-folgen.json', { 14719: { tmdbId: 10, folgen: staffeln(26, 48) }, 1: { tmdbId: 50, folgen: staffeln(26) }, 8: { tmdbId: 30, folgen: staffeln(12, 12) } })
writeFileSync(join(kulisse, 'data', 'kino-ankuendigungen.yaml'), '[]\n') // Der Import des Bauschritts liest sie beim Laden
process.env.AK_ROOT = kulisse
const { bannerEntscheidung, bannerNachRegel, mitProduktFeldern, setzeProduktFelder } = await import('./bau/produkt-regel.ts')
const tmdb = (p: string) => `https://image.tmdb.org/t/p/w1280${p}`

pruefe('JoJo 2012: eigenes AniList-Banner statt Serienbild', bannerNachRegel(14719, AL, 26) === AL, bannerNachRegel(14719, AL, 26))
pruefe('JoJo 2012 ohne AniList-Banner: Serienbild bleibt, gezählt als „fremd-bleibt“', bannerEntscheidung(14719, undefined, 26).art === 'fremd-bleibt' && bannerEntscheidung(14719, undefined, 26).bild === tmdb('/jojo.jpg'))
pruefe('Gantz (384, 395) teilen eine TMDB-Serie: beide AniList', bannerNachRegel(384, 'a', 13) === 'a' && bannerNachRegel(395, 'b', 13) === 'b')
pruefe('Cowboy Bebop (1): Serie = Titel, TMDB bleibt', bannerEntscheidung(1, 'a', 26).art === 'tmdb' && bannerNachRegel(1, 'a', 26) === tmdb('/bebop.jpg'))
pruefe('TMDB ohne Banner: AniList bleibt (Übergang)', bannerEntscheidung(9, 'a', 12).art === 'anilist-luecke' && bannerNachRegel(9, 'a', 12) === 'a')

/* Die Schleife des Baus reicht die Folgenzahl durch: Fremdheit nur über `episodes` (JoJo: kein zweiter Titel auf der Serie). */
const lauf = (t: object) => mitProduktFeldern({ ...t } as Title, undefined).bannerImage
pruefe('Bauschleife (mitProduktFeldern): Fremdheit nur über die Folgenzahl des Titels', lauf({ id: 14719, episodes: 26, bannerImage: AL }) === AL, lauf({ id: 14719, episodes: 26, bannerImage: AL }))
pruefe('Bauschleife: gleicher Titel ohne Folgenzahl behält das Serienbild (kein Urteil ohne Zahl)', lauf({ id: 14719, bannerImage: AL }) === tmdb('/jojo.jpg'))
const titel = new Map<number, Title>([14719, 8, 1, 9].map((id) => [id, { id, episodes: id === 14719 ? 26 : 12, bannerImage: id === 8 ? undefined : AL } as Title]))
setzeProduktFelder(titel)
pruefe('setzeProduktFelder: JoJo AniList, Titel 8 Serienbild, Bebop TMDB, Titel 9 AniList', titel.get(14719)?.bannerImage === AL && titel.get(8)?.bannerImage === tmdb('/acht.jpg') && titel.get(1)?.bannerImage === tmdb('/bebop.jpg') && titel.get(9)?.bannerImage === AL)
/* Ein Serienbild, das zwei Staffeln derselben Reihe teilen (384/395 auf einer TMDB-Serie, kein AniList-Banner), gehört keiner: kein Banner (Daniel, 20.12.2026). Unterteile derselben Staffel behalten es. */
const gantz = (staffelB: number) => new Map<number, Title>([[384, 1], [395, staffelB]].map(([id, s]) => [id!, { id, format: 'TV', franchiseId: 384, titleEn: `Gantz ${id}`, jpYear: 2004 + id!, episodes: 13, staffelQuelle: s } as unknown as Title]))
const zweiStaffeln = gantz(2)
setzeProduktFelder(zweiStaffeln)
pruefe('setzeProduktFelder: Serienbild über zwei Staffeln fällt weg', zweiStaffeln.get(384)?.bannerImage === undefined && zweiStaffeln.get(395)?.bannerImage === undefined, [...zweiStaffeln.values()].map((t) => t.bannerImage))
const zweiTeile = gantz(1)
setzeProduktFelder(zweiTeile)
pruefe('setzeProduktFelder: Serienbild über zwei Teile derselben Staffel bleibt', zweiTeile.get(384)?.bannerImage === tmdb('/gantz.jpg') && zweiTeile.get(395)?.bannerImage === tmdb('/gantz.jpg'), [...zweiTeile.values()].map((t) => t.bannerImage))
/* Zwei Staffeln mit verschiedenen TMDB-Serien, aber demselben Bilddatei-Namen (nicht „fremd“): AniList-Banner je Staffel, ohne AniList keins. */
const gleichBild = (anilist501: string | undefined, anilist502: string | undefined) => new Map<number, Title>([[501, 1, anilist501], [502, 2, anilist502]].map(([id, s, al]) => [id as number, { id, format: 'TV', franchiseId: 501, titleEn: `Gleich ${id}`, jpYear: 2000 + (id as number), episodes: 12, staffelQuelle: s, bannerImage: al } as unknown as Title]))
const mitAnilist = gleichBild('https://s4.anilist.co/a.jpg', 'https://s4.anilist.co/b.jpg')
setzeProduktFelder(mitAnilist)
pruefe('setzeProduktFelder: Bild zweier Staffeln gleich: jede Staffel ihr AniList-Banner', mitAnilist.get(501)?.bannerImage === 'https://s4.anilist.co/a.jpg' && mitAnilist.get(502)?.bannerImage === 'https://s4.anilist.co/b.jpg', [...mitAnilist.values()].map((t) => t.bannerImage))
const ohneAnilist = gleichBild(undefined, undefined)
setzeProduktFelder(ohneAnilist)
pruefe('setzeProduktFelder: Bild zweier Staffeln gleich, kein AniList: keins', ohneAnilist.get(501)?.bannerImage === undefined && ohneAnilist.get(502)?.bannerImage === undefined, [...ohneAnilist.values()].map((t) => t.bannerImage))
rmSync(kulisse, { recursive: true, force: true })

if (fehler) {
  console.error(`\n✖ ${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Serienbild nur für den Titel, den die TMDB-Serie ganz umfasst')
