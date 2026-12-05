/**
 * Zusicherungen für die Erweiterung des Sammelartikel-Lesers (Scheibe 2, Auftrag „Anime2You automatisch lesen“, 05.12.2026):
 * Disc-Tabellen, Verschiebungslisten, TV-Guide-Zeilen und die Felder `Sendezeit:`, `Verfügbar ab:`, `Verfügbar bis:`, Doppelzeit
 * (OmU/Dub), Pluto TV und JustWatch TV. Fixtures: die Volltexte aus den Router- und Regel-Fällen (`tools/anime2you-*-faelle.json`);
 * wo kein Volltext im Repo liegt (Sendezeit, Verfügbar ab, Doppelzeit, Pluto), tragen die Zeilen den Wortlaut der Claude-Zitate
 * aus `data/proposals/anime2you-extraktion.json` (Artikel 1068951, ProSieben-MAXX- und RTL+-Meldungen).
 *
 * Aufruf: npx tsx pipeline/check-sammelartikel-tabellen.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { aussagenAusAnime2You } from './lib/aussagen-anime2you.ts'
import { zeitenAus, type Aussage, type Verwerfungen } from './lib/aussagen.ts'
import { aussageId } from './lib/sammelartikel-lauf.ts'
import { montagDerKw, senderAusUeberschrift, titelUndZusatz } from './lib/aussagen-tabellen.ts'
import { bestandZu } from './lib/aussagen-abgleich.ts'
import { aussagenAusArtikel, verwerfungenDesLaufs, verworfenZeile, vorschlagsdatei } from './lib/sammelartikel-lauf.ts'

interface Fixture { id: string; text: string }
const FIXTURES = ['tools/anime2you-router-faelle.json', 'tools/anime2you-router-tv-disc-faelle.json', 'tools/anime2you-regel-faelle.json']
  .flatMap((d) => JSON.parse(readFileSync(d, 'utf8')) as Fixture[])

/** Der Volltext eines Artikels wie im Lauf: getrimmte, nichtleere Zeilen; Überschrift = erste Zeile. */
function lies(id: string, zaehler: Verwerfungen = {}): Aussage[] {
  const f = FIXTURES.find((x) => x.id === id)
  assert.ok(f, `Fixture ${id} fehlt`)
  const zeilen = f.text.split('\n').map((z) => z.trim()).filter(Boolean)
  const veroeffentlicht = /^Veröffentlicht: (\d{4}-\d{2}-\d{2})/m.exec(f.text)![1]!
  return aussagenAusAnime2You(zeilen, { url: `https://www.anime2you.de/news/${id}/x/`, veroeffentlicht, ueberschrift: zeilen[0]! }, zaehler)
}

function kurz(zeilen: string[], ueberschrift: string, veroeffentlicht: string, zaehler: Verwerfungen = {}): Aussage[] {
  return aussagenAusAnime2You(zeilen, { url: 'https://www.anime2you.de/news/1/x/', veroeffentlicht, ueberschrift }, zaehler)
}

/** Der Zähler ist genau diese Auslassungen, nichts sonst (eine Kopie, damit `assert` den Typ nicht verengt). */
const zaehlt = (z: Verwerfungen, erwartet: Verwerfungen, text?: string) => assert.deepEqual({ ...z }, erwartet, text)

const nach = (liste: Aussage[], titel: string, zusatz?: string) => {
  const a = liste.find((x) => x.titel === titel && x.zusatz === zusatz)
  assert.ok(a, `${titel}${zusatz ? ` – ${zusatz}` : ''} fehlt (${liste.map((x) => x.titel).join(', ')})`)
  return a
}

// --- Einheiten (kein Artikel nötig) -------------------------------------------------------------
assert.equal(montagDerKw(44, 2026), '2026-10-26', 'KW 44/2026 beginnt am Montag, 26. Oktober')
assert.equal(montagDerKw(1, 2026), '2025-12-29', 'KW 1/2026 beginnt im Vorjahr (der 4. Januar liegt in ihr)')
assert.equal(montagDerKw(53, 2026), '2026-12-28', '2026 hat 53 Kalenderwochen')
assert.equal(montagDerKw(1, 2024), '2024-01-01', 'KW 1/2024: der 4. Januar ist ein Donnerstag, der Montag davor der 1. Januar')
assert.deepEqual(titelUndZusatz('Pokémon: XY (Staffel 17 bis 19)'), { titel: 'Pokémon: XY', zusatz: 'Staffel 17 bis 19' })
assert.deepEqual(titelUndZusatz('Neon Genesis Evangelion (Special Edition)'), { titel: 'Neon Genesis Evangelion', zusatz: 'Special Edition' })
assert.deepEqual(titelUndZusatz('Kaiju No.8 – Staffel 2 (Komplettbox)'), { titel: 'Kaiju No.8', zusatz: 'Staffel 2 (Komplettbox)' })
assert.deepEqual(titelUndZusatz('Strike Witches (Staffel 2) – Vol. 2 (Limited Edition)'), { titel: 'Strike Witches (Staffel 2)', zusatz: 'Vol. 2 (Limited Edition)' })
assert.deepEqual(titelUndZusatz('Bleach: Thousand-Year Blood War III (Komplettbox)'), { titel: 'Bleach: Thousand-Year Blood War III', zusatz: 'Komplettbox' }, 'ein Bindestrich ohne Leerzeichen trennt nicht')
assert.deepEqual(titelUndZusatz('Dororo'), { titel: 'Dororo' })
assert.deepEqual(titelUndZusatz('Titel – Vol. 1 (Staffel 2)'), { titel: 'Titel', zusatz: 'Vol. 1 (Staffel 2)' }, 'Klammer bleibt am Zusatz, wenn schon einer da ist')
assert.equal(senderAusUeberschrift('TOGGO plus zeigt neue Folgen'), 'TOGGO plus', 'der längere Sendername gewinnt')
assert.equal(senderAusUeberschrift('ProSieben MAXX kündigt an'), 'ProSieben MAXX')
assert.equal(senderAusUeberschrift('Whisky und Anime'), undefined, 'ganzes Wort: „Sky“ in „Whisky“ ist kein Sender')
assert.deepEqual(zeitenAus('um 18:00 Uhr (Sub)'), { zeitOmu: '18:00' })
assert.deepEqual(zeitenAus('um 9:05 Uhr (Synchro) und 8:00 Uhr (OmU)'), { zeit: '09:05', zeitOmu: '08:00' }, 'Synchro gilt wie Dub')
assert.equal(senderAusUeberschrift('Skyline Anime'), undefined, 'ganzes Wort: „Sky“ am Anfang von „Skyline“')
assert.equal(senderAusUeberschrift('toggo plus zeigt neue Folgen'), 'TOGGO plus', 'Groß- und Kleinschreibung egal')
assert.deepEqual(zeitenAus('Jeden Samstag um 16:00 Uhr (OmU) und 17:00 Uhr (Dub)'), { zeit: '17:00', zeitOmu: '16:00' })
assert.deepEqual(zeitenAus('Jeden Samstag um 17:00 Uhr (Dub) und 16:00 Uhr (OmU)'), { zeit: '17:00', zeitOmu: '16:00' }, 'die Reihenfolge entscheidet nicht')
assert.deepEqual(zeitenAus('Jeden Freitag um 18:00 Uhr (OmU)'), { zeitOmu: '18:00' }, 'eine einzelne OmU-Zeit ist keine deutsche Zeit')
assert.deepEqual(zeitenAus('Jeden Freitag um 9:05 Uhr (Synchro)'), { zeit: '09:05' })
assert.deepEqual(zeitenAus('Jeden Mittwoch um 19:15 Uhr'), { zeit: '19:15' }, 'ohne Vermerk bleibt es die erste Zeit wie bisher')
assert.deepEqual(zeitenAus('Jeden Mittwoch'), {})

// --- Disc-Tabelle „Titel Termin Format“ (1066085, AKIBA PASS SHOP) -----------------------------
{
  const z: Verwerfungen = {}
  const disc = lies('1066085', z)
  assert.equal(disc.length, 7, 'sieben Disc-Neuheiten, sieben Aussagen')
  zaehlt(z, {}, 'nichts verworfen')
  assert.equal(new Set(disc.map((a) => aussageId(a))).size, 7, 'jede Zeile hat ihre eigene Kennung')
  const eva = nach(disc, 'Neon Genesis Evangelion', 'Special Edition')
  assert.deepEqual([eva.art, eva.datum, eva.format, eva.verlag, eva.plattformen, eva.quelle.leser], ['disc', '2027-02-05', 'Blu-ray', 'LEONINE Anime', ['disc'], 'anime2you-tabelle'], 'Jahr 2027, weil der Artikel vom Oktober 2026 „05.02.“ nennt')
  assert.match(eva.gruende.join(' '), /Jahr aus dem Artikeltag ergänzt/)
  assert.equal(eva.zitat, 'Neon Genesis Evangelion (Special Edition) 05.02. Blu-ray', 'das Zitat ist die Zeile des Artikels')
  const gold = nach(disc, 'Pokémon: Gold und Silber', 'Staffel 3 bis 5')
  assert.deepEqual([gold.datum, gold.format, gold.verlag, gold.datumBedeutung], ['2026-12-18', 'DVD', 'polyband anime', 'genannt'])
  assert.ok(disc.every((a) => a.deutsch === 'unklar' && a.zeit === undefined && a.folgen === undefined), 'eine Disc-Tabelle sagt nichts über Sprache, Uhrzeit oder Folgen')
}

// --- Verschiebungsliste „Titel Alt Neu“ (1068595, Black-Friday-Verschiebungen) ------------------
{
  const z: Verwerfungen = {}
  const v = lies('1068595', z)
  assert.equal(v.length, 28, '28 Disc-Termine, 28 Aussagen (der Artikel nennt 28)')
  assert.equal(new Set(v.map((a) => aussageId(a))).size, 28, 'Bleach Komplettbox und Limited Edition kollidieren nicht')
  const sailor = nach(v, 'Sailor Moon', 'Staffel 2 (Limited Steelbook Edition)')
  assert.deepEqual([sailor.art, sailor.altDatum, sailor.datum, sailor.verlag], ['disc-verschoben', '2026-11-06', '2026-11-20', 'Crunchyroll'])
  const kubo = nach(v, 'Kubo Won’t Let Me Be Invisible', 'Staffel 1 (Komplettbox)')
  assert.deepEqual([kubo.altDatum, kubo.datum, kubo.verlag], ['2026-11-09', '2026-12-10', 'KSM Anime'], 'Verlagskopf wechselt mit der Tabelle')
  assert.equal(nach(v, 'Virgin Road', 'Vol. 3 (Limited Edition)').datum, '2027-01-29', 'Januar nach einem Novemberartikel = nächstes Jahr')
  assert.equal(nach(v, 'Bitte zieh dich an, Takamine!', 'Vol. 1 (Limited Edition mit Sammelschuber)').verlag, 'AniMoon Publishing')
  /* Kaiju: alt „07.05.“ läge ohne Jahr mehr als 60 Tage vor dem Artikel — ohne belegtes Jahr kein Tag (der Fehler, den Claude bei 1061001 machte). */
  const kaiju = nach(v, 'Kaiju No.8', 'Staffel 2 (Komplettbox)')
  assert.deepEqual([kaiju.datum, kaiju.altDatum], ['2027-03-05', undefined])
  assert.equal(z['disc-verschoben-alt-jahr-unsicher'], 1)
  /* Bleach: nur Jahre („2026 2027“) — kein Tag, kein erfundener Monat. */
  const bleach = nach(v, 'Bleach', 'Vol. 1 (Bankai Edition)')
  assert.deepEqual([bleach.datum, bleach.altDatum], [undefined, undefined])
  assert.match(bleach.gruende.join(' '), /kein Tag genannt/)
  assert.match(bleach.gruende.join(' '), /alter Termin ohne belegten Tag/)
  assert.equal(sailor.gruende.some((g) => /alter Termin/.test(g)), false, 'Sailor Moon nennt beide Termine')
  assert.deepEqual([z['disc-verschoben-nur-jahr'], z['disc-verschoben-alt-nur-jahr']], [4, 4], 'vier Bleach-Zeilen, je neuer und alter Wert')
  assert.equal(Object.values(z).reduce((s, n) => s + n, 0), 9, 'nur diese Auslassungen, sonst nichts')
}

// --- TV-Guide-Zeilen (1063795, KW 44/2026) ------------------------------------------------------
{
  const z: Verwerfungen = {}
  const tv = lies('1063795', z)
  assert.equal(tv.length, 6, 'sechs Schnellüberblick-Zeilen; das Tagesraster darunter ist eine andere Form')
  zaehlt(z, {})
  const hell = nach(tv, 'Hell’s Paradise')
  assert.deepEqual([hell.art, hell.sender, hell.folge, hell.datum, hell.datumBedeutung, hell.zeit, hell.plattformen], ['tv', 'ProSieben FUN', 'Folge 7-8', '2026-10-26', 'abgeleitet-kw', '20:55', ['tv']])
  assert.match(hell.gruende.join(' '), /abgeleitet: KW 44\/2026 und Montag/)
  assert.equal(hell.deutsch, 'unklar')
  assert.equal(hell.folgen, undefined, 'Folgenzahl nur, wo „komplett“ steht')
  assert.equal(nach(tv, 'Beyblade X').sender, 'TOGGO plus', 'der längere Sendername gewinnt gegen TOGGO')
  assert.deepEqual([nach(tv, 'Pokémon Horizonte: Gute Aussichten').datum, nach(tv, 'Pokémon Horizonte: Gute Aussichten').sender], ['2026-10-31', 'TOGGO'], 'Samstag = Montag + 5')
  const letzte = nach(tv, 'One Piece')
  assert.deepEqual([letzte.folge, letzte.datum, letzte.zeit], ['Letzte Folge (1122)', '2026-10-29', '18:30'], '„… am Donnerstag um 18:30 Uhr“')
  assert.equal(hell.zitat, 'Hell’s Paradise\nProSieben FUN · Folge 7-8 · Montag um 20:55 Uhr', 'Zitat: Titelzeile und Zeile des Artikels')
  assert.equal(hell.konfidenz, 0.5, 'Sprache nicht genannt → 0,5')
  const log = nach(tv, 'One Piece Characters Log')
  assert.match(log.gruende.join(' '), /Titel trägt „\(OmU\)“/)
  assert.equal(log.konfidenz, 0.8, 'abgeleiteter Tag, aber Sprache belegt (nein): schwächstes Glied ist der abgeleitete Tag')
  assert.deepEqual([log.deutsch, log.folge, log.datum, log.zeit], ['nein', undefined, '2026-10-29', '18:55'], '„(OmU)“ im Titel: nicht deutsch; „Ab Donnerstag“ ohne Folgenangabe')
}

// --- Verwerfungspfade des TV-Guides --------------------------------------------------------------
{
  const z: Verwerfungen = {}
  const tv = kurz([
    'Pay-TV-Premiere', 'Dororo', 'ProSieben FUN · Folge 7-8 · Montag um 21:45 Uhr',
    'Neue Folge', 'ProSieben MAXX · Folge 3 · jeden Tag um 20:15 Uhr',
    'Pay-TV-Premiere', 'ProSieben MAXX · Folge 9 · Dienstag um 10:00 Uhr',
    'Neue Folge', 'Dororo', 'ProSieben FUN · Folge 9 · Dienstag um 22:00 Uhr',
  ], 'TV-Guide: Anime im deutschen Fernsehen in KW 44/2026', '2026-10-25', z)
  assert.equal(tv.length, 1, 'Dororo einmal: die zweite Zeile desselben Titels ergänzt nur das Zitat')
  assert.match(tv[0]!.zitat, /Montag um 21:45[\s\S]*Dienstag um 22:00/)
  zaehlt(z, { 'tv-zeile-unlesbar': 1, 'tv-zeile-ohne-titel': 1, 'tv-doppelt-im-artikel': 1 }, 'jede ausgelassene Zeile mit Grund gezählt')
  const ohneKw = kurz(['Dororo', 'ProSieben FUN · Folge 7-8 · Montag um 21:45 Uhr'], 'TV-Guide: Anime im Fernsehen', '2026-10-25', z)
  assert.deepEqual([ohneKw[0]!.datum, ohneKw[0]!.zeit, ohneKw[0]!.datumBedeutung], [undefined, '21:45', undefined], 'ohne Kalenderwoche kein Tag, aber die Zeile bleibt')
  assert.equal(z['tv-ohne-kalenderwoche'], 1)
  assert.match(ohneKw[0]!.gruende.join(' '), /Tag nicht ableitbar/)
}

// --- Verwerfungspfade der Tabellen ---------------------------------------------------------------
{
  const z: Verwerfungen = {}
  const t = kurz([
    'LEONINE Anime:', 'Titel Termin Format',
    'Eins (Special Edition) 05.02. Blu-ray',
    'Zeile ohne Datum',
    'Zwei (Staffel 2) 18.12. DVD',
    'Zwei (Staffel 2) 18.12. DVD',
    'Hinweis: Preise inklusive Mehrwertsteuer',
    'Drei 19.12. DVD',
  ], 'Disc-Neuheiten', '2026-10-31', z)
  assert.deepEqual(t.map((a) => a.titel), ['Eins', 'Zwei'], 'Zeile nach „Hinweis:“ gehört nicht mehr zur Tabelle')
  zaehlt(z, { 'disc-zeile-unlesbar': 1, 'disc-doppelt-im-artikel': 1 })
  const ohneKopf = kurz(['Eins (Special Edition) 05.02. Blu-ray', 'Zwei (Staffel 2) 18.12. DVD'], 'Disc-Neuheiten', '2026-10-31')
  assert.equal(ohneKopf.length, 0, 'ohne „Titel Termin Format“ ist eine Zeile mit Datum keine Tabelle')
  const ohneVerlag = kurz(['Titel Termin Format', 'Eins 05.02. Blu-ray'], 'Disc-Neuheiten', '2026-10-31', z)
  assert.equal(ohneVerlag[0]!.verlag, undefined)
  assert.equal(z['tabelle-ohne-verlagskopf'], 1)
  /* Jahresprobe: genau 60 Tage vor dem Artikel gilt noch, 61 nicht; ein genanntes Jahr ist nie unsicher. */
  const probe = kurz(['Neu:', 'Titel Termin Format', 'Sechzig 07.09. DVD', 'Einundsechzig 06.09. DVD', 'Mit Jahr 07.05.2026 DVD'], 'Disc', '2026-11-06', z)
  assert.deepEqual(probe.map((a) => a.datum), ['2026-09-07', undefined, '2026-05-07'])
  assert.equal(z['disc-jahr-unsicher'], 1)
  assert.equal(probe[2]!.gruende.some((g) => /Jahr aus dem Artikeltag/.test(g)), false, 'genanntes Jahr wird nicht als ergänzt gemeldet')
  /* Verschiebung, bei der beide Jahre ergänzt sind und „neu“ vor „alt“ liegt: kein Tag übernommen. */
  const wider = kurz(['Verlag:', 'Titel Alt Neu', 'Rück 15.01. 01.09.', 'Vor 01.09. 15.01.'], 'Verschoben', '2026-10-02', z)
  assert.deepEqual([wider[0]!.datum, wider[0]!.altDatum, wider[1]!.datum, wider[1]!.altDatum], [undefined, undefined, '2027-01-15', '2026-09-01'])
  assert.equal(z['disc-verschoben-jahre-widersprechen-sich'], 1)
}

// --- Zellen auf eigenen Zeilen (andere Darstellung derselben Tabelle) ----------------------------
{
  const zz: Verwerfungen = {}
  const zellen = kurz(['polyband anime:', 'Titel', 'Termin', 'Format', 'Eins (Staffel 3 bis 5)', '18.12.', 'DVD', 'Zwei', '19.12.', 'Blu-ray', '© polyband'], 'Disc', '2026-10-31', zz)
  zaehlt(zz, {}, 'je drei Zellen eine Reihe, nichts bleibt übrig')
  assert.equal(kurz(['Verlag:', 'Foo', 'Termin', 'Format', 'Eins 18.12. DVD'], 'Disc', '2026-10-31').length, 0, 'Dreizeilen-Kopf beginnt mit „Titel“')
  assert.deepEqual(zellen.map((a) => [a.titel, a.zusatz, a.datum, a.format, a.verlag]), [
    ['Eins', 'Staffel 3 bis 5', '2026-12-18', 'DVD', 'polyband anime'],
    ['Zwei', undefined, '2026-12-19', 'Blu-ray', 'polyband anime'],
  ])
  const vz: Verwerfungen = {}
  const verschoben = kurz(['KSM:', 'Titel', 'Alt', 'Neu', 'Eins', '09.11.', '10.12.', 'Zwei', '10.11.', '11.12.'], 'Disc', '2026-11-06', vz)
  assert.deepEqual([verschoben[0]!.altDatum, verschoben[0]!.datum, verschoben[1]!.altDatum], ['2026-11-09', '2026-12-10', '2026-11-10'])
  zaehlt(vz, {})
  const trim = kurz(['polyband anime :', 'Titel Termin Format', 'Eins 18.12. DVD'], 'Disc', '2026-10-31')
  assert.equal(trim[0]!.verlag, 'polyband anime', 'Leerzeichen vor dem Doppelpunkt gehört nicht zum Verlag')
  const ende = kurz(['Verlag:', 'Titel Termin Format', 'Eins 18.12. DVD', 'Zusätzlich:', 'Drei 19.12. DVD'], 'Disc', '2026-10-31')
  assert.deepEqual(ende.map((a) => a.titel), ['Eins'], 'eine neue Überschrift beendet die Tabelle')
}

// --- Felder: Sendezeit, Verfügbar ab, Verfügbar bis, Doppelzeit, Pluto TV, JustWatch TV -----------
{
  const z: Verwerfungen = {}
  const sendezeit = kurz(['»Tränen der Erinnerung«', 'Sendezeit: 24. Dezember 2026 um 12:55 Uhr', 'Laufzeit: 118 Minuten', 'Sprache: Deutsch'], 'ProSieben MAXX kündigt sechs Anime-Filmpremieren an', '2026-12-01', z)
  assert.deepEqual([sendezeit[0]!.art, sendezeit[0]!.datum, sendezeit[0]!.zeit, sendezeit[0]!.sender, sendezeit[0]!.plattformen, sendezeit[0]!.deutsch], ['tv', '2026-12-24', '12:55', 'ProSieben MAXX', ['tv'], 'ja'])
  const fremderSender = kurz(['»Titel«', 'Sendezeit: 24. Dezember 2026 um 12:55 Uhr', 'Sprache: Deutsch'], 'Ein unbekannter Sender kündigt Filme an', '2026-12-01', z)
  assert.deepEqual([fremderSender[0]!.art, fremderSender[0]!.sender, fremderSender[0]!.zeit], ['tv', undefined, '12:55'])
  assert.equal(z['sendezeit-ohne-sender'], 1, 'Sender nicht erkannt: gezählt, die Aussage bleibt')

  const ab = kurz(['»Die Biene Maja«', 'Verfügbar ab: 15. Dezember 2026', 'Episoden: 104 (komplett)', 'Sprache: Deutsch'], 'RTL+ kündigt drei beliebte Anime-Klassiker für Dezember 2026 an', '2026-12-01')
  assert.deepEqual([ab[0]!.art, ab[0]!.datum, ab[0]!.datumBedeutung, ab[0]!.plattformen, ab[0]!.folgen, ab[0]!.deutsch, ab[0]!.zeit], ['start', '2026-12-15', 'genannt', ['rtlplus'], 104, 'ja', undefined])
  const abMitZeit = kurz(['»Heidi«', 'Verfügbar ab: 15. Dezember 2026 um 06:00 Uhr', 'Sprache: Deutsch'], 'RTL+ kündigt an', '2026-12-01')
  assert.equal(abMitZeit[0]!.zeit, '06:00')
  const bis = lies('1066661')
  assert.deepEqual(bis.map((a) => [a.titel, a.bis]), [['Berserk', '2026-11-30'], ['Iron Man: Rise of Technovore', '2026-11-13']])
  const bisKaputt = kurz(['»Titel«', 'Verfügbar bis: bald', 'Sprache: Deutsch', 'Stream: Netflix'], 'Netflix', '2026-12-01', z)
  assert.deepEqual([bisKaputt[0]!.bis, z['verfuegbar-bis-nicht-lesbar']], [undefined, 1])

  /* Black Clover, Artikel 1068951: Claude trennt OmU 16:00 und Dub 17:00, der Leser nahm bisher die erste Zeit für die deutsche Fassung. */
  const clover = kurz(['»Black Clover Second Season« (Synchro)', 'Episoden: 1 auf Deutsch verfügbar', 'Sprache: Deutsch, Japanisch (UT)', 'Simulcast: Jeden Samstag um 16:00 Uhr (OmU) und 17:00 Uhr (Dub)'], 'Zwei Anime-Neuzugänge ab sofort auf Crunchyroll + Synchro', '2026-12-03')
  assert.deepEqual([clover[0]!.zeit, clover[0]!.zeitOmu, clover[0]!.deutsch, clover[0]!.woechentlich, clover[0]!.plattformen], ['17:00', '16:00', 'ja', true, ['crunchyroll']])
  const nurOmu = kurz(['»Titel«', 'Sprache: Japanisch (UT)', 'Simulcast: Jeden Freitag um 18:00 Uhr (OmU)', 'Stream: Crunchyroll'], 'Crunchyroll', '2026-12-03')
  assert.deepEqual([nurOmu[0]!.zeit, nurOmu[0]!.zeitOmu], [undefined, '18:00'])

  const pluto = kurz(['»Black Clover«', 'Episoden: 35', 'Sprache: Deutsch', 'Stream: Pluto TV'], 'Pluto TV nimmt zwei Anime-Neuzugänge ins Programm', '2026-12-03', z)
  assert.deepEqual([pluto[0]!.plattformen, pluto[0]!.anbieterText], [['plutotv'], undefined])
  const plutoKopf = kurz(['»Black Clover«', 'Sprache: Deutsch'], 'Pluto TV nimmt zwei Anime-Neuzugänge ins Programm', '2026-12-03')
  assert.deepEqual(plutoKopf[0]!.plattformen, ['plutotv'], 'Anbieter aus der Überschrift')
  const justwatch = kurz(['»Your Name.«', 'Laufzeit: 106 Minuten', 'Sprache: Deutsch', 'Stream: JustWatch TV'], 'Zwei Anime-Neuzugänge ab sofort kostenlos bei JustWatch TV verfügbar', '2026-12-03', z)
  assert.deepEqual([justwatch[0]!.plattformen, justwatch[0]!.anbieterText, justwatch[0]!.deutsch], [[], 'JustWatch TV', 'ja'], 'kein PlatformId für JustWatch TV: wörtlich festgehalten, nicht erfunden')
  assert.equal(z['stream-anbieter-ohne-plattform'], 1)
  const unbekannt = kurz(['»Titel«', 'Sprache: Deutsch', 'Folgen: 12', 'Stream: Netflix'], 'Netflix', '2026-12-03', z)
  assert.equal(unbekannt.length, 1)
  assert.equal(z['block-feld-nicht-gelesen'], 1, 'ein Feld, das der Leser nicht kennt, wird gezählt')
}

// --- Weitere Grenzen und Auslassungen -----------------------------------------------------------
{
  const kw44 = 'TV-Guide: Anime im deutschen Fernsehen in KW 44/2026'
  const z: Verwerfungen = {}
  /* Die TV-Zeile steht an erster Stelle: kein Titel davor → gezählt, kein Absturz. */
  assert.equal(kurz(['ProSieben FUN · Folge 7-8 · Montag um 21:45 Uhr'], kw44, '2026-10-25', z).length, 0)
  /* Ein Absatz statt eines Titels (mehr als 120 Zeichen) ist kein Titel. */
  assert.equal(kurz(['x'.repeat(121), 'ProSieben FUN · Folge 7-8 · Montag um 21:45 Uhr'], kw44, '2026-10-25', z).length, 0)
  assert.equal(kurz(['x'.repeat(120), 'ProSieben FUN · Folge 7-8 · Montag um 21:45 Uhr'], kw44, '2026-10-25', z).length, 1, '120 Zeichen sind noch ein Titel')
  /* Der Sender steht schon in der Zeile davor: zwei „·“-Zeilen hintereinander lesen die zweite nicht als Titel der dritten. */
  assert.equal(kurz(['A · Folge 1 · Montag um 10:00 Uhr', 'B · Folge 2 · Montag um 11:00 Uhr'], kw44, '2026-10-25', z).length, 0)
  zaehlt(z, { 'tv-zeile-ohne-titel': 4 })
  assert.equal(kurz(['Dororo', 'ProSieben FUN · Folge 7 · Montag um 9:05 Uhr'], kw44, '2026-10-25')[0]!.zeit, '09:05')
  /* „Montag ab 20:55 Uhr“ nennt eine Uhrzeit (mit Vermerk), „Montag bis Donnerstag um 18:30 Uhr“ mehrere Tage: gezählt, nicht geraten. */
  const mehrere: Verwerfungen = {}
  const ab = kurz(['Akame ga KILL!', 'ProSieben FUN · Folge 2-3 · Montag ab 20:55 Uhr', 'YAIBA', 'ProSieben MAXX · Folge 3-6 · Montag bis Donnerstag um 18:30 Uhr'], kw44, '2026-10-25', mehrere)
  assert.deepEqual(ab.map((a) => [a.titel, a.zeit, a.datum]), [['Akame ga KILL!', '20:55', '2026-10-26']])
  assert.match(ab[0]!.gruende.join(' '), /Uhrzeit steht mit „ab“/)
  zaehlt(mehrere, { 'tv-zeile-unlesbar': 1 })
  assert.equal(kurz(['Dororo', 'ProSieben FUN · Folge 7 · Montag um 10:05 Uhr'], kw44, '2026-10-25')[0]!.gruende.some((g) => /„ab“/.test(g)), false)
  /* Jede Reihe, die Anime2You über den Titel setzt, ist kein Titel (je Eintrag der Tabelle ein Fall, auch kleingeschrieben). */
  const reihen = ['Pay-TV-Premiere', 'Free-TV-Premiere', 'Free-TV', 'Pay-TV', 'Neue Folge', 'Letzte Folge', 'Serienstart', 'Premiere', 'Highlight', 'Hinweis', 'Wiederholung']
  for (const r of [...reihen, 'neue folge']) assert.equal(kurz([r, 'ProSieben FUN · Folge 7 · Montag um 10:05 Uhr'], kw44, '2026-10-25').length, 0, r)
  /* Eine „·“-Zeile ohne Uhrzeit und eine Uhrzeitzeile ohne „·“ sind keine TV-Zeilen und nicht unlesbar. */
  const nebenbei: Verwerfungen = {}
  assert.equal(kurz(['Dororo', 'ProSieben FUN · mehr dazu bald', '25. Oktober 2026 um 19:50 Uhr'], kw44, '2026-10-25', nebenbei).length, 0)
  zaehlt(nebenbei, {})
  /* Tabellenende: die Fußnote „i Dieser Artikel enthält …“ beendet die Tabelle auch ohne Urheberzeile davor. */
  const ende = kurz(['Verlag:', 'Titel Termin Format', 'Eins 18.12. DVD', 'i Dieser Artikel enthält Affiliate-Links', 'Zwei 19.12. DVD'], 'Disc', '2026-10-02')
  assert.deepEqual(ende.map((a) => a.titel), ['Eins'])
  /* Grenzen: Format bis 29 Zeichen, Verlagskopf von 2 bis 60 Zeichen. */
  const grenze: Verwerfungen = {}
  assert.equal(kurz(['AB:', 'Titel Termin Format', `Eins 18.12. ${'f'.repeat(29)}`, `Zwei 18.12. ${'f'.repeat(30)}`], 'Disc', '2026-10-02', grenze).length, 1)
  zaehlt(grenze, { 'disc-zeile-unlesbar': 1 })
  assert.equal(kurz(['A:', 'Titel Termin Format', 'Eins 18.12. DVD'], 'Disc', '2026-10-02')[0]!.verlag, undefined, 'ein Zeichen vor dem Doppelpunkt ist kein Verlagskopf')
  assert.equal(kurz(['V'.repeat(60) + ':', 'Titel Termin Format', 'Eins 18.12. DVD'], 'Disc', '2026-10-02')[0]!.verlag, 'V'.repeat(60))
  assert.equal(kurz(['V'.repeat(61) + ':', 'Titel Termin Format', 'Eins 18.12. DVD'], 'Disc', '2026-10-02')[0]!.verlag, undefined)
  /* Dasselbe Wort als TV-Titel und Disc-Titel im selben Artikel sind zwei Aussagen. */
  const beide = kurz(['Dororo', 'ProSieben FUN · Folge 7 · Montag um 10:05 Uhr', 'Verlag:', 'Titel Termin Format', 'Dororo 18.12. DVD'], kw44, '2026-10-25')
  assert.deepEqual(beide.map((a) => a.art).sort(), ['disc', 'tv'])
  /* Ein genanntes Jahr an einer Seite hebt den Widerspruchsriegel nicht aus: es ist belegt, nicht ergänzt. */
  const jahrAlt = kurz(['Verlag:', 'Titel Alt Neu', 'A 15.01.2027 01.09.', 'B 15.01. 01.09.2026'], 'Verschoben', '2026-10-02')
  assert.deepEqual(jahrAlt.map((a) => [a.altDatum, a.datum]), [['2027-01-15', '2026-09-01'], ['2027-01-15', '2026-09-01']])
  assert.equal(kurz(['Verlag:', 'Titel Alt Neu', 'A 15.01. 01.09.'], 'Verschoben', '2026-10-02')[0]!.altDatum, undefined, 'Gegenprobe: beide ergänzt und widersprüchlich → kein Tag')
  /* Eine Meldung der Form „Alt Neu“ ohne gültiges Datum („31.02.“) wird gezählt, nicht erfunden. */
  const kaputt: Verwerfungen = {}
  assert.equal(kurz(['Verlag:', 'Titel Termin Format', 'A 31.13. DVD'], 'Disc', '2026-10-02', kaputt)[0]!.datum, undefined)
  zaehlt(kaputt, { 'disc-datum-ungueltig': 1 })
  assert.equal(kurz(['Verlag:', 'Titel Termin Format', 'A 18.12. DVD'], 'Disc', '2026-10-02')[0]!.gruende.some((g) => /alter Termin/.test(g)), false, 'eine Disc ohne „Alt“ hat keinen alten Termin zu belegen')
}
{
  const z: Verwerfungen = {}
  kurz(['»Titel«', 'Start: Oktober', 'Sprache: Deutsch', 'Stream: Noch nicht verfügbar'], 'Netflix', '2026-12-03', z)
  zaehlt(z, { 'block-datum-nicht-lesbar': 1, 'stream-noch-nicht-verfuegbar': 1 })
  const kurzliste: Verwerfungen = {}
  lies('1063615', kurzliste)
  assert.equal(kurzliste['block-ohne-felder-und-tag'], 2, 'die Namensliste am Anfang: zwei Köpfe ohne Felder und Tag, gezählt')
}

// --- Bestandsabgleich: Disc und TV sind nicht abgeglichen, nicht „neu“ ------------------------------
{
  const zuordnung = { anilistId: 1, name: 'X', wie: 'name-genau' as const }
  const disc = kurz(['Verlag:', 'Titel Termin Format', 'A 18.12. DVD'], 'Disc', '2026-10-02')[0]!
  const verschoben = kurz(['Verlag:', 'Titel Alt Neu', 'A 15.01. 01.09.'], 'Disc', '2026-10-02')[0]!
  const tv = kurz(['Dororo', 'ProSieben FUN · Folge 7 · Montag um 10:05 Uhr'], 'KW 44/2026', '2026-10-25')[0]!
  const start = kurz(['»Titel«', 'Start: 4. Oktober 2026', 'Sprache: Deutsch', 'Stream: Netflix'], 'Netflix', '2026-10-02')[0]!
  for (const a of [disc, verschoben, tv]) assert.equal(bestandZu(a, zuordnung, new Map(), []).status, 'nicht-abgeglichen', a.art)
  assert.equal(bestandZu(start, zuordnung, new Map(), []).status, 'neu', 'Streaming-Start ohne Release bleibt „neu“')
  assert.equal(bestandZu(disc, undefined, new Map(), []).status, 'ohne-zuordnung')
}

// --- Lauf: Artikel mit einer Aussage, Abgangsmeldungen -------------------------------------------
{
  const z: Verwerfungen = {}
  const kopf = { url: 'https://www.anime2you.de/news/1/x/', veroeffentlicht: '2026-10-31', ueberschrift: 'Disc-Neuheiten' }
  assert.equal(aussagenAusArtikel('Verlag:\nTitel Termin Format\nEins 18.12. DVD', kopf, z).length, 0, 'eine Aussage allein ist kein Sammelartikel')
  assert.equal(aussagenAusArtikel('Verlag:\nTitel Termin Format\nEins 18.12. DVD\nZwei 19.12. DVD', kopf, z).length, 2)
  assert.equal(aussagenAusArtikel('»A«\nStart: 4. Oktober 2026\n»B«\nStart: 5. Oktober 2026', { ...kopf, ueberschrift: 'Netflix entfernt zwei Titel' }, z).length, 0, 'Abgangsmeldung')
  zaehlt(z, { 'artikel-mit-einer-aussage-verworfen': 1, 'artikel-abgang-uebersprungen': 1 })
  /* Der Zähler reicht bis in die Tabellenleser: eine unlesbare Zeile im Artikel steht danach darin. */
  const durch: Verwerfungen = {}
  aussagenAusArtikel('Verlag:\nTitel Termin Format\nEins 18.12. DVD\nZeile ohne Datum\nZwei 19.12. DVD', kopf, durch)
  zaehlt(durch, { 'disc-zeile-unlesbar': 1 })
  /* Ohne eigenen Zähler zählt der Aufruf in den Zähler des Laufs; die Vorschlagsdatei trägt ihn als `verworfen`, das Protokoll nennt ihn. */
  aussagenAusArtikel('Verlag:\nTitel Termin Format\nEins 18.12. DVD', kopf)
  zaehlt(verwerfungenDesLaufs, { 'artikel-mit-einer-aussage-verworfen': 1 })
  const datei = vorschlagsdatei({ format: 2, stand: '2026-12-05', hinweis: 'h' }, [])
  assert.deepEqual(Object.keys(datei), ['format', 'stand', 'hinweis', 'verworfen', 'aussagen'])
  assert.equal(datei.verworfen, verwerfungenDesLaufs, 'Standard: der Zähler des Laufs')
  assert.deepEqual(vorschlagsdatei({ format: 2, stand: 's', hinweis: 'h' }, [], { x: 3 }).verworfen, { x: 3 })
  assert.equal(verworfenZeile({}), 'Nicht übernommen (Grund → Anzahl): nichts')
  assert.equal(verworfenZeile({ x: 3 }), 'Nicht übernommen (Grund → Anzahl): {"x":3}')
  assert.match(verworfenZeile(), /artikel-mit-einer-aussage-verworfen/, 'Standard: der Zähler des Laufs')
  /* Verdrahtung im Lauf (läuft nur mit Netz, darum als Quelltext-Wächter): Datei und Protokoll gehen über diese Funktionen, die Aufrufer übergeben keinen eigenen Zähler. */
  const lauf = readFileSync('pipeline/fetch-sammelartikel.ts', 'utf8')
  assert.ok(lauf.includes("schreibe(VORSCHLAG_DATEI, vorschlagsdatei({ format: FORMAT, stand: heute, hinweis }, liste), trocken)"), 'Vorschlagsdatei über vorschlagsdatei()')
  assert.ok(lauf.includes('log(verworfenZeile())'), 'Protokollzeile über verworfenZeile()')
  assert.equal(lauf.split('aussagenAusArtikel(artikelZeilen(').length - 1, 2, 'beide Wege (REST, Feed) lesen über aussagenAusArtikel')
  assert.ok(lauf.includes('ueberschrift: i.title })\n'), 'Feed-Weg übergibt keinen eigenen (verlorenen) Zähler')
  assert.ok(lauf.includes("ueberschrift: entitaeten(p.title.rendered).replace(/[»«]/g, ''),\n      })\n"), 'REST-Weg übergibt keinen eigenen (verlorenen) Zähler')
  const eintrag = [{ id: 'a' }] as unknown as Parameters<typeof vorschlagsdatei>[1]
  assert.equal(vorschlagsdatei({ format: 2, stand: 's', hinweis: 'h' }, eintrag).aussagen, eintrag, 'die Aussagen kommen in die Datei')
}

// --- Gegenproben: die alten Formen lesen unverändert ---------------------------------------------
{
  const alt = lies('1064806')
  assert.equal(alt.length, 6)
  assert.ok(alt.every((a) => a.quelle.leser === 'anime2you-sammel' && a.zeitOmu === undefined && a.bis === undefined), 'Streaming-Blöcke ohne Neuerung bleiben, wie sie waren')
  assert.ok(lies('1066661').every((a) => a.art === 'start' && a.plattformen.length === 1), 'Netflix-Abgang: weiter Start-Aussagen mit Anbieter, jetzt mit „bis“')
}

console.log('check:sammelartikel-tabellen ok')
