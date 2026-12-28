/**
 * Die Zeile unter der Antwort, wenn ein Simulcast angekündigt ist (`data/ankuendigungen.yaml`):
 * „Crunchyroll · mit Untertiteln ab 07.10.2026 · Synchro-Termin offen".
 *
 * Vor dem Start „ab", danach „seit"; nennt die Quelle nur den Monat („Oktober 2026", PSYREN),
 * steht der Monat da und gilt bis zu seinem Ende als bevorstehend. Rein, damit `check:logic`
 * sie ohne Oberfläche prüfen kann.
 */
import type { PlatformId, Release, StreamLink, Title } from './types.ts'
import { PLATFORMS } from './types.ts'
import type { SynchroAnkuendigung } from './ankuendigung-typ.ts'
import { addDays, diffDays, formatDate, monthName } from './time.ts'

type Ankuendigung = NonNullable<Title['ankuendigung']>

/** `JJJJ-MM` — die Quelle nennt keinen Tag. */
const nurMonat = (omuAb: string): boolean => omuAb.length === 7

/** „07.10.2026", wo die Quelle nur den Monat nennt „Oktober 2026". */
export function omuDatumText(omuAb: string): string {
  if (!nurMonat(omuAb)) return formatDate(omuAb)
  const [jahr, monat] = omuAb.split('-')
  return `${monthName(Number(monat) - 1)} ${jahr}`
}

/** „am 07.10.2026" bzw. „im Oktober 2026" — für Sätze der Art „Start … bei Crunchyroll". */
export function omuStartText(omuAb: string): string {
  return `${nurMonat(omuAb) ? 'im' : 'am'} ${omuDatumText(omuAb)}`
}

/** Letzter Tag, an dem der Start noch bevorsteht: der Tag selbst, bei einem Monat sein Ende. */
export function omuLetzterTag(omuAb: string): string {
  return nurMonat(omuAb) ? `${omuAb}-31` : omuAb
}

/** Tage nach `omuAb`, in denen eine Synchro-Ankündigung des Anbieters gilt, auch wenn dessen Katalog noch keine deutsche Tonspur führt. */
export const ANKUENDIGUNG_FRIST_TAGE = 60

/** Gilt die Synchro-Ankündigung mit Start `omuAb` an `heute` noch? Bei nur genanntem Monat zählt dessen erster Tag. */
export function ankuendigungFrisch(omuAb: string, heute: string): boolean {
  const tag = nurMonat(omuAb) ? `${omuAb}-01` : omuAb
  return diffDays(tag, heute) <= ANKUENDIGUNG_FRIST_TAGE
}

/**
 * Ein Weg beim Anbieter eines angekündigten Simulcasts, an dem noch keine deutsche Fassung belegt ist:
 * dort läuft vorerst nur Originalton mit Untertiteln (PSYREN, Daniel 10.10.2026) — die Pille sagt es.
 */
export function streamNurOmu(t: { ankuendigung?: Ankuendigung }, s: StreamLink, releases: Release[] = []): boolean {
  if (s.dub === true || s.dubRanges?.some((r) => r.dub)) return false // dub-lesart: irgendwie – jeder Weg mit Ja zählt (Menge/Weiche), auch ein abgeleiteter
  if (t.ankuendigung?.platform === s.platform) return true
  // Auch ein Termin, dessen Quelle nur den Originalton nennt (`Release.sprache`), macht den Weg dort zu „nur Untertitel“.
  const termine = releases.filter((r) => r.platform === s.platform)
  return termine.length > 0 && termine.every((r) => r.sprache === 'omu')
}

/** Hinweis im Tooltip: nur eine angekündigte Synchro darf „noch nicht erschienen“ heißen; sonst ist keine bekannt. */
export const synchroAngekuendigt = (t: { ankuendigung?: Ankuendigung }, s: StreamLink): boolean =>
  t.ankuendigung?.platform === s.platform && t.ankuendigung.synchro === 'angekuendigt'

/**
 * Hat ein Anbieter für diesen Titel eine deutsche Synchro angekündigt, als Simulcast oder ohne Tag (`synchroAnkuendigung`, Verlag mit Zeitraum)?
 * Westliche Animation nie (dort gilt die Ankündigung nicht). Antwortkasten und Kachel fragen hier.
 */
export const titelSynchroAngekuendigt = (t: { westlich?: true; ankuendigung?: Ankuendigung; synchroAnkuendigung?: SynchroAnkuendigung }): boolean =>
  !t.westlich && (t.ankuendigung?.synchro === 'angekuendigt' || t.synchroAnkuendigung !== undefined)

/** Der Anbieter der angekündigten Synchro als Plattform: der des Simulcasts, sonst der genannte („Crunchyroll“); ein Verlag ist keine Plattform. */
export function synchroAngekuendigtBei(t: Parameters<typeof titelSynchroAngekuendigt>[0]): PlatformId | undefined {
  if (!titelSynchroAngekuendigt(t)) return undefined
  if (t.ankuendigung?.synchro === 'angekuendigt') return t.ankuendigung.platform
  const name = t.synchroAnkuendigung?.anbieter.toLowerCase()
  return (Object.keys(PLATFORMS) as PlatformId[]).find((p) => PLATFORMS[p].name.toLowerCase() === name)
}

/** Ein Jahr gilt eine Ankündigung ohne Jahreszahl („folgt später“) ab dem Tag der Quelle. */
export const OHNE_JAHR_TAGE = 365

/**
 * Letzter Tag, an dem eine Synchro-Ankündigung ohne Tag gilt: Ende des spätesten genannten Jahres plus `ANKUENDIGUNG_FRIST_TAGE`
 * („2027“ bis 29.02.2028), ohne Jahreszahl ein Jahr nach der Quelle. Meldung, Obergrenze der News und Antwortkasten fragen hier.
 */
export function synchroOhneTagGiltBis(zeitraum: string | undefined, stand: string): string {
  const jahre = (zeitraum ?? '').match(/\b20\d\d\b/g)?.map(Number)
  if (!jahre) return addDays(stand, OHNE_JAHR_TAGE)
  return addDays(`${Math.max(...jahre)}-12-31`, ANKUENDIGUNG_FRIST_TAGE)
}

/**
 * Ist das eine Meldung „Synchro angekündigt ohne Tag“ (angekündigt, kein `datum`), und gilt sie an `heute` noch? Dann fällt sie weder aus dem
 * Fenster der News (120 Tage) noch an deren Obergrenze: die Ankündigung bleibt die Nachricht, bis der Zeitraum vorbei ist. `am` ist der Tag der Meldung.
 */
export const synchroOhneTagGilt = (m: { omu?: string; datum?: string; zeitraum?: string }, am: string, heute: string): boolean =>
  m.omu === 'synchro-angekuendigt' && m.datum === undefined && heute <= synchroOhneTagGiltBis(m.zeitraum, am)

/** Die Zeile unter „Deutsche Synchro angekündigt“ im Antwortkasten: „KSM · 2027“, in der Form der Simulcast-Zeile (`ankuendigungZeile`). */
export const synchroOhneTagZeile = (a: SynchroAnkuendigung): string => [a.anbieter, a.zeitraum].filter(Boolean).join(' · ')

/** „bei KSM, 2027“: was angekündigt ist, ohne Tag. Seite und Mail sagen es gleich. */
export const synchroOhneTagWas = (a: { anbieter?: string; zeitraum?: string }): string => [`bei ${a.anbieter}`, a.zeitraum].filter(Boolean).join(', ')

/**
 * Der widerlegte deutsche Termin: widerlegter Release, kein Ereignis. Widerlegt ist der Termin, nicht die Synchro-Ankündigung; Panel
 * und Kachel fragen hier. Eine stille JustWatch-Widerlegung zählt nicht (25.12.2026, Irregular): der Anbieter hat nichts widerlegt.
 */
export const widerlegterTermin = (releases: Release[], anzahlEreignisse: number): NonNullable<Release['widerlegt']> | undefined =>
  anzahlEreignisse > 0 ? undefined : releases.find((r) => r.widerlegt && !stillLautJustWatch(r.widerlegt))?.widerlegt

/**
 * Die Ankündigung, die im Panel die Karte „Termin offen“ trägt (statt Nebenzeile des Kastens und Anbieter-Pille): Simulcast mit angekündigter
 * Synchro und noch kein deutscher Termin (Antwort „ohne“). Eine Ankündigung ohne Tag trägt keine Karte, sie steht im Kasten.
 */
export const ankuendigungOhneTermin = (t: { westlich?: true; ankuendigung?: Ankuendigung }, antwortArt: string | undefined): Ankuendigung | undefined =>
  antwortArt === 'ohne' && !t.westlich && t.ankuendigung?.synchro === 'angekuendigt' ? t.ankuendigung : undefined

/**
 * Der Start, den ein Anbieter nennt, ohne dass eine deutsche Fassung belegt oder angekündigt ist (`synchro: offen`), bei Antwort „ohne“
 * (Daniel, 06.12.2026, JoJo Steel Ball Run 4th–6th Stage: „es fehlt … belege für den 25.06.2027“). Kein Termin, kein Deutsch-Zeichen:
 * der Kasten nennt Anbieter und Start, sagt „deutsche Fassung noch offen“ und verlinkt die Quelle. Gilt auch für Titel nur im Katalog.
 */
export const ankuendigungOffen = (t: { westlich?: true; ankuendigung?: Ankuendigung; synchroAnkuendigung?: SynchroAnkuendigung }, antwortArt: string | undefined): Ankuendigung | undefined =>
  antwortArt === 'ohne' && !t.westlich && !t.synchroAnkuendigung && t.ankuendigung?.synchro === 'offen' ? t.ankuendigung : undefined // eine Synchro ohne Tag (Verlag) hat die Zeile schon

type Uebersetze = (k: string, v?: Record<string, string | number>) => string

/**
 * „Netflix ab 25.06.2027 · deutsche Fassung noch offen“ (bei nur genanntem Monat „ab Januar 2027“); hat die Vorstaffel beim selben Anbieter
 * deutschen Ton belegt (`erwartet`, Daniel, 06.12.2026), steht „· deutsche Synchro erwartet“ — nie „angekündigt“. Sagt der Kalendertermin desselben
 * Anbieters „Synchro offen“ (`termine`, Hand-Eintrag mit Vorrang vor „erwartet“), bleibt die Zeile bei „offen“: Kasten und Kalender sagen dasselbe.
 * Liegt der Start vor `today`, heißt es „seit“ (28.12.2026, Tougen Anki: „ADN ab 02.10.2026“ stand noch im Dezember).
 */
export const ankuendigungOffenZeile = (a: Ankuendigung, T: Uebersetze, termine: readonly Pick<Release, 'platform' | 'sprache'>[] = [], today?: string): string => {
  const schluessel = a.erwartet && !termine.some((r) => r.platform === a.platform && r.sprache === 'offen') ? 'antwort.ankuendigungErwartet' : 'antwort.ankuendigungOffen'
  const vorbei = today !== undefined && omuLetzterTag(a.omuAb) < today
  return T(vorbei ? `${schluessel}Seit` : schluessel, { anbieter: PLATFORMS[a.platform]?.name ?? a.platform, datum: omuDatumText(a.omuAb) })
}

/** Anbieter und Stand der Synchro; der Start mit Untertiteln steht nie da (`shared/nur-deutsch.ts`). */
export function ankuendigungZeile(a: Ankuendigung, T: Uebersetze): string {
  return [
    PLATFORMS[a.platform]?.name ?? a.platform,
    T(a.synchro === 'angekuendigt' ? 'antwort.synchroTerminOffen' : 'antwort.synchroOffen'),
  ].join(' · ')
}

/** Die zweite Quelle (JustWatch) hat still widersprochen, gemeldet war nichts (`faellig-bestaetigung.ts`). */
function stillLautJustWatch(w: NonNullable<Release['widerlegt']>): boolean {
  return !w.gemeldet && Boolean(w.quelle?.startsWith('https://www.justwatch.com/'))
}
