/**
 * Zusicherung (Daniel, 02.12.2026, Petals of Reincarnation): Der Leser für „deutsche Synchro angekündigt, ohne Tag“
 * (`synchro-ankuendigung-abgabe.ts`) und der Lader von `data/synchro-ankuendigungen.yaml` an festen Fällen, dazu der Wächter
 * `check-synchro-ohne-tag.ts` als eigener Prozess in einem Wegwerf-Ordner (rot bei fehlender Datei und bei liegendem Vorschlag).
 * Keine Uhr, kein Bestand. Aufruf: `npm run check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { gibSynchroAnkuendigungenAb, ohneTagBericht, urteileOhneTag, zeitraumAus } from './lib/synchro-ankuendigung-abgabe.ts'
import { geltendeJeTitel, synchroAnkuendigungenLaden, type SynchroEintrag } from './lib/synchro-ankuendigungen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const wirft = (f: () => unknown, muster: RegExp): boolean => {
  try {
    f()
    return false
  } catch (e) {
    return muster.test(String(e))
  }
}

const ZITAT = 'Disc-Release: 2027 Synchronstudio: Studio Hamburg'
const v = (o: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag =>
  ({
    titel: 'Blüte 900011',
    art: 'disc',
    sprache: 'deutsch',
    datum: null,
    zitat: `»Blüte 900011« ${ZITAT}`,
    plattform: null,
    anbieter: 'KSM',
    quelle: 'https://www.anime2you.de/news/900100/ksm/',
    veroeffentlicht: '2026-08-02T18:00:00+02:00',
    ...o,
  }) as GespeicherterVorschlag
/* Drei Kandidaten, der gemeinte in der Mitte; dazu einer mit deutscher Fassung, einer mit Ankündigung und ein Namenspaar. */
const katalog = [
  { id: 900010, titleDe: 'Blüte 900010', streams: [] },
  { id: 900011, titleDe: 'Blüte 900011', streams: [{ platform: 'primevideo', dub: false }] },
  { id: 900012, titleDe: 'Blüte 900012', streams: [] },
  { id: 900013, titleDe: 'Deutsch 900013', streams: [{ platform: 'crunchyroll', dub: true }] },
  { id: 900014, titleDe: 'Angekündigt 900014', streams: [], ankuendigung: { platform: 'crunchyroll' } },
  { id: 900015, titleDe: 'Doppelt', streams: [] },
  { id: 900016, titleEn: 'Doppelt', streams: [] },
  /* Drei Namensgleiche, nur der mittlere hat bei Crunchyroll einen Weg mit Urteil (ohne Deutsch). */
  { id: 900017, titleDe: 'Zwilling', streams: [] },
  { id: 900018, titleDe: 'Zwilling', streams: [{ platform: 'crunchyroll', dub: false }] },
  { id: 900019, titleEn: 'Zwilling', streams: [] },
]

console.log('\nZeitraum aus dem Zitat:')
pruefe('„Disc-Release: 2027“ → „2027“', zeitraumAus(ZITAT) === '2027', zeitraumAus(ZITAT))
pruefe('„1. Halbjahr 2027“ wörtlich', zeitraumAus('Disc-Release: 1. Halbjahr 2027') === '1. Halbjahr 2027', zeitraumAus('Disc-Release: 1. Halbjahr 2027'))
pruefe('„Frühjahr 2027“ wörtlich', zeitraumAus('erscheint im Frühjahr 2027') === 'Frühjahr 2027')
pruefe('„Januar 2027“ wörtlich', zeitraumAus('erscheint im Januar 2027') === 'Januar 2027')
pruefe('ohne Jahreszahl kein Zeitraum', zeitraumAus('mit deutscher Synchronfassung, Termin folgt') === undefined)
pruefe('Jahr im Titel zählt nicht („»Gundam 2020« Disc-Release: 2027“ → „2027“)', zeitraumAus(`»Gundam 2020« ${ZITAT}`) === '2027', zeitraumAus(`»Gundam 2020« ${ZITAT}`))
pruefe('Jahr im Titel ohne „Release:“ zählt nicht („»Japan 2023« erscheint Herbst 2027“)', zeitraumAus('»Japan 2023« erscheint Herbst 2027') === 'Herbst 2027', zeitraumAus('»Japan 2023« erscheint Herbst 2027'))
pruefe('Jahr vor „Release:“ zählt nicht („Anime von 2023, Disc-Release: Ende 2027“)', zeitraumAus('Anime von 2023, Disc-Release: Ende 2027') === 'Ende 2027', zeitraumAus('Anime von 2023, Disc-Release: Ende 2027'))
pruefe('Zwei Jahre im Kontext: kein Zeitraum', zeitraumAus('Synchro von 2023, erscheint 2027') === undefined, zeitraumAus('Synchro von 2023, erscheint 2027'))
pruefe('Dasselbe Jahr zweimal: Zeitraum bleibt', zeitraumAus('Disc-Release: Anfang 2027, Box Ende 2027') === 'Anfang 2027', zeitraumAus('Disc-Release: Anfang 2027, Box Ende 2027'))

console.log('\nUrteil je Vorschlag:')
const gut = urteileOhneTag(v(), katalog)
pruefe('Treffer in der Mitte: Eintrag 900011 bei KSM, 2027, Zitat wörtlich', JSON.stringify(gut) === JSON.stringify({ anilistId: 900011, anbieter: 'KSM', zeitraum: '2027', zitat: `»Blüte 900011« ${ZITAT}` }), gut)
const ohneJahr = urteileOhneTag(v({ zitat: 'Synchronstudio: Studio Hamburg, Termin folgt' }), katalog)
pruefe('ohne Jahreszahl: Eintrag ohne Feld zeitraum', 'anilistId' in ohneJahr && !('zeitraum' in ohneJahr), ohneJahr)
const grund = (o: Partial<GespeicherterVorschlag>): string => {
  const u = urteileOhneTag(v(o), katalog)
  return 'verworfen' in u ? u.verworfen : ''
}
pruefe('Tag „18. Dezember 2026“ im Zitat: verworfen', grund({ zitat: `${ZITAT}, erscheint am 18. Dezember 2026` }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
pruefe('Tag klein geschrieben („18. dezember 2026“): verworfen', grund({ zitat: `${ZITAT}, erscheint am 18. dezember 2026` }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
const zwilling = urteileOhneTag(v({ titel: 'Zwilling', plattform: 'crunchyroll' }), katalog)
pruefe('Namensgleiche: die Plattform des Vorschlags entscheidet (900018 mit Crunchyroll-Weg)', 'anilistId' in zwilling && zwilling.anilistId === 900018, zwilling)
pruefe('Tag „18.12.“ im Zitat: verworfen', grund({ zitat: `${ZITAT}, ab 18.12.` }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
/* Echtes Zitat aus Anime2You 1086051 (15.12.2026); der Block sagt dort „Hinweis: Termin der deutschen Synchronfassung noch offen“. */
const DENGEKI = '»Dengeki Daisy« Start: 9. Januar 2027 (OmU) Sprache: Deutsch, Japanisch (UT)'
const katalogOmu = [...katalog, { id: 900020, titleDe: 'Dengeki Daisy', streams: [{ platform: 'crunchyroll', dub: false }] }]
const omuUrteil = urteileOhneTag(v({ titel: 'Dengeki Daisy', zitat: DENGEKI, plattform: 'crunchyroll', anbieter: 'Crunchyroll' }), katalogOmu)
pruefe('OmU-Tag („Start: 9. Januar 2027 (OmU)“) verwirft nicht: Eintrag ohne Tag, ohne Zeitraum, Zitat wörtlich', JSON.stringify(omuUrteil) === JSON.stringify({ anilistId: 900020, anbieter: 'Crunchyroll', zitat: DENGEKI }), omuUrteil)
pruefe('OmU-Tag in Zahlenform („Start: 9.1.2027 (OmU)“) verwirft nicht', !grund({ zitat: 'Start: 9.1.2027 (OmU) Sprache: Deutsch, Japanisch (UT)' }).startsWith('Zitat nennt einen Tag'), grund({ zitat: 'Start: 9.1.2027 (OmU) Sprache: Deutsch, Japanisch (UT)' }))
pruefe('OmU-Monat („Januar 2027 (OmU)“) gibt keinen Zeitraum der Synchro', zeitraumAus('»Lord of Mysteries« – Staffel 2 Start: Januar 2027 (OmU) Sprache: Deutsch, Chinesisch (UT)') === undefined)
pruefe('Gegenprobe: Tag ohne OmU („Start: 9. Januar 2027 Sprache: Deutsch“) bleibt verworfen', grund({ zitat: 'Start: 9. Januar 2027 Sprache: Deutsch, Japanisch (UT)' }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
pruefe('Gegenprobe: Tag mit anderer Klammer („9. Januar 2027 (Synchro)“) bleibt verworfen', grund({ zitat: 'Start: 9. Januar 2027 (Synchro) Sprache: Deutsch' }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
pruefe('Gegenprobe: Tag mit Klammer „(Simulcast)“ bleibt verworfen (Simulcast kann ein Dub sein, kein Beleg für Untertitel)', grund({ zitat: 'Start: 9. Januar 2027 (Simulcast) Sprache: Deutsch' }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
pruefe('Gegenprobe: Tag mit Klammer „(OmdU)“ bleibt verworfen (ohne Beleg nicht als OmU gelesen)', grund({ zitat: 'Start: 9. Januar 2027 (OmdU) Sprache: Deutsch' }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
pruefe('Gegenprobe: OmU-Tag und Synchro-Tag im selben Zitat: verworfen', grund({ zitat: 'Start: 9. Januar 2027 (OmU) Sprache: Deutsch, Synchro ab 16. Januar 2027' }) === 'Zitat nennt einen Tag (Termin, kein Fall ohne Tag)')
pruefe('„1. Halbjahr 2027“ ist kein Tag', grund({ zitat: 'Disc-Release: 1. Halbjahr 2027 Synchronstudio: G&G' }) === '')
pruefe('Zitat ohne Synchro: verworfen', grund({ zitat: 'Disc-Release: 2027' }) === 'Zitat nennt keine deutsche Synchro')
pruefe('verneinte Synchro: verworfen', grund({ zitat: 'Disc-Release: 2027, ohne deutsche Synchronfassung' }) === 'Zitat nennt keine deutsche Synchro', grund({ zitat: 'Disc-Release: 2027, ohne deutsche Synchronfassung' }))
pruefe('Titel nicht im Katalog: verworfen', grund({ titel: 'Fehlt 900099' }) === 'Titel nicht im Katalog')
pruefe('Titel mehrdeutig: verworfen mit beiden Kennungen', grund({ titel: 'Doppelt' }) === 'Titel mehrdeutig (900015, 900016)', grund({ titel: 'Doppelt' }))
pruefe('schon deutsche Fassung: verworfen', grund({ titel: 'Deutsch 900013' }) === 'Titel 900013 hat schon eine deutsche Fassung')
pruefe('schon eine Ankündigung: verworfen', grund({ titel: 'Angekündigt 900014' }) === 'Titel 900014 hat schon eine Ankündigung (data/ankuendigungen.yaml)')
pruefe('kein Anbieter, keine Plattform: verworfen', grund({ anbieter: null }) === 'kein Anbieter genannt')
const ausPlattform = urteileOhneTag(v({ anbieter: null, plattform: 'crunchyroll' }), katalog)
pruefe('ohne Anbieter, mit Plattform: Anbieter ist der Plattformname', 'anbieter' in ausPlattform && ausPlattform.anbieter === 'Crunchyroll', ausPlattform)

console.log('\nZweiter Artikel zum selben Titel:')
const ERSTER: SynchroEintrag = { anilistId: 900011, titel: 'Blüte 900011', anbieter: 'KSM', zeitraum: '2027', zitat: 'z', quelle: 'https://www.anime2you.de/news/900100/ksm/', stand: '2026-08-02' }
const zweiter = (veroeffentlicht: string, frueher: SynchroEintrag[]) =>
  urteileOhneTag(v({ quelle: 'https://www.anime2you.de/news/900101/herbst/', zitat: 'Disc-Release: Herbst 2027 Synchronstudio: Studio Hamburg', veroeffentlicht }), katalog, frueher)
const ABGELEHNT = { verworfen: 'Titel 900011 hat schon eine Ankündigung ohne Tag (https://www.anime2you.de/news/900100/ksm/)' }
pruefe('Geltende Ankündigung ohne Tag: zweiter Artikel verworfen, Grund nennt die erste Quelle', JSON.stringify(zweiter('2026-11-01T10:00:00+01:00', [ERSTER])) === JSON.stringify(ABGELEHNT), zweiter('2026-11-01T10:00:00+01:00', [ERSTER]))
pruefe('… am letzten Tag der ersten (29.02.2028) noch verworfen', 'verworfen' in zweiter('2028-02-29T10:00:00+01:00', [ERSTER]))
pruefe('… am Tag danach (01.03.2028) wieder ein Eintrag', 'anilistId' in zweiter('2028-03-01T10:00:00+01:00', [ERSTER]), zweiter('2028-03-01T10:00:00+01:00', [ERSTER]))
const OHNE_ZEITRAUM: SynchroEintrag = { ...ERSTER, zeitraum: undefined }
pruefe('Erste ohne Zeitraum gilt ein Jahr ab ihrem Tag: am 02.08.2027 verworfen', 'verworfen' in zweiter('2027-08-02T10:00:00+02:00', [OHNE_ZEITRAUM]), zweiter('2027-08-02T10:00:00+02:00', [OHNE_ZEITRAUM]))
pruefe('… am 03.08.2027 wieder ein Eintrag', 'anilistId' in zweiter('2027-08-03T10:00:00+02:00', [OHNE_ZEITRAUM]), zweiter('2027-08-03T10:00:00+02:00', [OHNE_ZEITRAUM]))
pruefe('Ankündigung eines anderen Titels stört nicht', 'anilistId' in zweiter('2026-11-01T10:00:00+01:00', [{ ...ERSTER, anilistId: 900012 }]))
pruefe('Ohne frühere Sätze: Eintrag (Herbst 2027)', JSON.stringify(zweiter('2026-11-01T10:00:00+01:00', [])) === JSON.stringify({ anilistId: 900011, anbieter: 'KSM', zeitraum: 'Herbst 2027', zitat: 'Disc-Release: Herbst 2027 Synchronstudio: Studio Hamburg' }))
const zweiArtikel = mkdtempSync(join(tmpdir(), 'synchro-ohne-tag-zwei-'))
try {
  mkdirSync(join(zweiArtikel, 'data'))
  const a2 = v({ quelle: 'https://www.anime2you.de/news/900101/herbst/', veroeffentlicht: '2026-11-01T10:00:00+01:00' })
  const imLauf = gibSynchroAnkuendigungenAb({ vorschlaege: [v(), a2], wurzel: zweiArtikel, katalog })
  pruefe('Zwei Artikel im selben Lauf: ein Eintrag, der zweite verworfen', imLauf.neu.length === 1 && imLauf.verworfen[0]?.verworfen === ABGELEHNT.verworfen, imLauf)
  const a3 = v({ quelle: 'https://www.anime2you.de/news/900102/winter/', veroeffentlicht: '2026-12-01T10:00:00+01:00' })
  const spaeterLauf = gibSynchroAnkuendigungenAb({ vorschlaege: [v(), a2, a3], wurzel: zweiArtikel, katalog })
  pruefe('Dritter Artikel im nächsten Lauf: gegen die Datei verworfen', spaeterLauf.neu.length === 0 && spaeterLauf.verworfen[0]?.verworfen === ABGELEHNT.verworfen, spaeterLauf)
  pruefe('Die Datei führt genau einen Eintrag für 900011 (eine Meldung)', synchroAnkuendigungenLaden(zweiArtikel).eintraege.filter((e) => e.anilistId === 900011).length === 1)
} finally {
  rmSync(zweiArtikel, { recursive: true, force: true })
}

console.log('\nAbgabe in die Datei:')
const KOPF = '# Kopf bleibt wörtlich\n\n- anilistId: 900012\n  titel: Blüte 900012\n  anbieter: KSM\n  zitat: alt\n  quelle: https://www.anime2you.de/news/900001/alt/\n  stand: "2026-07-01"'
const wurzel = mkdtempSync(join(tmpdir(), 'synchro-ohne-tag-'))
try {
  mkdirSync(join(wurzel, 'data'))
  const pfad = join(wurzel, 'data/synchro-ankuendigungen.yaml')
  writeFileSync(pfad, KOPF)
  const vorschlaege = [
    v(),
    v({ titel: 'Fehlt 900099' }),
    v(),
    v({ titel: 'Blüte 900012', quelle: 'https://www.anime2you.de/news/900001/alt/' }),
    v({ titel: 'Blüte 900010', art: 'sprachfassung' }),
    v({ titel: 'Blüte 900010', datum: '2027-01-28' }),
  ]
  const erst = gibSynchroAnkuendigungenAb({ vorschlaege, wurzel, katalog })
  const text1 = readFileSync(pfad, 'utf8')
  pruefe('Erster Lauf: 1 neu, 1 verworfen (Doppel im Lauf, schon geführter, Sprachfassung und mit Tag zählen nicht)', erst.neu.length === 1 && erst.verworfen.length === 1, erst)
  pruefe('Kopf und alter Satz bleiben wörtlich, Zeilenende ergänzt', text1.startsWith(`${KOPF}\n- `), text1.slice(0, KOPF.length + 4))
  const gelesen = synchroAnkuendigungenLaden(wurzel)
  pruefe('Der Lader liest 2 Einträge und 1 Verwurf, Stand = Tag des Artikels', gelesen.eintraege.length === 2 && gelesen.verworfen.length === 1 && gelesen.eintraege[1]!.stand === '2026-08-02', gelesen)
  const zweit = gibSynchroAnkuendigungenAb({ vorschlaege, wurzel, katalog })
  pruefe('Zweiter Lauf: nichts neu, Datei unverändert', zweit.neu.length === 0 && zweit.verworfen.length === 0 && readFileSync(pfad, 'utf8') === text1, zweit)
  const kaputt = () => gibSynchroAnkuendigungenAb({ vorschlaege: [v({ titel: 'Blüte 900010', quelle: 'http://unsicher.example/' })], wurzel, katalog })
  pruefe('Lader bricht nach dem Anhängen ab (quelle ohne https): Fehler geht weiter', wirft(kaputt, /quelle ist keine Adresse/))
  pruefe('… und der alte Stand steht wieder in der Datei', readFileSync(pfad, 'utf8') === text1)
  pruefe('Wartender Verwurf („Titel nicht im Katalog“) bleibt ohne Katalog beim zweiten Lauf ohne neuen Satz', zweit.verworfen.length === 0 && erst.verworfen[0]?.verworfen === 'Titel nicht im Katalog')
  pruefe('Bericht nennt Zahl, Eintrag und Grund', ohneTagBericht(erst).includes('### Synchro angekündigt ohne Tag: 1 neu, 1 verworfen') && ohneTagBericht(erst).includes('- Blüte 900011 (900011): KSM, 2027') && ohneTagBericht(erst).includes('verworfen, Titel nicht im Katalog'), ohneTagBericht(erst))
  pruefe('Bericht ohne Sätze ist leer', ohneTagBericht(zweit) === '')
  const nurNeu = ohneTagBericht({ neu: [{ titel: 'T', quelle: 'https://a.example/1', stand: '2026-08-02', anilistId: 900011, anbieter: 'KSM', zitat: 'z', zeitraum: '2027' }], verworfen: [] })
  pruefe('Bericht mit 1 neu, 0 verworfen: wörtlich', nurNeu === '\n### Synchro angekündigt ohne Tag: 1 neu, 0 verworfen\n- T (900011): KSM, 2027 — https://a.example/1\n', nurNeu)
  /* Dritter Lauf auf der Datei mit Zeilenende: keine Leerzeile dazwischen, langes Zitat bleibt eine Zeile. */
  const LANG = `mit deutscher Synchronfassung von Studio Hamburg ${'und weiteren Angaben zur Ausgabe '.repeat(3)}im Jahr 2027`
  gibSynchroAnkuendigungenAb({ vorschlaege: [v({ titel: 'Blüte 900010', quelle: 'https://www.anime2you.de/news/900102/lang/', zitat: LANG })], wurzel, katalog })
  const text3 = readFileSync(pfad, 'utf8')
  pruefe('Dritter Lauf: angehängt ohne Leerzeile', text3.startsWith(text1) && text3.slice(text1.length).startsWith('- '), text3.slice(text1.length - 20, text1.length + 20))
  pruefe(`Langes Zitat (${LANG.length} Zeichen) bleibt eine Zeile`, text3.includes(`  zitat: ${LANG}\n`), text3.slice(text1.length))

  console.log('\nLader:')
  const neu = mkdtempSync(join(tmpdir(), 'synchro-ohne-tag-leer-'))
  pruefe('Datei fehlt: keine Einträge, kein Fehler', synchroAnkuendigungenLaden(neu).eintraege.length === 0)
  mkdirSync(join(neu, 'data'))
  const erzeugt = gibSynchroAnkuendigungenAb({ vorschlaege: [v()], wurzel: neu, katalog })
  pruefe('Datei fehlt: der Leser legt sie an', erzeugt.neu.length === 1 && synchroAnkuendigungenLaden(neu).eintraege.length === 1)
  const neuText = readFileSync(join(neu, 'data/synchro-ankuendigungen.yaml'), 'utf8')
  pruefe('Neue Datei beginnt mit dem Satz, ohne Leerzeile davor', neuText.startsWith('- '), neuText.slice(0, 20))
  rmSync(neu, { recursive: true, force: true })
  const satz = (zeilen: string): (() => unknown) => () => {
    writeFileSync(pfad, zeilen)
    return synchroAnkuendigungenLaden(wurzel)
  }
  const GUT = '- anilistId: 900011\n  titel: T\n  anbieter: KSM\n  zitat: z\n  quelle: https://a.example/1\n  stand: "2026-08-02"\n'
  pruefe('Gültiger Satz wird gelesen', !wirft(satz(GUT), /./))
  pruefe('Unbekanntes Feld (Tippfehler „zeitram“) bricht ab', wirft(satz(`${GUT}  zeitram: "2027"\n`), /unbekanntes Feld zeitram/))
  pruefe('Jahr ohne Anführungszeichen (Zahl) bricht ab', wirft(satz(`${GUT}  zeitraum: 2027\n`), /zeitraum ist kein Text/))
  pruefe('Stand ohne Anführungszeichen (Datum) bricht ab', wirft(satz(GUT.replace('"2026-08-02"', '2026-08-02')), /stand ist kein JJJJ-MM-TT/))
  pruefe('Artikel und Titel doppelt bricht ab', wirft(satz(GUT + GUT), /doppelt/))
  pruefe('Verworfen und Eintrag zugleich bricht ab', wirft(satz(`${GUT}  verworfen: x\n`), /verworfen und Eintrag zugleich/))
  pruefe('Eintrag ohne anbieter bricht ab', wirft(satz(GUT.replace('  anbieter: KSM\n', '')), /anbieter fehlt/))
  const meldung = (f: () => unknown): string => {
    try {
      f()
      return ''
    } catch (fehler) {
      return (fehler as Error).message
    }
  }
  const ZWEITER = '- anilistId: 900012\n  titel: T2\n  anbieter: KSM\n  zitat: z\n  quelle: https://a.example/2\n  stand: "2026-08-03"\n  zeitraum: "2027"\n'
  // Ohne Ordnerpräfix: check-workflows liest ein Literal mit Ordner als Schreibziel der Pipeline.
  const WO2 = '/synchro-ankuendigungen.yaml, Satz 2'
  pruefe('Zwei unbekannte Felder: beide mit Komma genannt', meldung(satz(`${GUT}  zeitram: x\n  anbietr: y\n`)).endsWith(': unbekanntes Feld zeitram, anbietr'), meldung(satz(`${GUT}  zeitram: x\n  anbietr: y\n`)))
  pruefe('Satz 2 ohne titel: Ort und Grund wörtlich', meldung(satz(GUT + ZWEITER.replace('  titel: T2\n', ''))).endsWith(`${WO2} (?): titel fehlt`), meldung(satz(GUT + ZWEITER.replace('  titel: T2\n', ''))))
  pruefe('Satz 2 ohne anilistId: Ort und Grund wörtlich', meldung(satz(GUT + ZWEITER.replace('- anilistId: 900012\n  titel', '- titel'))).endsWith(`${WO2} (T2): anilistId fehlt`), meldung(satz(GUT + ZWEITER.replace('- anilistId: 900012\n  titel', '- titel'))))
  pruefe('Stand als Text in anderer Form („02.08.2026“) bricht ab', wirft(satz(GUT.replace('"2026-08-02"', '"02.08.2026"')), /stand ist kein JJJJ-MM-TT/))
  pruefe('Eintrag ohne zitat bricht ab', wirft(satz(GUT.replace('  zitat: z\n', '')), /zitat fehlt/))
  pruefe('Datei ohne Liste bricht ab', wirft(satz('a: 1\n'), /keine Liste/))
  writeFileSync(pfad, `${GUT}${ZWEITER}- titel: T3\n  quelle: https://a.example/3\n  stand: "2026-08-04"\n  verworfen: Grund\n`)
  const zwei = synchroAnkuendigungenLaden(wurzel)
  const erwartet = {
    eintraege: [
      { titel: 'T', quelle: 'https://a.example/1', stand: '2026-08-02', anilistId: 900011, anbieter: 'KSM', zitat: 'z' },
      { titel: 'T2', quelle: 'https://a.example/2', stand: '2026-08-03', anilistId: 900012, anbieter: 'KSM', zitat: 'z', zeitraum: '2027' },
    ],
    verworfen: [{ titel: 'T3', quelle: 'https://a.example/3', stand: '2026-08-04', verworfen: 'Grund' }],
  }
  pruefe('Lader: Einträge (mit und ohne Zeitraum) und Verwurf vollständig', JSON.stringify(zwei) === JSON.stringify(erwartet) && !('zeitraum' in zwei.eintraege[0]!), zwei)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('\nVerwurf wartet auf den Katalog:')
const spaet = mkdtempSync(join(tmpdir(), 'synchro-ohne-tag-spaet-'))
try {
  mkdirSync(join(spaet, 'data'))
  const spaetPfad = join(spaet, 'data/synchro-ankuendigungen.yaml')
  const fehlt = v({ titel: 'Später 900030', quelle: 'https://www.anime2you.de/news/900130/spaet/' })
  const deutsch = v({ titel: 'Deutsch 900013', quelle: 'https://www.anime2you.de/news/900131/deutsch/' })
  const doppelt = v({ titel: 'Doppelt', quelle: 'https://www.anime2you.de/news/900132/doppelt/' })
  const lauf = (k: typeof katalog) => gibSynchroAnkuendigungenAb({ vorschlaege: [fehlt, deutsch, doppelt], wurzel: spaet, katalog: k })
  const r1 = lauf(katalog)
  pruefe('Lauf 1: drei Verwürfe (nicht im Katalog, schon Deutsch, mehrdeutig)', r1.neu.length === 0 && r1.verworfen.length === 3, r1)
  const text1 = readFileSync(spaetPfad, 'utf8')
  const r2 = lauf(katalog)
  pruefe('Lauf 2, Katalog unverändert: neu bewertet, aber kein Satz dazu, Datei unverändert', r2.neu.length === 0 && r2.verworfen.length === 0 && readFileSync(spaetPfad, 'utf8') === text1, r2)
  /* Jetzt stehen alle drei im Katalog: 900030 neu, 900013 ohne Deutsch, „Doppelt“ nur noch einmal. */
  const spaeter = [...katalog.filter((t) => t.id !== 900013 && t.id !== 900016), { id: 900030, titleDe: 'Später 900030', streams: [] }, { id: 900013, titleDe: 'Deutsch 900013', streams: [] }]
  const r3 = lauf(spaeter)
  pruefe('Lauf 3, Titel jetzt im Katalog: Einträge 900030 und 900015, „schon Deutsch“ bleibt endgültig', JSON.stringify(r3.neu.map((e) => e.anilistId)) === '[900030,900015]' && r3.verworfen.length === 0, r3)
  const geladen = synchroAnkuendigungenLaden(spaet)
  pruefe('Der Lader: Einträge ersetzen die wartenden Verwürfe, der endgültige bleibt', geladen.eintraege.length === 2 && JSON.stringify(geladen.verworfen.map((s) => s.titel)) === '["Deutsch 900013"]', geladen)
  pruefe('Die Datei hängt nur an (Lauf-1-Stand bleibt wörtlich am Anfang)', readFileSync(spaetPfad, 'utf8').startsWith(text1))
  const text3 = readFileSync(spaetPfad, 'utf8')
  const r4 = lauf(spaeter)
  pruefe('Lauf 4: nichts neu, Datei unverändert', r4.neu.length === 0 && r4.verworfen.length === 0 && readFileSync(spaetPfad, 'utf8') === text3, r4)
  const SATZ = (verworfen?: string) =>
    `- titel: T\n  quelle: https://a.example/1\n  stand: "2026-08-02"\n${verworfen ? `  verworfen: ${verworfen}\n` : '  anilistId: 900011\n  anbieter: KSM\n  zitat: z\n'}`
  const lade = (text: string) => () => {
    writeFileSync(spaetPfad, text)
    return synchroAnkuendigungenLaden(spaet)
  }
  pruefe('Lader: Eintrag nach wartendem Verwurf (mehrdeutig) ersetzt ihn', !wirft(lade(SATZ('Titel mehrdeutig (1, 2)') + SATZ()), /./) && lade(SATZ('Titel mehrdeutig (1, 2)') + SATZ())().verworfen.length === 0)
  pruefe('Lader: Eintrag nach endgültigem Verwurf bricht ab', wirft(lade(SATZ('Zitat nennt keine deutsche Synchro') + SATZ()), /doppelt/))
  pruefe('Lader: zweiter wartender Verwurf bricht ab', wirft(lade(SATZ('Titel nicht im Katalog') + SATZ('Titel nicht im Katalog')), /doppelt/))
  pruefe('Lader: wartender Verwurf nach Eintrag bricht ab', wirft(lade(SATZ() + SATZ('Titel nicht im Katalog')), /doppelt/))
  pruefe('Lader: Eintrag nach Eintrag bricht ab', wirft(lade(SATZ() + SATZ()), /doppelt/))
  pruefe('Lader: unbekannte Plattform am Verwurf bricht ab, Fehler nennt den Satz', wirft(lade(`${SATZ('Titel nicht im Katalog')}  plattform: yutube\n`), /, Satz 1 \(T\): plattform „yutube“ unbekannt$/))
  pruefe('Lader: bekannte Plattform am Verwurf geht durch', lade(`${SATZ('Titel nicht im Katalog')}  plattform: youtube\n`)().verworfen[0]?.plattform === 'youtube')
  /* Der Vorschlag fällt nach 90 Tagen aus dem Anime2You-Bestand: der wartende Verwurf trägt Zitat und Weg selbst. */
  writeFileSync(spaetPfad, '')
  const mitWeg = v({ titel: 'Später 900032', quelle: 'https://www.anime2you.de/news/900133/weg/', anbieter: null, plattform: 'youtube' })
  gibSynchroAnkuendigungenAb({ vorschlaege: [fehlt, deutsch, doppelt, mitWeg], wurzel: spaet, katalog })
  const gespeichert = synchroAnkuendigungenLaden(spaet).verworfen.map((s) => [s.titel, s.zitat ?? null, s.anbieter ?? null, s.plattform ?? null])
  const sollGespeichert = [
    ['Später 900030', fehlt.zitat, 'KSM', null],
    ['Deutsch 900013', null, null, null],
    ['Doppelt', doppelt.zitat, 'KSM', null],
    ['Später 900032', mitWeg.zitat, null, 'youtube'],
  ]
  pruefe('Wartende Verwürfe tragen Zitat, Anbieter und Plattform, der endgültige nichts davon', JSON.stringify(gespeichert) === JSON.stringify(sollGespeichert), gespeichert)
  const ohneVorschlag = gibSynchroAnkuendigungenAb({ vorschlaege: [], wurzel: spaet, katalog: spaeter })
  const sollNeu = [[900030, 'KSM', '2026-08-02', fehlt.zitat], [900015, 'KSM', '2026-08-02', doppelt.zitat]]
  const istNeu = ohneVorschlag.neu.map((e) => [e.anilistId, e.anbieter, e.stand, e.zitat])
  pruefe('Ohne Vorschlag, Titel jetzt im Katalog: Einträge aus den wartenden Verwürfen (Zitat, Anbieter, Tag der Quelle)', JSON.stringify(istNeu) === JSON.stringify(sollNeu) && !ohneVorschlag.verworfen.length, ohneVorschlag)
  const ausDatei = (zeilen: string) => {
    writeFileSync(spaetPfad, zeilen)
    return gibSynchroAnkuendigungenAb({ vorschlaege: [], wurzel: spaet, katalog })
  }
  const ZWILLING = `- titel: Zwilling\n  quelle: https://a.example/2\n  stand: "2026-08-02"\n  verworfen: Titel mehrdeutig (900017, 900018, 900019)\n  zitat: "${ZITAT}"\n  anbieter: KSM\n`
  const mitPlattform = ausDatei(`${ZWILLING}  plattform: crunchyroll\n`)
  pruefe('Ohne Vorschlag: die Plattform am Verwurf entscheidet den Namensgleichen (900018)', mitPlattform.neu.map((e) => e.anilistId).join() === '900018', mitPlattform)
  const ohnePlattform = ausDatei(ZWILLING)
  pruefe('… ohne Plattform bleibt er mehrdeutig, die Datei unverändert', !ohnePlattform.neu.length && readFileSync(spaetPfad, 'utf8') === ZWILLING, ohnePlattform)
  const ohneZitat = ausDatei(`${ZWILLING.replace(/ {2}zitat: .*\n/, '')}  plattform: crunchyroll\n`)
  pruefe('Ohne Vorschlag und ohne Zitat am Verwurf: kein Eintrag', !ohneZitat.neu.length, ohneZitat)
  const endgueltig = ausDatei(`${ZWILLING.replace(/verworfen: .*/, 'verworfen: Zitat nennt keine deutsche Synchro')}  plattform: crunchyroll\n`)
  pruefe('Ohne Vorschlag: ein endgültiger Verwurf mit Zitat bleibt endgültig', !endgueltig.neu.length, endgueltig)
} finally {
  rmSync(spaet, { recursive: true, force: true })
}

console.log('\nGeltende Ankündigung je Titel:')
const e = (anilistId: number, stand: string, zeitraum?: string): SynchroEintrag => ({ anilistId, titel: 'T', anbieter: `A${stand}`, zitat: 'z', quelle: 'https://a.example/', stand, ...(zeitraum ? { zeitraum } : {}) })
const je = (heute: string) => geltendeJeTitel([e(900021, '2026-09-01', '2027'), e(900021, '2026-08-01', '2027'), e(900022, '2026-08-02')], heute)
pruefe('Die neueste Quelle gewinnt (unabhängig von der Reihenfolge in der Datei)', je('2027-06-01').get(900021)?.anbieter === 'A2026-09-01', je('2027-06-01').get(900021))
const umgekehrt = geltendeJeTitel([e(900021, '2026-08-01', '2027'), e(900021, '2026-09-01', '2027')], '2027-06-01').get(900021)
pruefe('… auch in umgekehrter Reihenfolge', umgekehrt?.anbieter === 'A2026-09-01', umgekehrt)
pruefe('Ohne Feld anilistId/titel/zitat im Titel', JSON.stringify(Object.keys(je('2027-06-01').get(900021) ?? {}).sort()) === JSON.stringify(['anbieter', 'quelle', 'stand', 'zeitraum']))
pruefe('„2027“ gilt am 29.02.2028 noch', je('2028-02-29').has(900021))
pruefe('„2027“ gilt am 01.03.2028 nicht mehr', !je('2028-03-01').has(900021))
pruefe('ohne Zeitraum gilt ein Jahr ab Quelle: 02.08.2027 ja, 03.08.2027 nein', je('2027-08-02').has(900022) && !je('2027-08-03').has(900022))

console.log('\nWächter als Prozess:')
const tsx = resolve('node_modules/tsx/dist/cli.mjs')
const waechter = resolve('pipeline/check-synchro-ohne-tag.ts')
function waechterLauf(yamlText: string | null, vorschlaege: GespeicherterVorschlag[]): { status: number | null; aus: string } {
  const w = mkdtempSync(join(tmpdir(), 'synchro-ohne-tag-waechter-'))
  try {
    mkdirSync(join(w, 'data/proposals'), { recursive: true })
    if (yamlText !== null) writeFileSync(join(w, 'data/synchro-ankuendigungen.yaml'), yamlText)
    writeFileSync(join(w, 'data/proposals/anime2you-extraktion.json'), JSON.stringify({ gelesen: {}, vorschlaege }))
    const r = spawnSync(process.execPath, [tsx, waechter], { cwd: w, encoding: 'utf8', timeout: 60000, windowsHide: true })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
const andere = v({ titel: 'Blüte 900010', art: 'sprachfassung' })
const VERWURF = `- titel: Blüte 900011\n  quelle: https://www.anime2you.de/news/900100/ksm/\n  stand: "2026-08-02"\n  verworfen: Grund\n`
const ohneDatei = waechterLauf(null, [v(), andere])
pruefe('Wächter: Datei fehlt → Exit 1 mit Grund', ohneDatei.status === 1 && ohneDatei.aus.includes('/synchro-ankuendigungen.yaml fehlt'), ohneDatei)
const liegt = waechterLauf('', [v(), andere])
pruefe('Wächter: Vorschlag der Klasse ohne Satz → Exit 1, Titel und Artikel genannt', liegt.status === 1 && liegt.aus.includes('Blüte 900011 (https://www.anime2you.de/news/900100/ksm/)'), liegt)
const keineVorschlaege = waechterLauf(VERWURF, [])
pruefe('Wächter: keine Vorschläge gelesen → Exit 1 (blind)', keineVorschlaege.status === 1 && keineVorschlaege.aus.includes('keine Vorschläge gelesen'), keineVorschlaege)
const gefuehrt = waechterLauf(VERWURF, [v(), andere])
pruefe('Wächter: Vorschlag mit Verwurf geführt → Exit 0, Zeile mit Zahlen', gefuehrt.status === 0 && gefuehrt.aus.includes('2 Vorschläge, 1 deutsch ohne Tag (Disc/Ankündigung); Datei: 0 Einträge, 1 verworfen (0 davon warten auf den Katalog); 0 offen'), gefuehrt)
const WARTEND = VERWURF.replace('verworfen: Grund', 'verworfen: Titel nicht im Katalog')
const wartet = waechterLauf(`${WARTEND}  zitat: z\n`, [v(), andere])
pruefe('Wächter: wartender Verwurf zählt als geführt und steht in der Zeile', wartet.status === 0 && wartet.aus.includes('Datei: 0 Einträge, 1 verworfen (1 davon warten auf den Katalog); 0 offen'), wartet)
const wartetOhneZitat = waechterLauf(WARTEND, [v(), andere])
pruefe('Wächter: wartender Verwurf ohne Zitat → Exit 1, Titel genannt', wartetOhneZitat.status === 1 && wartetOhneZitat.aus.includes('trägt sein Zitat') && wartetOhneZitat.aus.includes('Blüte 900011 (https://www.anime2you.de/news/900100/ksm/)'), wartetOhneZitat)

console.log(verletzt === 0 ? '\nSynchro ohne Tag, Leser: alle Zusicherungen halten.' : `\nSynchro ohne Tag, Leser: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
