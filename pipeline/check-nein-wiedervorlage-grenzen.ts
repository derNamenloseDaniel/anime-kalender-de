/**
 * Zusicherung: die Grenzen der Nein-Wiedervorlage (`shared/nein-wiedervorlage.ts`) mit festen Soll-Werten — Versionsvergleich,
 * Stichtag je Anbieter, jüngstes Nein je Weg, früheste Kachel und Ankündigung, Aufbau und Ordnung der Fälle.
 * Anlass: Mutationsprobe N-605 (19.12.2026): 95 von 109 Mutanten überlebten die Tests, die die Datei schon hatte
 * (check-nein-wiedervorlage, -datum, -nachmessung, -lesen prüften nur die Frist und die Kachel). Läuft in `check:logic`.
 */
import { deepStrictEqual } from 'node:assert/strict'
import { NEIN_STICHTAG, juengsteNein, nachStichtag, neinWiedervorlage, vergleicheVersion, type NeinAnlass, type NeinBeleg } from '../shared/nein-wiedervorlage.ts'
import type { PlatformId, Release } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
/** Tiefer Vergleich mit festem Soll-Wert (Reihenfolge der Schlüssel egal). */
function gleich(name: string, ist: unknown, soll: unknown): void {
  try {
    deepStrictEqual(ist, soll)
    pruefe(name, true)
  } catch {
    pruefe(name, false, ist)
  }
}

const JETZT = new Date('2026-10-12T10:00:00Z')
const SPAET = new Date('2026-12-20T10:00:00Z')
const nein = (id: number, platform: string, am: string, rest: Partial<NeinBeleg> = {}): NeinBeleg => ({ anilistId: id, platform, dub: false, checkedAt: am, ...rest })
const ja = (id: number, platform: string, am: string): NeinBeleg => nein(id, platform, am, { dub: true })
const termin = (id: number, platform: PlatformId, erster: string, anzahl = 1): Release =>
  ({
    slug: `${platform}-${id}-${erster}`,
    titleId: id,
    name: 'Probe',
    platform,
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: erster, episodeCount: anzahl, estimated: false },
    sources: ['https://example.org/'],
  }) as Release
const anlass = (id: number, platform: string, am: string, rest: Partial<NeinAnlass> = {}): NeinAnlass => ({ titleId: id, platform, am, quelle: 'Anime2You', ...rest })

console.log('\nStichtage je Anbieter (Literale)')
gleich(
  'NEIN_STICHTAG: Prime, Netflix, Disney+ mit Tag und Version',
  NEIN_STICHTAG,
  { primevideo: { ab: '2026-10-25', version: '4.32.1' }, netflix: { ab: '2026-11-18', version: '4.32.151' }, disneyplus: { ab: '2026-09-26', version: '4.22.10' } },
)

console.log('\nvergleicheVersion: Stelle für Stelle als Zahl')
pruefe('4.32.10 ist neuer als 4.32.1 (Zahl, nicht Text)', vergleicheVersion('4.32.10', '4.32.1') === 9)
pruefe('4.32.1 ist älter als 4.32.10', vergleicheVersion('4.32.1', '4.32.10') === -9)
pruefe('erste Stelle entscheidet: 5.0.0 gegen 4.99.99', vergleicheVersion('5.0.0', '4.99.99') === 1)
pruefe('erste Stelle entscheidet: 3.9 gegen 4.0', vergleicheVersion('3.9', '4.0') === -1)
pruefe('gleich: 4.32.1 gegen 4.32.1', vergleicheVersion('4.32.1', '4.32.1') === 0)
pruefe('fehlende Stellen zählen 0: 4 gegen 4.0 und 4.0 gegen 4', vergleicheVersion('4', '4.0') === 0 && vergleicheVersion('4.0', '4') === 0)
pruefe('längere rechte Version ist neuer: 4 gegen 4.0.1', vergleicheVersion('4', '4.0.1') === -1)
pruefe('längere linke Version ist neuer: 4.0.1 gegen 4', vergleicheVersion('4.0.1', '4') === 1)
pruefe('rechts kürzer, links 0 an der fehlenden Stelle: 4.1 gegen 4', vergleicheVersion('4.1', '4') === 1)
pruefe('links kürzer: 4 gegen 4.1', vergleicheVersion('4', '4.1') === -1)

console.log('\nnachStichtag: Version vor Tag')
const nf = (rest: Partial<NeinBeleg>) => nein(1, 'netflix', '2026-11-20', rest)
pruefe('Anbieter ohne Stichtag: undefined', nachStichtag(nein(1, 'crunchyroll', '2026-11-20')) === undefined)
pruefe('Version genau am Stichtag: nach dem Stichtag', nachStichtag(nf({ version: '4.32.151' })) === true)
pruefe('Version knapp davor: vor dem Stichtag', nachStichtag(nf({ version: '4.32.150' })) === false)
pruefe('neuere Version (Zahlenvergleich): danach', nachStichtag(nf({ version: '4.32.1510' })) === true && nachStichtag(nf({ version: '4.33' })) === true)
pruefe('ältere Version bei jüngerem Tag: die Version entscheidet', nachStichtag(nf({ version: '4.20.10' })) === false)
pruefe('neue Version bei altem Tag: die Version entscheidet', nachStichtag(nein(1, 'netflix', '2026-01-01', { version: '4.32.151' })) === true)
pruefe('Version ohne Zahlenform zählt nicht, der Tag entscheidet (danach)', nachStichtag(nf({ version: 'beta' })) === true)
pruefe('Version ohne Zahlenform zählt nicht, der Tag entscheidet (davor)', nachStichtag(nein(1, 'netflix', '2026-11-17', { version: 'beta' })) === false)
pruefe('Version „4.x“ ist keine Zahlenform', nachStichtag(nein(1, 'netflix', '2026-11-17', { version: '4.x' })) === false)
pruefe('leere Version: der Tag entscheidet', nachStichtag(nein(1, 'netflix', '2026-11-17', { version: '' })) === false)
pruefe('ohne Version am Stichtag: danach (true, nicht nur wahr)', nachStichtag(nein(1, 'netflix', '2026-11-18')) === true)
pruefe('ohne Version einen Tag davor: davor', nachStichtag(nein(1, 'netflix', '2026-11-17')) === false)
pruefe('die Nachmessung rückt die jüngste Messung hinter den Stichtag', nachStichtag(nein(1, 'netflix', '2026-11-01', { nachgemessenAm: '2026-11-18' })) === true)

console.log('\njuengsteNein: je Titel und Anbieter der jüngste Beleg mit Urteil')
const ids = (l: NeinBeleg[]) => juengsteNein(l).map((b) => `${b.anilistId}|${b.platform}|${b.checkedAt}`)
gleich('ein älteres Ja später in der Liste hebt ein jüngeres Nein nicht auf', ids([nein(1, 'netflix', '2026-09-01'), ja(1, 'netflix', '2026-08-01')]), ['1|netflix|2026-09-01'])
gleich('am selben Tag gewinnt der spätere Eintrag: Ja nach Nein', ids([nein(1, 'netflix', '2026-09-01'), ja(1, 'netflix', '2026-09-01')]), [])
gleich('am selben Tag gewinnt der spätere Eintrag: Nein nach Ja', ids([ja(1, 'netflix', '2026-09-01'), nein(1, 'netflix', '2026-09-01')]), ['1|netflix|2026-09-01'])
gleich('ein Beleg ohne Urteil (nur Messtag) hebt das Nein nicht auf', ids([nein(1, 'netflix', '2026-08-01'), { anilistId: 1, platform: 'netflix', checkedAt: '2026-09-01' }]), ['1|netflix|2026-08-01'])
gleich('ein Nein ohne Messtag zählt nicht', ids([{ anilistId: 1, platform: 'netflix', dub: false }]), [])
gleich('Titel und Anbieter getrennt: jedes Nein bleibt', ids([nein(1, 'netflix', '2026-09-01'), nein(1, 'disneyplus', '2026-09-02'), nein(2, 'netflix', '2026-09-03')]), ['1|netflix|2026-09-01', '1|disneyplus|2026-09-02', '2|netflix|2026-09-03'])
gleich('ein Messtag mit Uhrzeit gilt als Tag (die ersten zehn Zeichen)', ids([nein(1, 'netflix', '2026-09-02T23:59:59Z'), ja(1, 'netflix', '2026-09-02')]), [])

console.log('\nFall: Aufbau und Werte')
gleich(
  'Frist ohne Stichtag-Anbieter: nur Kennung, Weg, Messtag, Alter, Grund und Adresse',
  neinWiedervorlage([nein(1, 'crunchyroll', '2026-09-01', { url: 'https://example.org/a' })], [], JETZT),
  [{ titleId: 1, platform: 'crunchyroll', messAm: '2026-09-01', alterTage: 41, grund: 'frist', url: 'https://example.org/a' }],
)
gleich(
  'Frist mit Stichtag-Anbieter: trägt eine Kopie des Stichtags',
  neinWiedervorlage([nein(2, 'netflix', '2026-09-01')], [], JETZT),
  [{ titleId: 2, platform: 'netflix', messAm: '2026-09-01', alterTage: 41, grund: 'frist', vorStichtag: { version: '4.32.151', ab: '2026-11-18' } }],
)
const kopie = neinWiedervorlage([nein(2, 'netflix', '2026-09-01')], [], JETZT)[0]!
pruefe('vorStichtag ist eine Kopie, nicht der Stichtag selbst', kopie.vorStichtag !== NEIN_STICHTAG.netflix)
gleich(
  'Kachel trägt kachelAm, aber weder Stichtag noch Ankündigung (auch wenn beides vorläge)',
  neinWiedervorlage([nein(3, 'netflix', '2026-09-01')], [termin(3, 'netflix', '2026-10-05')], JETZT, [anlass(3, 'netflix', '2026-09-20')]),
  [{ titleId: 3, platform: 'netflix', messAm: '2026-09-01', alterTage: 41, grund: 'kachel', kachelAm: '2026-10-05' }],
)
gleich(
  'Ankündigung trägt Tag und Quelle, keinen Stichtag, auch bei Anbieter mit Stichtag',
  neinWiedervorlage([nein(4, 'netflix', '2026-09-01')], [], JETZT, [anlass(4, 'netflix', '2026-09-20')]),
  [{ titleId: 4, platform: 'netflix', messAm: '2026-09-01', alterTage: 41, grund: 'ankuendigung', anlass: { am: '2026-09-20', quelle: 'Anime2You' } }],
)
gleich(
  'Ankündigung mit Adresse: die Adresse der Quelle reist mit',
  neinWiedervorlage([nein(4, 'crunchyroll', '2026-09-01')], [], JETZT, [anlass(4, 'crunchyroll', '2026-09-20', { url: 'https://example.org/news' })]),
  [{ titleId: 4, platform: 'crunchyroll', messAm: '2026-09-01', alterTage: 41, grund: 'ankuendigung', anlass: { am: '2026-09-20', quelle: 'Anime2You', url: 'https://example.org/news' } }],
)
gleich(
  'Fall ohne Nachmessung: kein zuletztAm',
  neinWiedervorlage([nein(5, 'crunchyroll', '2026-09-01', { nachgemessenAm: '2026-09-01' })], [], JETZT),
  [{ titleId: 5, platform: 'crunchyroll', messAm: '2026-09-01', alterTage: 41, grund: 'frist' }],
)
gleich(
  'Fall mit Nachmessung: zuletztAm und zuletztTage, Frist zählt ab der Nachmessung',
  neinWiedervorlage([nein(5, 'crunchyroll', '2026-08-01', { nachgemessenAm: '2026-09-14T08:00:00Z' })], [], JETZT),
  [{ titleId: 5, platform: 'crunchyroll', messAm: '2026-08-01', alterTage: 72, grund: 'frist', zuletztAm: '2026-09-14', zuletztTage: 28 }],
)
pruefe('Nachmessung vor dem Messtag: nicht die jüngste, kein zuletztAm', neinWiedervorlage([nein(5, 'crunchyroll', '2026-08-01', { nachgemessenAm: '2026-07-01' })], [], JETZT)[0]?.zuletztAm === undefined)
gleich(
  'Messtag und Nachmessung mit Uhrzeit: nur der Tag zählt',
  neinWiedervorlage([nein(6, 'crunchyroll', '2026-09-14T10:00:00Z')], [], JETZT).map((f) => [f.messAm, f.alterTage]),
  [['2026-09-14', 28]],
)

console.log('\nFrist und Stichtag im Zusammenspiel')
pruefe('Nein nach dem Stichtag (Version): keine Frist, auch nach Jahren', neinWiedervorlage([nein(7, 'netflix', '2026-01-01', { version: '4.32.151' })], [], SPAET).length === 0)
pruefe('Nein vor dem Stichtag (Version): Frist', neinWiedervorlage([nein(7, 'netflix', '2026-11-01', { version: '4.32.150' })], [], SPAET).length === 1)
pruefe('Disney+ nach dem Stichtag (Tag): keine Frist', neinWiedervorlage([nein(8, 'disneyplus', '2026-10-01')], [], SPAET).length === 0)
gleich('Disney+ vor dem Stichtag (Tag): Frist mit vorStichtag', neinWiedervorlage([nein(8, 'disneyplus', '2026-09-25')], [], SPAET).map((f) => f.vorStichtag), [{ version: '4.22.10', ab: '2026-09-26' }])
pruefe('nach dem Stichtag gemessen, aber Kachel: trotzdem fällig', neinWiedervorlage([nein(8, 'disneyplus', '2026-10-01')], [termin(8, 'disneyplus', '2026-12-01')], SPAET)[0]?.grund === 'kachel')
pruefe('nach dem Stichtag gemessen, aber Ankündigung: trotzdem fällig', neinWiedervorlage([nein(8, 'disneyplus', '2026-10-01')], [], SPAET, [anlass(8, 'disneyplus', '2026-12-01')])[0]?.grund === 'ankuendigung')

console.log('\nKachel: mehrere Termine, der früheste nach dem Messtag')
pruefe(
  'zwei Termine desselben Wegs: der erste qualifiziert, der zweite liegt vor dem Messtag',
  neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-10')], [termin(9, 'crunchyroll', '2026-10-08'), termin(9, 'crunchyroll', '2026-09-01')], JETZT)[0]?.kachelAm === '2026-10-08',
)
pruefe(
  'zwei Termine desselben Wegs: der frühere gilt, in jeder Reihenfolge',
  neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-10')], [termin(9, 'crunchyroll', '2026-10-09'), termin(9, 'crunchyroll', '2026-10-06')], JETZT)[0]?.kachelAm === '2026-10-06' &&
    neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-10')], [termin(9, 'crunchyroll', '2026-10-06'), termin(9, 'crunchyroll', '2026-10-09')], JETZT)[0]?.kachelAm === '2026-10-06',
)
pruefe('ein Termin mit mehreren Folgen: die früheste Folge nach dem Messtag zählt', neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-10')], [termin(9, 'crunchyroll', '2026-10-05', 3)], JETZT)[0]?.kachelAm === '2026-10-05')
pruefe('die Folge am Tag nach dem Messtag zählt', neinWiedervorlage([nein(9, 'crunchyroll', '2026-10-04')], [termin(9, 'crunchyroll', '2026-10-05')], JETZT)[0]?.kachelAm === '2026-10-05')
pruefe('die Folge von heute zählt, die von morgen nicht', neinWiedervorlage([nein(9, 'crunchyroll', '2026-10-04')], [termin(9, 'crunchyroll', '2026-10-13')], JETZT).length === 0)

console.log('\nAnkündigung: nach der jüngsten Messung, bis heute, die früheste')
const ank = (nb: NeinBeleg, a: NeinAnlass[]) => neinWiedervorlage([nb], [], JETZT, a)[0]
const jung = nein(10, 'crunchyroll', '2026-10-01')
pruefe('Ankündigung am Messtag zählt nicht', ank(jung, [anlass(10, 'crunchyroll', '2026-10-01')]) === undefined)
pruefe('Ankündigung vor dem Messtag zählt nicht', ank(jung, [anlass(10, 'crunchyroll', '2026-09-30')]) === undefined)
pruefe('Ankündigung am Tag nach dem Messtag zählt', ank(jung, [anlass(10, 'crunchyroll', '2026-10-02')])?.anlass?.am === '2026-10-02')
pruefe('Ankündigung von heute zählt', ank(jung, [anlass(10, 'crunchyroll', '2026-10-12')])?.anlass?.am === '2026-10-12')
pruefe('Ankündigung von morgen zählt nicht', ank(jung, [anlass(10, 'crunchyroll', '2026-10-13')]) === undefined)
pruefe('die früheste von zwei Ankündigungen gilt (späte zuerst)', ank(jung, [anlass(10, 'crunchyroll', '2026-10-09'), anlass(10, 'crunchyroll', '2026-10-05')])?.anlass?.am === '2026-10-05')
pruefe('die früheste von zwei Ankündigungen gilt (frühe zuerst)', ank(jung, [anlass(10, 'crunchyroll', '2026-10-05'), anlass(10, 'crunchyroll', '2026-10-09')])?.anlass?.am === '2026-10-05')
pruefe('zwei Ankündigungen am selben Tag: die zuerst genannte bleibt (Quelle A, nicht B)', ank(jung, [anlass(10, 'crunchyroll', '2026-10-05', { quelle: 'A' }), anlass(10, 'crunchyroll', '2026-10-05', { quelle: 'B' })])?.anlass?.quelle === 'A')
pruefe('Ankündigungen desselben Wegs: die zweite zählt auch, wenn die erste zu alt ist', ank(jung, [anlass(10, 'crunchyroll', '2026-09-01'), anlass(10, 'crunchyroll', '2026-10-05')])?.anlass?.am === '2026-10-05')
pruefe('Ankündigung eines anderen Titels oder Anbieters zählt nicht', ank(jung, [anlass(11, 'crunchyroll', '2026-10-05'), anlass(10, 'netflix', '2026-10-05')]) === undefined)
const nachgem = nein(10, 'crunchyroll', '2026-09-20', { nachgemessenAm: '2026-10-05' })
pruefe('Ankündigung vor der Nachmessung zählt nicht (die Nachmessung hat sie gesehen)', ank(nachgem, [anlass(10, 'crunchyroll', '2026-10-01')]) === undefined)
pruefe('Ankündigung am Tag der Nachmessung zählt nicht', ank(nachgem, [anlass(10, 'crunchyroll', '2026-10-05')]) === undefined)
pruefe('Ankündigung nach der Nachmessung zählt', ank(nachgem, [anlass(10, 'crunchyroll', '2026-10-06')])?.anlass?.am === '2026-10-06')

console.log('\nOrdnung der Fälle')
gleich(
  'gleiches Alter: die kleinere Kennung zuerst, egal wie sie hereinkommen',
  neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-01'), nein(3, 'crunchyroll', '2026-09-01'), nein(5, 'crunchyroll', '2026-08-01')], [], JETZT).map((f) => f.titleId),
  [5, 3, 9],
)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK')
