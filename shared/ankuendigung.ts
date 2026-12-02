/**
 * Die Zeile unter der Antwort, wenn ein Simulcast angekündigt ist (`data/ankuendigungen.yaml`):
 * „Crunchyroll · mit Untertiteln ab 07.10.2026 · Synchro-Termin offen".
 *
 * Vor dem Start „ab", danach „seit"; nennt die Quelle nur den Monat („Oktober 2026", PSYREN),
 * steht der Monat da und gilt bis zu seinem Ende als bevorstehend. Rein, damit `check:logic`
 * sie ohne Oberfläche prüfen kann.
 */
import type { Release, StreamLink, Title } from './types.ts'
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

/** Die Zeile unter „Deutsche Synchro angekündigt“ im Antwortkasten: „KSM · Blu-ray · 2026“, in der Form der Simulcast-Zeile (`ankuendigungZeile`). */
export const synchroOhneTagZeile = (a: SynchroAnkuendigung): string => [a.anbieter, a.ausgabe, a.zeitraum].filter(Boolean).join(' · ')

/** „Blu-ray bei KSM, 2027“: was angekündigt ist, ohne Tag. Seite, Mail und Antwortkasten sagen es gleich. */
export function synchroOhneTagWas(a: { anbieter?: string; ausgabe?: string; zeitraum?: string }): string {
  const wo = a.ausgabe ? `${a.ausgabe} bei ${a.anbieter}` : `bei ${a.anbieter}`
  return [wo, a.zeitraum].filter(Boolean).join(', ')
}

/**
 * Der widerlegte deutsche Termin eines Titels: ein widerlegter Release und kein einziges Ereignis (Wochenprogramm führt nur die
 * Originalfassung). Widerlegt ist der Termin, nicht die Synchro-Ankündigung — Panel und Kachel fragen hier.
 */
export const widerlegterTermin = (releases: Release[], anzahlEreignisse: number): NonNullable<Release['widerlegt']> | undefined =>
  anzahlEreignisse > 0 ? undefined : releases.find((r) => r.widerlegt)?.widerlegt

/**
 * Die Ankündigung, die im Panel die Karte „Termin offen“ trägt (statt Nebenzeile des Kastens und Anbieter-Pille): Synchro angekündigt
 * und noch kein deutscher Termin (Antwort „ohne“). Jede andere Antwort behält den Kasten, wie er ist.
 */
export const ankuendigungOhneTermin = (t: { westlich?: true; ankuendigung?: Ankuendigung }, antwortArt: string | undefined): Ankuendigung | undefined =>
  antwortArt === 'ohne' && titelSynchroAngekuendigt(t) ? t.ankuendigung : undefined

type Uebersetze = (k: string, v?: Record<string, string | number>) => string

/** Anbieter und Stand der Synchro; der Start mit Untertiteln steht nie da (`shared/nur-deutsch.ts`). */
export function ankuendigungZeile(a: Ankuendigung, T: Uebersetze): string {
  return [
    PLATFORMS[a.platform]?.name ?? a.platform,
    T(a.synchro === 'angekuendigt' ? 'antwort.synchroTerminOffen' : 'antwort.synchroOffen'),
  ].join(' · ')
}
