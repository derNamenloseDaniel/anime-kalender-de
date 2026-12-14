/**
 * **Ein Nein nach dem Stichtag kommt nur mit Anlass zurück, nie wegen seines Alters** (13.12.2026).
 *
 * Anlass: Daniel, 13.12.2026, Prime-Liste „Altes Nein · 2“: Nukitashi („zuerst 2026-09-15, zuletzt 2026-11-12, 31 Tage alt“) und
 * Captain Tsubasa: Staffel 2 („vom 2026-11-15, 28 Tage alt“). „ein altes nein ist niemals grund für neuauflage, wenn das datum nach
 * der extension version liegt, seit der wir uns sicher sind das die meldungen korrekt sind“. Stichtage: `NEIN_STICHTAG`
 * (`shared/nein-wiedervorlage.ts`). Anlässe: Kachel, Ankündigung (Anime2You), JustWatch (`verdacht.mjs`, unverändert).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as regel from '../shared/nein-wiedervorlage.ts'
import { ankuendigungsAnlaesse, ladeAnkuendigungsAnlaesse } from '../pipeline/lib/nein-anlass-ankuendigung.ts'
import { neinFaelleJeTitel, verdachtHinweis } from './verdacht.mjs'

/* Über den Namensraum: ohne `NEIN_STICHTAG` läuft der Test rot statt abzustürzen (rote Ausgabe an der Basis: PR 6780). */
const { neinWiedervorlage } = regel
const NEIN_STICHTAG = regel.NEIN_STICHTAG ?? {}

let fehler = 0
const pruefe = (ok, text, info) => {
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${text}`)
  if (!ok) {
    fehler++
    if (info !== undefined) console.log('      ', JSON.stringify(info).slice(0, 400))
  }
}
const versuch = (text, f) => {
  try {
    f()
  } catch (e) {
    pruefe(false, `${text}: ${e.message}`)
  }
}

const JETZT = new Date('2026-12-13T17:15:00Z')
const nein = (id, platform, checkedAt, extra = {}) => ({ anilistId: id, platform, dub: false, checkedAt, ...extra })
const satz = (faelle, plattform, id) => {
  const v = neinFaelleJeTitel(faelle, plattform).get(id)
  return v ? verdachtHinweis(v) : undefined
}
const termin = (titleId, platform, erster) => ({
  slug: `${platform}-${titleId}`,
  titleId,
  name: 'Probe',
  platform,
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: erster, episodeCount: 1, estimated: false },
  sources: ['https://example.org/'],
})

versuch('Stichtage', () => {
  pruefe(NEIN_STICHTAG.primevideo?.ab === '2026-10-25' && NEIN_STICHTAG.primevideo?.version === '4.32.1', 'Prime: ab 25.10.2026, Version 4.32.1', NEIN_STICHTAG.primevideo)
  pruefe(NEIN_STICHTAG.netflix?.ab === '2026-11-18' && NEIN_STICHTAG.netflix?.version === '4.32.151', 'Netflix: ab 18.11.2026, Version 4.32.151', NEIN_STICHTAG.netflix)
  pruefe(NEIN_STICHTAG.disneyplus?.ab === '2026-09-26' && NEIN_STICHTAG.disneyplus?.version === '4.22.10', 'Disney+: ab 26.09.2026, Version 4.22.10', NEIN_STICHTAG.disneyplus)
})

versuch('Daniels zwei Fälle', () => {
  const faelle = neinWiedervorlage(
    [
      nein(174188, 'primevideo', '2026-09-15', { nachgemessenAm: '2026-11-12' }),
      { anilistId: 163024, platform: 'primevideo', available: false, checkedAt: '2026-11-15' },
    ],
    [],
    JETZT,
  )
  pruefe(!faelle.some((f) => f.titleId === 174188), 'Nukitashi (zuletzt 12.11., nach dem Stichtag) fällt', faelle)
  pruefe(!faelle.some((f) => f.titleId === 163024), 'Captain Tsubasa (15.11., nach dem Stichtag) fällt', faelle)
})

versuch('Grenzfälle Stichtag', () => {
  const amTag = neinWiedervorlage([nein(1, 'primevideo', '2026-10-25')], [], JETZT)
  pruefe(amTag.length === 0, 'Nein genau am Stichtag (49 Tage alt): nie wegen Alters', amTag)
  const davor = neinWiedervorlage([nein(2, 'primevideo', '2026-10-24')], [], JETZT)
  pruefe(davor.length === 1 && davor[0].grund === 'frist' && davor[0].vorStichtag?.version === '4.32.1', 'Nein am Tag des Fixes (24.10.): einmal nach Frist', davor)
  const s = satz(davor, 'primevideo', 2)
  pruefe(s === 'Wiedervorlage: Das „nein“ vom 2026-10-24 stammt aus der Zeit vor Version 4.32.1, bitte einmal nachmessen', 'Satz vor dem Stichtag nennt die Version, kein Alter', s)
  const nach = neinWiedervorlage([nein(3, 'primevideo', '2026-09-09', { nachgemessenAm: '2026-11-09' })], [], JETZT)
  pruefe(nach.length === 0, 'Nein vor dem Stichtag, nach dem Stichtag nachgemessen: neue Regel', nach)
  const nachBeleg = neinWiedervorlage([nein(4, 'primevideo', '2026-09-09'), nein(4, 'primevideo', '2026-11-01')], [], JETZT)
  pruefe(nachBeleg.length === 0, 'Nein vor dem Stichtag, neuer Nein-Beleg danach: neue Regel', nachBeleg)
  const beideAlt = neinWiedervorlage([nein(5, 'primevideo', '2026-09-09', { nachgemessenAm: '2026-10-01' })], [], JETZT)
  const s5 = satz(beideAlt, 'primevideo', 5)
  pruefe(
    s5 === 'Wiedervorlage: Das „nein“ (zuerst 2026-09-09, zuletzt 2026-10-01) stammt aus der Zeit vor Version 4.32.1, bitte einmal nachmessen',
    'Nachmessung ebenfalls vor dem Stichtag: einmal vorlegen, beide Tage im Satz',
    s5,
  )
  const jung = neinWiedervorlage([nein(6, 'primevideo', '2026-10-20')], [], new Date('2026-11-10T12:00:00Z'))
  pruefe(jung.length === 0, 'Nein vor dem Stichtag, aber jünger als die Frist: noch nicht', jung)
})

versuch('Netflix und Disney+', () => {
  pruefe(neinWiedervorlage([nein(7, 'netflix', '2026-11-17')], [], new Date('2026-12-15T12:00:00Z')).length === 1, 'Netflix 17.11. (Tag des Fixes): einmal nach Frist')
  pruefe(neinWiedervorlage([nein(7, 'netflix', '2026-11-18')], [], new Date('2027-01-30T12:00:00Z')).length === 0, 'Netflix 18.11.: nie wegen Alters')
  pruefe(neinWiedervorlage([nein(8, 'disneyplus', '2026-09-25')], [], JETZT).length === 1, 'Disney+ 25.09.: einmal nach Frist')
  pruefe(neinWiedervorlage([nein(8, 'disneyplus', '2026-09-26')], [], JETZT).length === 0, 'Disney+ 26.09.: nie wegen Alters')
  const cr = neinWiedervorlage([nein(9, 'crunchyroll', '2026-11-15')], [], JETZT)
  pruefe(cr.length === 1 && cr[0].grund === 'frist' && !cr[0].vorStichtag, 'Crunchyroll (ohne Erweiterung, Abruf misst selbst): Frist wie bisher', cr)
  pruefe(/ist 28 Tage alt/.test(satz(cr, 'crunchyroll', 9) ?? ''), 'Crunchyroll-Satz unverändert', satz(cr, 'crunchyroll', 9))
  /* Die Frist zählt ab der jüngsten Messung, Grenze genau 28 Tage (Mutanten in `tools/mutationen/nein-nachmessung.json`). */
  const crNach = (jetzt) => neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-01', { nachgemessenAm: '2026-11-15' })], [], jetzt).length
  pruefe(crNach(JETZT) === 1 && crNach(new Date('2026-12-12T12:00:00Z')) === 0, 'Frist ab Nachmessung: 28 Tage fällig, 27 nicht')
  pruefe(neinWiedervorlage([nein(9, 'crunchyroll', '2026-09-01', { nachgemessenAm: '2026-12-01' })], [], JETZT).length === 0, 'junge Nachmessung hält ein altes Messdatum zurück')
})

versuch('Version im Beleg', () => {
  pruefe(neinWiedervorlage([nein(10, 'primevideo', '2026-10-24', { version: '4.32.1' })], [], JETZT).length === 0, 'Version 4.32.1 am Tag des Fixes: nach dem Stichtag')
  pruefe(neinWiedervorlage([nein(10, 'primevideo', '2026-10-30', { version: '4.31.17' })], [], JETZT).length === 1, 'Version 4.31.17 nach dem Tag: vor dem Stichtag')
  pruefe(neinWiedervorlage([nein(10, 'primevideo', '2026-11-10', { version: '4.32.10' })], [], JETZT).length === 0, '4.32.10 ist neuer als 4.32.1 (Zahl, nicht Text)')
  pruefe(neinWiedervorlage([nein(10, 'primevideo', '2026-11-10', { version: '4.4.0' })], [], JETZT).length === 1, '4.4.0 ist älter als 4.32.1 (als Text wäre es neuer)')
})

versuch('Anlässe', () => {
  const kachel = neinWiedervorlage([nein(11, 'primevideo', '2026-11-15')], [termin(11, 'primevideo', '2026-12-01')], JETZT)
  pruefe(kachel.length === 1 && kachel[0].grund === 'kachel', 'Kachel nach dem Nein bleibt Anlass', kachel)
  const anlass = (am) => [{ titleId: 12, platform: 'primevideo', am, quelle: 'Anime2You', url: 'https://www.anime2you.de/news/1/x/' }]
  const vorher = neinWiedervorlage([nein(12, 'primevideo', '2026-11-15')], [], JETZT, anlass('2026-11-01'))
  pruefe(vorher.length === 0, 'Ankündigung vor dem Nein zählt nicht', vorher)
  const amTag = neinWiedervorlage([nein(12, 'primevideo', '2026-11-15')], [], JETZT, anlass('2026-11-15'))
  pruefe(amTag.length === 0, 'Ankündigung am Messtag zählt nicht', amTag)
  const danach = neinWiedervorlage([nein(12, 'primevideo', '2026-11-15')], [], JETZT, anlass('2026-12-01'))
  pruefe(danach.length === 1 && danach[0].grund === 'ankuendigung' && danach[0].anlass?.am === '2026-12-01', 'Ankündigung nach dem Nein zählt', danach)
  const s = satz(danach, 'primevideo', 12)
  pruefe(s === 'Wiedervorlage: Anime2You kündigt am 2026-12-01 deutschen Ton an (unser „nein“ vom 2026-11-15) — bitte erneut melden', 'Satz nennt den Anlass', s)
  const nachgemessen = neinWiedervorlage([nein(12, 'primevideo', '2026-11-15', { nachgemessenAm: '2026-12-05' })], [], JETZT, anlass('2026-12-01'))
  pruefe(nachgemessen.length === 0, 'Nachmessung nach der Ankündigung hat sie beantwortet', nachgemessen)
  const fremd = neinWiedervorlage([nein(12, 'primevideo', '2026-11-15')], [], JETZT, [{ ...anlass('2026-12-01')[0], platform: 'netflix' }])
  pruefe(fremd.length === 0, 'Ankündigung eines anderen Anbieters zählt nicht', fremd)
  const beides = neinWiedervorlage([nein(12, 'primevideo', '2026-11-15')], [termin(12, 'primevideo', '2026-12-05')], JETZT, anlass('2026-12-01'))
  pruefe(beides[0]?.grund === 'kachel', 'Kachel und Ankündigung: die Kachel (erschienen) geht vor', beides)
  const vorStichtag = neinWiedervorlage([nein(13, 'primevideo', '2026-09-01')], [], JETZT, [{ ...anlass('2026-12-01')[0], titleId: 13 }])
  pruefe(vorStichtag[0]?.grund === 'ankuendigung', 'Anlass schlägt Alter auch vor dem Stichtag', vorStichtag)
})

versuch('Ankündigungen aus der Anime2You-Auswertung', () => {
  const katalog = [
    { id: 20, titleDe: 'Beispielserie', titleEn: 'Example Show', streams: [] },
    { id: 21, titleDe: 'Doppelt', streams: [] },
    { id: 22, titleEn: 'Doppelt', streams: [] },
  ]
  const v = (extra) => ({
    titel: 'Beispielserie',
    zitat: '»Beispielserie« startet am 5. Januar 2027 mit deutscher Synchronisation bei Prime Video.',
    art: 'start',
    sprache: 'deutsch',
    plattform: 'primevideo',
    anbieter: 'Prime Video',
    datum: '2027-01-05',
    unsicher: null,
    warnungen: [],
    artikelId: '1',
    artikel: 'Beispielserie kommt zu Prime Video',
    quelle: 'https://www.anime2you.de/news/1/beispielserie/',
    veroeffentlicht: '2026-12-01',
    ...extra,
  })
  const a = ankuendigungsAnlaesse([v({})], katalog)
  pruefe(a.length === 1 && a[0].titleId === 20 && a[0].platform === 'primevideo' && a[0].am === '2026-12-01' && a[0].quelle === 'Anime2You', 'eindeutiger Titel, gebundene Plattform, deutsche Synchro', a)
  pruefe(ankuendigungsAnlaesse([v({ sprache: 'unklar' })], katalog).length === 0, 'Sprache unklar: kein Anlass')
  pruefe(ankuendigungsAnlaesse([v({ zitat: '»Beispielserie« startet am 5. Januar 2027 bei Prime Video.' })], katalog).length === 0, 'Zitat ohne Synchro: kein Anlass')
  pruefe(ankuendigungsAnlaesse([v({ titel: 'Doppelt', zitat: '»Doppelt« mit deutscher Synchronisation bei Prime Video.' })], katalog).length === 0, 'mehrdeutiger Titel: kein Anlass')
  pruefe(ankuendigungsAnlaesse([v({ zitat: '»Beispielserie« mit deutscher Synchronisation bei Netflix und Prime Video.', artikel: 'Beispielserie bei Netflix und Prime Video' })], katalog).length === 0, 'Plattform nicht an die Synchro gebunden: kein Anlass')
  pruefe(ankuendigungsAnlaesse([v({ unsicher: 'nur vermutet' })], katalog).length === 0, 'unsicher gekennzeichnet: kein Anlass')
  pruefe(ankuendigungsAnlaesse([v({ plattform: 'disc' })], katalog).length === 0, 'Disc ist nicht an die Synchro-Aussage gebunden: kein Anlass')
  pruefe(ankuendigungsAnlaesse([v({ plattform: null })], katalog).length === 0, 'ohne Anbieter: kein Anlass')
  /* Prüfer PR 6780: nur Arten, die deutschen Ton ankündigen; ein Abgang oder eine Pause mit Synchro im Zitat ist keine Ankündigung. */
  for (const art of ['abgang', 'pause', 'rhythmus', 'aktion', 'kino', 'disc']) {
    pruefe(ankuendigungsAnlaesse([v({ art })], katalog).length === 0, `Art ${art}: kein Anlass`)
  }
  pruefe(ankuendigungsAnlaesse([v({ art: 'ankuendigung' })], katalog).length === 1, 'Art ankuendigung: Anlass')
  pruefe(ankuendigungsAnlaesse([v({ art: 'sprachfassung' })], katalog).length === 1, 'Art sprachfassung: Anlass')
  pruefe(ankuendigungsAnlaesse([v({ warnungen: ['Datum widerspricht dem Artikeltitel'] })], katalog).length === 0, 'Warnung am Vorschlag: kein Anlass')
  pruefe(
    ankuendigungsAnlaesse([v({ warnungen: ['plattform „Prime Video“ steht nur im Artikeltext, nicht im Zitat – gegenlesen'] })], katalog).length === 1,
    'Warnung „steht nur im Artikeltext“ allein: Anlass (Bindung prüft plattformGebunden)',
  )
})

versuch('Bausteine einzeln', () => {
  const { vergleicheVersion, nachStichtag } = regel
  pruefe(vergleicheVersion('4.32.10', '4.32.1') > 0 && vergleicheVersion('4.31.99', '4.32.1') < 0, 'vergleicheVersion: Stelle für Stelle als Zahl')
  pruefe(vergleicheVersion('4.32.1', '4.32.1') === 0 && vergleicheVersion('4.32', '4.32.0') === 0, 'vergleicheVersion: gleich, fehlende Stelle zählt 0')
  pruefe(nachStichtag(nein(1, 'crunchyroll', '2026-12-01')) === undefined, 'nachStichtag: Anbieter ohne Stichtag → undefined')
  pruefe(nachStichtag(nein(1, 'primevideo', '2026-10-25')) === true && nachStichtag(nein(1, 'primevideo', '2026-10-24')) === false, 'nachStichtag: Tagesgrenze')
  pruefe(nachStichtag(nein(1, 'primevideo', '2026-11-01', { version: 'kaputt' })) === true, 'nachStichtag: unbrauchbare Version → Tag entscheidet')
})

versuch('Anlässe aus den Dateien', () => {
  const wurzel = mkdtempSync(join(tmpdir(), 'nein-anlass-'))
  pruefe(ladeAnkuendigungsAnlaesse(wurzel).length === 0, 'ohne Auswertung keine Anlässe')
  mkdirSync(join(wurzel, 'data/proposals'), { recursive: true })
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  const vorschlag = {
    titel: 'Banana Fish',
    zitat: 'Ab sofort: »Banana Fish« Episoden: 24 (komplett) Sprache: Deutsch, Japanisch (UT)',
    sprache: 'deutsch+omu',
    plattform: 'netflix',
    art: 'start',
    warnungen: [],
    unsicher: null,
    artikel: 'Netflix: GROTESQQQUE und mehr',
    quelle: 'https://www.anime2you.de/news/1083454/netflix-grotesqqque-und-mehr/',
    veroeffentlicht: '2026-12-10',
  }
  writeFileSync(join(wurzel, 'data/proposals/anime2you-extraktion.json'), JSON.stringify({ gelesen: {}, vorschlaege: [vorschlag] }))
  writeFileSync(join(wurzel, 'public/data/ohne-synchro.json'), JSON.stringify([{ id: 100388, titleDe: 'Banana Fish', titleEn: 'BANANA FISH' }]))
  const a = ladeAnkuendigungsAnlaesse(wurzel)
  pruefe(a.length === 1 && a[0].titleId === 100388 && a[0].am === '2026-12-10', 'Katalog aus ohne-synchro.json, ohne titles.json', a)
  rmSync(wurzel, { recursive: true, force: true })
})

console.log(fehler ? `\n${fehler} Fehler` : '\nalles grün')
process.exit(fehler ? 1 : 0)
