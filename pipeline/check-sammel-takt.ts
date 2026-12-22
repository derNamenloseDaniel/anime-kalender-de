/**
 * Zusicherungen zum Wochentakt in Sammelartikeln (`lib/sammel-takt.ts`): Oshi no Ko bei Joyn stand als „alle Folgen“ am 26.12.2026,
 * obwohl der Artikel (Anime2You 1088208) „(wöchentlich)“ und „Episoden: 1 von 11“ sagt; der Probebau brach daran ab (PR 7736, 7656).
 * Die Blöcke tragen den Wortlaut der Artikel 1088208, 1087682, 1080994 und 1069021 (`data/proposals/aussagen.json`), Kennungen erfunden. Kein Netz.
 */
import type { Title } from '../shared/types.ts'
import { autoReleaseWidersprueche } from './lib/auto-release-pruefung.ts'
import { releasesAus, type Vorschlag } from './lib/meldungen.ts'
import { hinweisWoechentlich, teilZahl, wochentaktVermerke } from './lib/sammel-takt.ts'
import { leseSammelartikel, vorschlaegeAusSammelartikel, type SammelEintrag } from './lib/sammelartikel.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const TAG = '2026-12-20'
const URL = 'https://www.anime2you.de/news/1/streaming-guide/'
const NACH_TV = 'Hinweis: Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung auf ProSieben MAXX'
const lies = (...zeilen: string[]): SammelEintrag[] => leseSammelartikel(zeilen.join('\n'), TAG)
const block = (kopf: string, episoden: string, ...rest: string[]): string[] => [kopf, `Episoden: ${episoden}`, 'Sprache: Deutsch', ...rest, 'Stream: Joyn (kostenlos)']

// --- Der Anlass: Übersicht oben im Artikel, Eintrag unten, dazwischen ein anderer Titel ------------------------------------
const guide = lies(
  '24.12.', 'Berserk – Part 2', 'aniverse',
  '26.12.', 'Oshi no Ko – Staffel 1 (wöchentlich)', 'Joyn',
  '27.12.', 'Spirit Circle (Simulcast)', 'Crunchyroll',
  ...block('24. Dezember: »Berserk« – Part 2', '12'),
  ...block('26. Dezember: »Oshi no Ko« – Staffel 1', '1 von 11', NACH_TV),
  ...block('26. Dezember: »Oshi no Ko« – Staffel 2', '13 (komplett)'),
)
const [berserk, oshi, oshi2] = guide
pruefe('Oshi no Ko: wöchentlich aus der Übersicht, kein Teil-Termin', oshi?.titel === 'Oshi no Ko' && oshi.woechentlich === true && oshi.erste === undefined && oshi.datum === '2026-12-26', oshi)
pruefe('Nachbar ohne Vermerk bleibt ohne Takt', berserk?.titel === 'Berserk' && berserk.woechentlich === false && berserk.erste === undefined, berserk)
pruefe('Andere Staffel desselben Titels erbt den Vermerk nicht', oshi2?.zusatz === 'Staffel 2' && oshi2.woechentlich === false && oshi2.folgen === 13, oshi2)

/* Bis zum Termin: Vorschlag → Release → die Bau-Prüfung, die PR 7736 rot machte. */
const titel = [{ id: 900001, titleDe: 'Oshi no Ko', titleRomaji: 'Oshi no Ko', franchiseId: 900001, format: 'TV', jpYear: 2023, episodes: 11, streams: [] }] as unknown as Title[]
const vorschlaege = vorschlaegeAusSammelartikel({ url: URL, publishedAt: TAG }, [oshi!], undefined)
const termin = releasesAus(vorschlaege, titel, [], '2026-12-22')
pruefe('Termin: Joyn, wöchentlich ab 26.12., Folgenzahl geschätzt', termin.length === 1 && termin[0]!.platform === 'joyn' && termin[0]!.releaseType === 'weekly' && termin[0]!.schedule.firstEpisodeDate === '2026-12-26' && termin[0]!.schedule.episodeCountAssumed === true, termin)
const lesung = { articleTitle: 'Streaming-Guide', articleUrl: URL, publishedAt: TAG, dates: [{ iso: '2026-12-26', context: NACH_TV }], dub: 'zugesagt' } as unknown as Vorschlag
pruefe('Bau-Prüfung: kein Widerspruch mehr', autoReleaseWidersprueche(termin, [...vorschlaege, lesung]).length === 0)
pruefe('Bau-Prüfung schlägt bei „alle Folgen“ weiter an', autoReleaseWidersprueche([{ ...termin[0]!, releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-26' } }], [...vorschlaege, lesung]).length === 1)

// --- Vermerk in der Kopfzeile, Kurzliste mit »« und Tag in derselben Zeile --------------------------------------------------
pruefe('Klammer am Titel selbst', lies(...block('19. Dezember: »Chainsaw Man« (wöchentlich)', '1 von 12'))[0]?.woechentlich === true)
pruefe('Kurzliste mit »« ohne Tag', lies('»Chainsaw Man« (wöchentlich)', 'Text', ...block('»Chainsaw Man«', '1 von 12', NACH_TV))[0]?.woechentlich === true)
/* Kurzliste mit Tag, danach der Eintrag ohne Tag, danach noch eine Nennung: der Eintrag gewinnt und behält den Tag der ersten Nennung. */
const kurzliste = lies('Ab 19.12.: »X« (wöchentlich)', 'Ab 20.12.: »X« (wöchentlich)', ...block('»X«', '1 von 12', NACH_TV), 'Ab 21.12.: »X« (Dub)')
pruefe('Kurzliste mit Tag und Eintrag: ein Titel, wöchentlich ab dem 19.12. bei Joyn', kurzliste.length === 1 && kurzliste[0]!.datum === '2026-12-19' && kurzliste[0]!.woechentlich === true && kurzliste[0]!.stream.length === 1, kurzliste)
const formen = ['26.12. Titel A (wöchentlich)', '26. Dezember: »Titel B« – Staffel 2 (wöchentlich)', 'Samstag: »Titel C« (Wöchentlich)', '»Titel D« - Staffel 3 (wöchentlich)', '»Titel E« (Simulcast)', 'Titel F (wöchentlich) bei Joyn']
pruefe('Schreibweisen der Übersicht', [...wochentaktVermerke(formen)].join('|') === 'titel a|titel b – staffel 2|titel c|titel d – staffel 3', [...wochentaktVermerke(formen)])

// --- Hinweis ---------------------------------------------------------------------------------------------------------------
const hinweis = (text: string, soll: boolean): void => pruefe(`Hinweis „${text}“ → ${soll}`, hinweisWoechentlich(text) === soll)
hinweis('Neue Episoden erscheinen wöchentlich; eine deutsche Sprachfassung ist noch nicht bestätigt', true)
hinweis('Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung auf ProSieben MAXX (freitags um 23:50 Uhr)', true)
hinweis('Weitere Folgen jeden Samstag', true)
hinweis('Neue Folgen jeden Freitag (freitags um 20 Uhr)', true)
hinweis('Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung auf ProSieben MAXX', false)
hinweis('Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung auf ProSieben MAXX (Montag bis Freitag um 18:30 Uhr)', false)
hinweis('Neue Folgen montags bis freitags', false)
hinweis('Neue Folgen ab Freitag', false)
hinweis('Der Originalton ist freitags bereits verfügbar', false)
pruefe('Hinweis im Eintrag macht ihn wöchentlich', lies(...block('»X«', '1 von 12', 'Hinweis: Rückkehr ins Programm', 'Hinweis: Neue Episoden freitags'))[0]?.woechentlich === true)

// --- Angebrochene Staffel ----------------------------------------------------------------------------------------------------
const zahl = (text: string, soll: number | undefined): void => pruefe(`Episoden „${text}“ → ${soll}`, teilZahl(text) === soll, teilZahl(text))
zahl('1 von 11', 1)
zahl('3 von 12 verfügbar', 3)
zahl('12 von 12', undefined)
zahl('0 von 12', undefined)
zahl('10 von 11 (Episode 3 fehlt)', undefined)
zahl('13 (komplett)', undefined)
const elaina = lies(...block('5. Dezember: »Elainas Reise«', '3 von 12', 'Hinweis: Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung auf ProSieben MAXX (freitags ab circa 22:25 Uhr)'))[0]
pruefe('Drei Folgen auf einmal: Folge 1–3, kein Takt „eine je Woche“', elaina?.erste === 3 && elaina.woechentlich === false, elaina)
const ohneTakt = lies(...block('26. Dezember: »X«', '1 von 11', NACH_TV))[0]
pruefe('Eine Folge ohne genannten Takt: nur Folge 1, nicht „alle Folgen“', ohneTakt?.erste === 1 && ohneTakt.woechentlich === false, ohneTakt)

// --- Was bleibt, wie es war --------------------------------------------------------------------------------------------------
const simulcast = lies('24. Oktober: »X« – Staffel 3 (wöchentlich)', 'Episoden: 2 von 12', 'Sprache: Deutsch, Japanisch (UT)', 'Simulcast: Jeden Freitag', 'Stream: Crunchyroll')[0]
pruefe('Simulcast bleibt wöchentlich ohne Teilzahl', simulcast?.woechentlich === true && simulcast.erste === undefined, simulcast)
const komplett = lies('1. Januar: »X« (wöchentlich)', 'Episoden: 24 (komplett)', 'Sprache: Deutsch', 'Stream: Netflix')[0]
pruefe('Komplettpaket bleibt komplett', komplett?.folgen === 24 && komplett.woechentlich === false && komplett.erste === undefined, komplett)
const omu = lies('23. Dezember: »X« – Staffel 2', 'Episoden: 1 von 8', 'Sprache: Japanisch (UT)', 'Hinweis: Neue Episoden erscheinen wöchentlich', 'Stream: Disney+')[0]
pruefe('Ohne deutschen Ton bleibt der Eintrag unverändert', omu?.deutsch === false && omu.woechentlich === false && omu.erste === undefined, omu)

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('check-sammel-takt: ok')
