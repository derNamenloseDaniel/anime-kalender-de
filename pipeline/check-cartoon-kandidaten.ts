/**
 * Zusicherung zu `lib/cartoon-kandidaten.ts` (25.12.2026): „Miraculous Stellar Force“ (TMDB 293357, französisch, in Produktion, ohne
 * Startdatum, IMDb tt37230918) und alle anderen Animationsserien, die nicht japanisch, chinesisch oder koreanisch sind, werden erfragt.
 * Die Attrappe wertet die `discover`-Parameter aus, wie TMDB es tut; der Treffer 293357 trägt die am 25.12.2026 gemessenen Felder.
 */
import { kandidatenLaeufe, mitDatumslosen, sammleKandidaten, zaehleGruende, type DiscoverSeite } from './lib/cartoon-kandidaten.ts'
import { alsTitel } from './lib/cartoons.ts'
import { ergaenzeCartoonJoyn } from './bau/cartoon-joyn.ts'
import { istOhneBelegteSynchro } from '../web/src/lib/titel-sortierung.ts'
import { hatAufnahmeBeleg, ohneDoppelteAnkuendigung } from './lib/cartoon-aufnahme.ts'
import { braucheNamen, istLateinlos } from './lib/cartoon-namen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}`)
}

const HEUTE = '2026-12-25'
type Serie = { id: number; original_language: string; first_air_date?: string; de?: string; status?: number }
const SERIEN: Serie[] = [
  { id: 293357, original_language: 'fr', first_air_date: '', status: 2 },
  { id: 456, original_language: 'en', first_air_date: '1989-12-17', de: 'flatrate', status: 0 },
  { id: 2, original_language: 'ru', first_air_date: '2009-01-07', de: 'free' },
  { id: 3, original_language: 'de', first_air_date: '2007-03-03', de: 'ads' },
  { id: 4, original_language: 'ja', first_air_date: '2010-01-01', de: 'flatrate' },
  { id: 5, original_language: 'ko', first_air_date: '2011-01-01', de: 'rent' },
  { id: 6, original_language: 'es', first_air_date: '2027-04-01' },
  { id: 7, original_language: 'zh', first_air_date: '', status: 1 },
  { id: 8, original_language: 'en', first_air_date: '2010-05-05', status: 2 },
  { id: 9, original_language: 'hi', first_air_date: '2027-01-01' },
  { id: 10, original_language: 'en', first_air_date: '', status: 1 },
]

function attrappe(basis: string): DiscoverSeite {
  const p = new URLSearchParams(basis)
  const treffer = SERIEN.filter((s) => {
    const sprache = p.get('with_original_language')
    if (sprache && !sprache.split('|').includes(s.original_language)) return false
    const ab = p.get('first_air_date.gte')
    if (ab && !(s.first_air_date && s.first_air_date >= ab)) return false
    if (p.get('watch_region') && !p.get('with_watch_monetization_types')!.split('|').includes(s.de ?? '')) return false
    const status = p.get('with_status')
    return !status || status.split('|').includes(String(s.status))
  })
  return { results: treffer, total_pages: 1 }
}

console.log('Cartoon-Kandidaten:')
const verworfen = new Map<number, string>()
const ids = new Set(await sammleKandidaten(kandidatenLaeufe(HEUTE), async (basis) => attrappe(basis), () => {}, verworfen))
pruefe('293357 (französisch, in Produktion, ohne Datum) ist Kandidat', ids.has(293357))
pruefe('Vor 2000 gestartet (Die Simpsons, TMDB 456) ist Kandidat', ids.has(456))
pruefe('Kostenlos verfügbar, russisch: Kandidat', ids.has(2))
pruefe('Mit Werbung verfügbar, deutsch: Kandidat', ids.has(3))
pruefe('Angekündigt mit Datum, spanisch: Kandidat', ids.has(6))
pruefe('Geplant ohne Datum, englisch: Kandidat', ids.has(10))
pruefe('Japanisch und koreanisch bleiben beim Anime-Weg', !ids.has(4) && !ids.has(5))
pruefe('Chinesisch geplant ohne Datum: nicht über diesen Weg', !ids.has(7))
pruefe('Alte Serie mit Produktionsstatus, nicht in Deutschland: nicht als angekündigt', !ids.has(8))
pruefe('Angekündigt in einer Sprache ohne übliche deutsche Fassung: nicht', !ids.has(9))
pruefe('Jeder Verworfene trägt einen Grund', [4, 5, 7, 8, 9].every((id) => verworfen.has(id)))
pruefe('Ein Kandidat steht nicht unter den Verworfenen', [...ids].every((id) => !verworfen.has(id)))

const meldungen: string[] = []
let abfragen = 0
const zuViele = await sammleKandidaten(
  [{ was: 'x', basis: '', grund: () => undefined }],
  async (_, seite) => (abfragen++, { results: [{ id: seite }], total_pages: 501 }),
  (text) => meldungen.push(text),
)
pruefe('Nach Seite 500 ist Schluss und der Rest wird als Warnung genannt', abfragen === 500 && zuViele.length === 500 && meldungen.some((m) => m.includes('WARNUNG')))
const gruende = zaehleGruende(new Map([[1, 'a'], [2, 'b'], [3, 'b']]))
pruefe('Gründe werden je Grund gezählt, häufigster zuerst', gruende.join('|') === 'b: 2|a: 1')

/* Die Titelform: ohne Datum und ohne Anbieter ist der Titel „noch nicht erschienen“, sonst nicht. */
const eintrag = { id: -293357, tmdbId: 293357, titleEn: 'Miraculous Stellar Force', genres: ['Animation'], anbieterDe: [] as string[], land: ['FR'], geholtAm: HEUTE }
const titel = alsTitel(eintrag)
pruefe('Ohne Datum und Anbieter: noch nicht erschienen, kein erfundenes Jahr oder Datum', titel.jpStatus === 'NOT_YET_RELEASED' && titel.jpYear === undefined && titel.jpStart === undefined)
pruefe('Ohne Datum, aber in Deutschland verfügbar: kein „noch nicht erschienen“', alsTitel({ ...eintrag, anbieterDe: ['Netflix'] }).jpStatus === undefined)
pruefe('Angekündigt ohne Datum zählt nicht als „mit deutscher Synchro“, ein verfügbarer Cartoon weiter schon', istOhneBelegteSynchro(titel) && !istOhneBelegteSynchro(alsTitel({ ...eintrag, anbieterDe: ['Netflix'] })))
pruefe('Mit Startdatum: kein Status', alsTitel({ ...eintrag, start: '2027-01-01' }).jpStatus === undefined)
pruefe('Aus der ADN-Handliste: kein Status', alsTitel({ ...eintrag, adnId: 1 }).jpStatus === undefined)

/* TMDB nennt Joyn seit den Anbieterarten `free|ads` selbst: „kostenlos“ laut JustWatch darf dabei nicht verloren gehen. */
const URL_JOYN = 'https://www.joyn.de/serien/x'
const zugangJoyn = (arten: string[]): string | undefined => {
  const t = alsTitel({ ...eintrag, anbieterDe: ['Joyn'] })
  t.streams[0]!.url = URL_JOYN
  ergaenzeCartoonJoyn([t], { [String(t.id)]: { angebote: arten.map((art) => ({ anbieter: 'Joyn', art: art as 'ADS', url: URL_JOYN })) } })
  return t.streams.length === 1 ? t.streams[0]!.zugang : 'doppelt'
}
pruefe('Joyn aus TMDB, JustWatch nur werbefinanziert: kostenlos', zugangJoyn(['ADS']) === 'kostenlos')
pruefe('Joyn aus TMDB, JustWatch auch mit Abo: nicht als kostenlos behauptet', zugangJoyn(['FLATRATE', 'FREE']) === undefined)

const bestandsEintrag = (tmdbId: number, o: { start?: string; anbieterDe?: string[]; tmdbTot?: string; netzwerk?: string; episodes?: number } = {}) => ({ tmdbId, titleEn: 'Clash of Clans', anbieterDe: [] as string[], ...o })
const wieder = mitDatumslosen([1], [bestandsEintrag(1), bestandsEintrag(2), bestandsEintrag(3, { start: '2027-01-01' }), bestandsEintrag(4, { anbieterDe: ['Netflix'] }), bestandsEintrag(5, { tmdbTot: HEUTE })])
pruefe('Nur die datumslosen Bestandstitel ohne Anbieter werden wieder gefragt, jeder einmal', wieder.join() === '1,2')
const kiko = { anbieterDe: [], netzwerk: 'RCTI', gesendet: '2016-02-14' }
pruefe('Schon gesendet, ohne Startdatum, nicht in Deutschland: nicht aufgenommen', !hatAufnahmeBeleg(kiko))
pruefe('Dasselbe mit deutschem Anbieter: aufgenommen', hatAufnahmeBeleg({ ...kiko, anbieterDe: ['Netflix'] }))
pruefe('Dasselbe ungesendet: aufgenommen', hatAufnahmeBeleg({ ...kiko, gesendet: undefined }))
const doppelt = [
  bestandsEintrag(291977, { netzwerk: 'Netflix' }),
  bestandsEintrag(292014, { netzwerk: 'Netflix', episodes: 1 }),
  bestandsEintrag(7, { netzwerk: 'Netflix', start: '2027-01-01' }),
  bestandsEintrag(8, { netzwerk: 'TF1' }),
]
pruefe('Doppelte Ankündigung beim selben Sender: eine bleibt, die mit Folgen; datiert und anderer Sender bleiben', ohneDoppelteAnkuendigung(doppelt).map((e) => e.tmdbId).join() === '292014,7,8')

/* Namen in fremder Schrift (`lib/cartoon-namen.ts`): ein einziger lateinischer Buchstabe genügt, Ziffern allein sind keine fremde Schrift. */
pruefe('Kyrillisch, griechisch und arabisch sind lateinlos', ['Фиксики', 'Πινόκιο', 'إنه رسول الله'].every(istLateinlos))
pruefe('Ein lateinischer Buchstabe genügt, auch mit Akzent', !istLateinlos('Фиксики HD') && !istLateinlos('Écureuil') && !istLateinlos('Bluey'))
pruefe('Ziffern und leerer Name sind nicht lateinlos', !istLateinlos('1001') && !istLateinlos(''))
pruefe('Fremde Schrift ohne gemerkten Originalnamen: Name fehlt noch', braucheNamen({ titleEn: 'Фиксики' }))
pruefe('Originalname schon gemerkt oder Name lateinisch: nichts zu holen', !braucheNamen({ titleEn: 'Кошечки', titleNative: 'Кошечки' }) && !braucheNamen({ titleEn: 'Bluey' }))

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
if (verletzt) process.exit(1)
