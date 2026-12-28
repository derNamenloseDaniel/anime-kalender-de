/**
 * Die Naht zwischen `berechneAntwort` und `filmAntwort` (`antwort-zweige.ts`): Ein Film ohne kommenden
 * Termin bekommt das echte Heute (für „im Kino“) und die errechnete Gesamtzahl durchgereicht.
 * Ein Kinostart, dessen Spielzeit gestern endete, ist nicht mehr „im Kino“; einer bis morgen schon.
 * Aufruf: npx tsx pipeline/check-antwort-film-naht.ts
 */
import type { Release, Title } from '../shared/types.ts'
import '../web/src/lib/i18n-spaet.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { antwortKopf } from '../web/src/components/detail/antwort-kopf.tsx'
import { filmAntwort } from '../web/src/components/detail/antwort-zweige.ts'
import { wegeHinweisVon } from '../web/src/components/detail/kasten-hinweise.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-11-13'
const titel = {
  id: 900501,
  slug: 'x900501',
  format: 'MOVIE',
  jpYear: 2025,
  episodes: 1,
  hasVoices: true,
  watchLinks: [],
  titleDe: 'Nahtfilm',
  streams: [{ platform: 'netflix', url: 'https://x/n', dub: true }],
} as unknown as Title
const kino = (cinemaUntil: string): Release =>
  ({
    slug: 'k900501-kino',
    titleId: 900501,
    name: 'Nahtfilm',
    platform: 'kino',
    releaseType: 'movie',
    year: 2026,
    sources: ['https://example.org/kino'],
    cinemaUntil,
    schedule: { firstEpisodeDate: '2026-10-01', episodeCount: 1 },
  }) as unknown as Release

function antwort(rs: Release[]) {
  return berechneAntwort({ title: titel, releases: rs, today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00+01:00`) }) as
    | { art: string; imKino?: boolean; gesamt?: number; ohneWeg?: boolean }
    | undefined
}

const vorbei = antwort([kino('2026-11-12')])
pruefe('Film ohne kommenden Termin: Antwort „film“', vorbei?.art === 'film', vorbei?.art)
pruefe('Spielzeit endete gestern: nicht mehr im Kino', vorbei?.imKino === false, vorbei?.imKino)
pruefe('die Gesamtzahl des Films wird durchgereicht (1)', vorbei?.gesamt === 1, vorbei?.gesamt)

const laeuft = antwort([kino('2026-11-14')])
pruefe('Spielzeit bis morgen: im Kino', laeuft?.art === 'film' && laeuft.imKino === true, laeuft)
pruefe('im Kino: kein „ohne Weg“', laeuft?.ohneWeg === false, laeuft?.ohneWeg)

/* Der Apothekerin-Film (28.12.2026): Kinostart steht fest, der Kasten sagte darunter „Termin noch offen“. */
const angekuendigt = { ...titel, hasVoices: false, streams: [], jpYear: 2026, kino: { jp: '2026-10-11', verleih: 'Crunchyroll', fassung: 'beides' } } as unknown as Title
const start = (firstEpisodeDate: string, mehr: object = {}): Release => ({ ...kino(''), cinemaUntil: undefined, schedule: { firstEpisodeDate, episodeCount: 1 }, ...mehr }) as unknown as Release
const kasten = (title: Title, releases: Release[]): { art?: string; text: string } => {
  const a = berechneAntwort({ title, releases, today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00+01:00`) })
  if (!a) return { text: '' }
  const k = antwortKopf({ antwort: a, title, releases, deSeitNeben: '', T: translate as never, relativImSatz: (d) => d, betont: (t) => t, ohneSprachbeleg: undefined, folgenZahl: undefined })
  const hinweis = wegeHinweisVon({ title, antwort: a, favorites: new Set(), verbindung: { verbunden: false } as never, releases, today: HEUTE, t: translate as never })
  return { art: a.art, text: [k.haupt, k.neben, hinweis].filter(Boolean).join(' | ') }
}
const ohneStart = kasten(angekuendigt, [])
pruefe('ohne deutschen Kinostart: „Termin noch offen“ und der Tipp mit dem Stern', ohneStart.art === 'kino' && ohneStart.text.includes('In Deutschland bei Crunchyroll, Termin noch offen') && ohneStart.text.includes('sobald der deutsche Kinostart feststeht'), ohneStart)
const mitStart = kasten(angekuendigt, [start('2027-03-30')])
pruefe('mit deutschem Kinostart: Synchro angekündigt, nichts über einen offenen Kinostart', mitStart.text === 'Deutsche Synchro angekündigt | Streamstart noch nicht bekannt', mitStart)
const seitLangem = kasten(angekuendigt, [start('2026-08-01')])
pruefe('auch ein Kinostart vor mehr als 60 Tagen ist bekannt', seitLangem.art === 'film', seitLangem)
const taiwan = kasten({ ...angekuendigt, land: 'TW', westlich: true, kino: undefined, jpStart: '2026-10-11' } as unknown as Title, [start('2027-03-11', { sprache: 'offen' })])
pruefe('westlicher Film mit Kinostart: Sprache offen statt „Kinostart noch nicht bekannt“', taiwan.text === 'Synchro offen | Streamstart noch nicht bekannt', taiwan)
const direkt = (r: Release) => filmAntwort({ title: angekuendigt, releases: [r], today: HEUTE, hatSynchro: false, raus: 0, gesamt: 1 }).art
pruefe('ein widerlegter Kinostart zählt nicht, einer ohne Tag auch nicht, ein Stream-Termin ist kein Kinostart', [start('2027-03-30', { widerlegt: { am: '2026-11-01' } }), start('' as string)].map(direkt).join() === 'kino,kino' && direkt(start('2027-03-30', { platform: 'disc', releaseType: 'disc' })) === 'kino')

if (verletzt) {
  console.error(`\ncheck-antwort-film-naht: ${verletzt} Zusicherung(en) rot.`)
  process.exit(1)
}
console.log('check-antwort-film-naht: alle Zusicherungen erfüllt.')
