/**
 * Zusicherung (Daniel, 02.12.2026, Petals of Reincarnation): Jeder Anime2You-Vorschlag „deutsche Synchro, Disc oder Ankündigung, ohne Tag“
 * (`istOhneTagFall`) steht in `data/synchro-ankuendigungen.yaml`, als Eintrag oder mit Grund verworfen. Der KSM-Vorschlag vom 02.08.2026
 * lag vier Monate ohne Meldung, weil kein Leser einen Vorschlag ohne Tag aufnahm. Rot heißt: der Leser (`anime2you-extraktion.ts --belege`)
 * lief nicht oder ein Satz wurde von Hand gelöscht. Aufruf: `npm run check:logic`.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { istOhneTagFall, offeneOhneTag } from './lib/synchro-ankuendigung-abgabe.ts'
import { SYNCHRO_ANKUENDIGUNGEN_DATEI, synchroAnkuendigungenLaden, wartetAufKatalog, type SynchroEintrag, type SynchroVerwurf } from './lib/synchro-ankuendigungen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Der Stand unter `wurzel` (in der Kette das Repo): Datei da, Vorschläge gelesen, keiner der Klasse ohne Satz. */
function pruefeEchtenStand(wurzel: string): { offen: string[]; ohneZitat: string[]; zeile: string; fehler?: string } {
  if (!existsSync(resolve(wurzel, SYNCHRO_ANKUENDIGUNGEN_DATEI))) return { offen: [], ohneZitat: [], zeile: '', fehler: `${SYNCHRO_ANKUENDIGUNGEN_DATEI} fehlt` }
  const pfad = resolve(wurzel, 'data/proposals/anime2you-extraktion.json')
  const vorschlaege = existsSync(pfad) ? ((JSON.parse(readFileSync(pfad, 'utf8')) as { vorschlaege?: GespeicherterVorschlag[] }).vorschlaege ?? []) : []
  if (!vorschlaege.length) return { offen: [], ohneZitat: [], zeile: '', fehler: 'data/proposals/anime2you-extraktion.json: keine Vorschläge gelesen (Wächter blind)' }
  const saetze = synchroAnkuendigungenLaden(wurzel)
  const offen = offeneOhneTag(vorschlaege, saetze).map((v) => `${v.titel} (${v.quelle})`)
  const klasse = vorschlaege.filter(istOhneTagFall).length
  const wartend = saetze.verworfen.filter((s) => wartetAufKatalog(s.verworfen))
  return {
    offen,
    ohneZitat: wartend.filter((s) => !s.zitat).map((s) => `${s.titel} (${s.quelle})`),
    zeile: `${vorschlaege.length} Vorschläge, ${klasse} deutsch ohne Tag (Disc/Ankündigung); Datei: ${saetze.eintraege.length} Einträge, ${saetze.verworfen.length} verworfen (${wartend.length} davon warten auf den Katalog); ${offen.length} offen`,
  }
}

const v = (o: Partial<GespeicherterVorschlag>): GespeicherterVorschlag =>
  ({
    titel: 'Probe 900001',
    art: 'disc',
    sprache: 'deutsch',
    datum: null,
    zitat: 'Disc-Release: 2027 Synchronstudio: Studio X',
    plattform: null,
    anbieter: 'KSM',
    quelle: 'https://www.anime2you.de/news/900001/probe/',
    veroeffentlicht: '2026-11-01T10:00:00+01:00',
    ...o,
  }) as GespeicherterVorschlag
const eintrag = (titel: string, quelle: string): SynchroEintrag => ({ titel, quelle, stand: '2026-11-01', anilistId: 900001, anbieter: 'KSM', zitat: 'z' })
const verwurf = (titel: string, quelle: string): SynchroVerwurf => ({ titel, quelle, stand: '2026-11-01', verworfen: 'Grund' })
const leer = { eintraege: [], verworfen: [] }

console.log('\nSynchro angekündigt ohne Tag, jeder Vorschlag geführt:')
const echt = pruefeEchtenStand(process.cwd())
if (echt.zeile) console.log(`  ${echt.zeile}`)
pruefe(`Die echte Datei steht und die Vorschläge sind gelesen${echt.fehler ? ` (${echt.fehler})` : ''}`, !echt.fehler)
pruefe('Jeder echte Vorschlag der Klasse hat einen Satz (Eintrag oder Verwurf mit Grund)', echt.offen.length === 0, echt.offen)
pruefe('Jeder wartende Verwurf trägt sein Zitat (Neubewertung nach den 90 Tagen des Vorschlagsbestands)', echt.ohneZitat.length === 0, echt.ohneZitat)

const disc = v({})
pruefe('Fixture: Disc ohne Tag ohne Satz ist offen', offeneOhneTag([disc], leer).length === 1)
pruefe('Fixture: Ankündigung ohne Tag ohne Satz ist offen', offeneOhneTag([v({ art: 'ankuendigung' })], leer).length === 1)
pruefe('Fixture: „deutsch+omu“ zählt als deutsch', offeneOhneTag([v({ sprache: 'deutsch+omu' })], leer).length === 1)
pruefe('Fixture: mit Eintrag geführt', offeneOhneTag([disc], { eintraege: [eintrag(disc.titel, disc.quelle)], verworfen: [] }).length === 0)
pruefe('Fixture: mit Verwurf geführt', offeneOhneTag([disc], { eintraege: [], verworfen: [verwurf(disc.titel, disc.quelle)] }).length === 0)
pruefe('Fixture: Satz eines anderen Artikels zählt nicht', offeneOhneTag([disc], { eintraege: [eintrag(disc.titel, 'https://www.anime2you.de/news/900002/x/')], verworfen: [] }).length === 1)
pruefe('Fixture: Satz eines anderen Titels im selben Artikel zählt nicht', offeneOhneTag([disc], { eintraege: [], verworfen: [verwurf('Probe 900003', disc.quelle)] }).length === 1)
pruefe('Fixture: mit Tag nicht in der Klasse', offeneOhneTag([v({ datum: '2027-01-28' })], leer).length === 0)
pruefe('Fixture: Sprachfassung nicht in der Klasse', offeneOhneTag([v({ art: 'sprachfassung' })], leer).length === 0)
pruefe('Fixture: Start nicht in der Klasse', offeneOhneTag([v({ art: 'start' })], leer).length === 0)
pruefe('Fixture: OmU nicht in der Klasse', offeneOhneTag([v({ sprache: 'omu' })], leer).length === 0)
pruefe('Fixture: unklare Sprache nicht in der Klasse', offeneOhneTag([v({ sprache: 'unklar' })], leer).length === 0)

console.log(verletzt === 0 ? '\nSynchro ohne Tag: alle Zusicherungen halten.' : `\nSynchro ohne Tag: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
