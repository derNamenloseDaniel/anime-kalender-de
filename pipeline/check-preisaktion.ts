/**
 * Zusicherungen zu Preisaktionen (Daniel, 09.12.2026: Akiba Pass Shop, Banana Fish, Anime2You 1082439 „nur heute zu Sonderpreisen“,
 * Ende 08.12.2026 23:59; der Extraktionslauf las den Artikel und lieferte 0 Vorschläge ohne Grund):
 * - Extraktion: der Artikeltext ergibt einen Vorschlag der Art `aktion` (Ende „nur heute“ = Artikeltag, 23:59); ein Artikel mit
 *   Aktionswörtern, aber ohne Vorschlag, und jeder ohne Grund stehen namentlich im Bericht;
 * - Ablauf: läuft bis einschließlich 23:59 Berliner Zeit, um 00:00 nicht mehr; der Bau gibt Abgelaufenes nicht aus;
 * - Anzeige (echter Disc-Bereich auf dem Mini-DOM, Banana-Fish-Daten aus `public/data`, Kopie): eigener Bereich mit Kopfzeile, die
 *   Disc-Pillen führen zum Shop-Produkt ohne `ref=`, der Artikel steht nicht an der Pille; nach dem Ende ist der Bereich weg;
 * - News: eine Meldung der Art `aktion` am Tag des Artikels mit dem Artikel als Quelle.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { DiscAusgabe, Release, Title } from '../shared/types.ts'
import { AKTION_UNGEPRUEFT, aktionFehler, aktionLaeuft, berlinMs, bisZumEnde, endeKurz, laufendeAktionen, ohneAffiliate, produktPasst, type Preisaktion } from '../shared/preisaktion.ts'
import { pruefeVorschlag } from './lib/anime2you-vorschlag.ts'
import { aktionsSignal, leseAktion, pruefeAktion } from './lib/anime2you-aktion.ts'
import { ohneVorschlagZeilen } from './lib/anime2you-bericht.ts'
import { aktionenFuerSeite, aktionenLaden, aktionMeldungen } from './lib/preisaktion-laden.ts'
import { ROOT } from './lib/util.ts'
import { baueNews, type NewsHistorie } from './lib/news.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { newsSatz as mailSatz } from '../worker/src/mail-abschnitte.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
ignoriereCss()
const { DiscBereich } = await import('../web/src/components/detail/disc-bereich.tsx')
const { PreisaktionBereich } = await import('../web/src/components/detail/preisaktion-bereich.tsx')
const { newsSatz } = await import('../web/src/lib/news-text.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Ein Artikeltext mit den Erkennungswörtern aus dem Befund zu 1082439 (der Wortlaut des Artikels ist in der Cloud nicht erreichbar). */
const ARTIKEL = [
  '»Banana Fish«-Blu-rays und -Merchandise nur heute zu Sonderpreisen',
  'Veröffentlicht: 2026-12-08',
  '',
  'Hinter Türchen 8 des Adventskalenders im Akiba Pass Shop stecken heute »Banana Fish«-Produkte zum Sonderpreis.',
  'Die Rabattaktion läuft noch bis heute um 23:59 Uhr.',
].join('\n')

const VORSCHLAG = {
  titel: 'Banana Fish',
  art: 'aktion',
  plattform: 'disc',
  anbieter: 'Akiba Pass Shop',
  sender: null,
  datum: '2026-12-08',
  uhrzeit: '23:59',
  wochentage: null,
  sprache: 'unklar',
  folgen: null,
  beginn: null,
  produkte: ['Blu-ray Band 1', 'Limited Edition mit Sammelschuber'],
  zitat: 'Hinter Türchen 8 des Adventskalenders im Akiba Pass Shop stecken heute »Banana Fish«-Produkte zum Sonderpreis. Die Rabattaktion läuft noch bis heute um 23:59 Uhr.',
  unsicher: null,
}
const bezug = { text: ARTIKEL, titel: '»Banana Fish«-Blu-rays und -Merchandise nur heute zu Sonderpreisen', veroeffentlicht: '2026-12-08' }

console.log('\nExtraktion: Art aktion')
{
  const r = pruefeVorschlag(VORSCHLAG, bezug)
  pruefe('der Artikel ergibt einen Vorschlag der Art aktion', 'ok' in r && r.ok.art === 'aktion', r)
  pruefe('… mit Ende 08.12. 23:59 und beiden Produkten', 'ok' in r && r.ok.datum === '2026-12-08' && r.ok.uhrzeit === '23:59' && r.ok.produkte?.length === 2, r)
  const tagDanach = pruefeVorschlag({ ...VORSCHLAG, datum: '2026-12-09' }, bezug)
  pruefe('„nur heute“ trägt nur den Artikeltag, nicht den Tag danach', 'grund' in tagDanach, tagDanach)
  const ohneWort = pruefeVorschlag({ ...VORSCHLAG, zitat: 'Die läuft noch bis heute um 23:59 Uhr im Akiba Pass Shop mit »Banana Fish«.' }, { ...bezug, text: `${ARTIKEL}\nDie läuft noch bis heute um 23:59 Uhr im Akiba Pass Shop mit »Banana Fish«.` })
  pruefe('ohne Aktionswort im Zitat kein Vorschlag', 'grund' in ohneWort && /Aktionswort/.test(ohneWort.grund), ohneWort)
  const mitAdresse = pruefeVorschlag({ ...VORSCHLAG, produkte: ['https://akibapassshop.de/products/x?ref=ANIME2YOU'] }, bezug)
  pruefe('Produkte mit Adresse werden verworfen', 'grund' in mitAdresse, mitAdresse)
  pruefe('aktionsSignal findet Sonderpreis, Türchen, Adventskalender, Rabatt', ['sonderpreis', 'türchen', 'adventskalender', 'rabatt'].every((w) => aktionsSignal(ARTIKEL).includes(w)), aktionsSignal(ARTIKEL))
  pruefe('aktionsSignal: „im Angebot von Netflix“ ist keine Aktion', aktionsSignal('Die Serie ist ab sofort im Angebot von Netflix.').length === 0, aktionsSignal('Die Serie ist ab sofort im Angebot von Netflix.'))
}

console.log('\nBericht: kein Artikel verschwindet still')
{
  const zeilen = ohneVorschlagZeilen([
    { artikelId: '1082439', titel: bezug.titel, signal: aktionsSignal(ARTIKEL) },
    { artikelId: '900001', titel: 'Trailer', grund: 'Trailer ohne Deutschland-Bezug', signal: [] },
    { artikelId: '900002', titel: 'Trailer 2', grund: 'Trailer ohne Deutschland-Bezug', signal: [] },
  ]).join('\n')
  pruefe('Zahl der Artikel ohne Vorschlag', zeilen.includes('Ohne Vorschlag: 3'), zeilen)
  pruefe('nach Grund gezählt', zeilen.includes('Trailer ohne Deutschland-Bezug: 2'), zeilen)
  pruefe('ohne Grund mit Kennung benannt', /ohne Grund: 1\*\* \(1082439\)/.test(zeilen), zeilen)
  pruefe('Aktionswörter ohne Vorschlag namentlich', /Aktionswörter ohne Vorschlag: 1082439/.test(zeilen), zeilen)
  pruefe('leer ohne Artikel', ohneVorschlagZeilen([]).length === 0)
}

const AKTION: Preisaktion = {
  id: 'akiba-pass-shop-banana-fish-2026-12-08',
  anbieter: 'Akiba Pass Shop',
  titleIds: [100388],
  beginn: '2026-12-08',
  ende: '2026-12-08 23:59',
  produkte: [
    { name: 'Blu-ray Band 1', url: 'https://akibapassshop.de/products/26p06-01-banana-fish-bluray', disc: { art: 'vol', nummer: 1, limited: false } },
    { name: 'Limited Edition mit Sammelschuber', url: 'https://akibapassshop.de/products/26p06-01-le-banana-fish-limited-edition-bluray', disc: { art: 'vol', nummer: 1, limited: true } },
    { name: 'Acrylplatte' },
  ],
  quelle: 'https://www.anime2you.de/news/1082439/akiba-pass-shop-banana-fish-aktion/',
  gemeldetAm: '2026-12-08',
  zitat: '»Banana Fish«-Blu-rays und -Merchandise nur heute zu Sonderpreisen',
}
/** Berliner Ortszeit im Dezember: UTC+1. */
const ms = (iso: string): number => new Date(iso).getTime()

console.log('\nAblauf und Adressen')
{
  pruefe('läuft am 08.12. um 18:00', aktionLaeuft(AKTION, ms('2026-12-08T18:00:00+01:00')))
  pruefe('läuft am 08.12. um 23:59:59', aktionLaeuft(AKTION, ms('2026-12-08T23:59:59+01:00')))
  pruefe('läuft nicht mehr am 09.12. um 00:00:00', !aktionLaeuft(AKTION, ms('2026-12-09T00:00:00+01:00')))
  pruefe('läuft nicht vor dem Beginn (07.12. 23:59)', !aktionLaeuft(AKTION, ms('2026-12-07T23:59:00+01:00')))
  pruefe('Bau gibt Abgelaufenes nicht aus', aktionenFuerSeite([AKTION], ms('2026-12-09T00:00:00+01:00')).length === 0 && aktionenFuerSeite([AKTION], ms('2026-12-08T23:00:00+01:00')).length === 1)
  pruefe('ohneAffiliate entfernt ref=', ohneAffiliate('https://akibapassshop.de/products/x?ref=ANIME2YOU') === 'https://akibapassshop.de/products/x', ohneAffiliate('https://akibapassshop.de/products/x?ref=ANIME2YOU'))
  pruefe('ohneAffiliate lässt andere Parameter stehen', ohneAffiliate('https://shop.de/p?variant=3&utm_source=x') === 'https://shop.de/p?variant=3')
  pruefe('ohneAffiliate lässt eine kaputte Adresse, wie sie ist', ohneAffiliate('kein Link ?ref=x') === 'kein Link ?ref=x', ohneAffiliate('kein Link ?ref=x'))
  const mitRef = aktionFehler({ ...AKTION, produkte: [{ name: 'x', url: 'https://akibapassshop.de/products/x?ref=ANIME2YOU' }] } as unknown as Record<string, unknown>)
  pruefe('Handeintrag mit ref= ist ein Fehler', mitRef.some((f) => /Partner/.test(f)), mitRef)
  const echt = aktionenLaden(ROOT)
  pruefe('data/aktionen.yaml lädt, Banana Fish ist der erste Eintrag', echt[0]?.id === AKTION.id, echt.map((a) => a.id))
  pruefe('keine Adresse in data/aktionen.yaml trägt ref=', echt.every((a) => a.produkte.every((p) => !p.url || !/[?&]ref=/i.test(p.url))))
}

/* Kopie aus `public/data/disc/4.json` (Kennung 100388) und `public/data/releases.json`, 09.12.2026. */
const AUSGABEN = [
  ['Vol. 2/2: Limited Edition', 'b', 't', '2026-11-06', 204654],
  ['Vol. 2/2', 'b', 't', '2026-11-06', 204652],
  ['Vol. 1/2: Limited Edition + Sammelschuber', 'b', 't', '2026-08-21', 204653],
  ['Vol. 1/2', 'b', 't', '2026-08-21', 204651],
] as unknown as DiscAusgabe[]
const RELEASES = [
  { slug: 'banana-fish-vol1', titleId: 100388, name: 'Banana Fish – Vol. 1', platform: 'disc', platformUrl: 'https://www.amazon.de/s?k=Banana%20Fish%20Anime%20Blu-ray', buyUrl: 'https://www.amazon.de/Banana-Fish-Staffel-Vol-1-Blu-ray/dp/B0H26RZXLW', releaseType: 'disc', publisher: 'peppermint anime', edition: 'Standard & Limited Edition, Blu-ray', schedule: { firstEpisodeDate: '2026-08-21' }, year: 2026, sources: ['https://www.anime2you.de/news/1033082/disc-neuheiten-august-2026/'] },
  { slug: 'banana-fish-vol2', titleId: 100388, name: 'Banana Fish – Vol. 2', platform: 'disc', platformUrl: 'https://www.amazon.de/s?k=Banana%20Fish%20Anime%20Blu-ray', buyUrl: 'https://www.amazon.de/Banana-Fish-Staffel-Vol-2-Blu-ray/dp/B0H8T2VB68', releaseType: 'disc', publisher: 'peppermint anime', edition: 'Blu-ray', schedule: { firstEpisodeDate: '2026-11-06' }, year: 2026, sources: ['https://www.anime2you.de/news/1035826/amazon-22-blu-ray-neuheiten-vorbestellbar/'] },
] as unknown as Release[]
const TITEL = { id: 100388, slug: 'banana-fish-100388', titleDe: 'Banana Fish', titleRomaji: 'BANANA FISH', titleEn: 'BANANA FISH', format: 'TV' } as unknown as Title

/* Die Seite lädt `aktionen.json` über fetch; hier aus der Kopie. */
const fenster = globalThis as { fetch: unknown }
fenster.fetch = async (adresse: string) => {
  const aktionen = /aktionen\.json/.test(String(adresse))
  return new Response(aktionen ? JSON.stringify([AKTION]) : '{}', {
    status: aktionen ? 200 : 404,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function zeige(jetzt: string) {
  const zurueck = festeUhr(jetzt)
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => {
    wurzel.render(h(DiscBereich, { title: TITEL, today: jetzt.slice(0, 10), discAusgaben: AUSGABEN, discReleases: RELEASES, kaufwege: [] }))
  })
  await act(async () => {
    await new Promise((r) => setImmediate(r))
  })
  const bereich = dom.wurzel.finde((k) => k.getAttribute('data-preisaktion') !== null)[0]
  const links = (k: typeof bereich) => (k ? k.finde((a) => a.tagName === 'A').map((a) => a.getAttribute('href') ?? '') : [])
  const ergebnis = {
    bereich,
    kopf: bereich?.finde((k) => k.getAttribute('data-aktion-kopf') !== null)[0]?.textContent ?? '',
    text: bereich?.textContent ?? '',
    aktionLinks: links(bereich),
    aktionPillen: bereich?.finde((k) => k.getAttribute('data-aktion-pille') !== null).length ?? 0,
    allePillen: dom.wurzel.finde((k) => k.getAttribute('data-disc-variante') !== null).length,
    alleLinks: links(dom.wurzel as unknown as typeof bereich),
  }
  act(() => wurzel.unmount())
  dom.entferne()
  zurueck()
  return ergebnis
}

console.log('\nHelfer direkt')
{
  pruefe('berlinMs: 08.12. 23:59 Berlin = 22:59 UTC', berlinMs('2026-12-08 23:59') === Date.UTC(2026, 11, 8, 22, 59), berlinMs('2026-12-08 23:59'))
  pruefe('berlinMs: ohne Uhrzeit Tagesbeginn, Sommerzeit +2', berlinMs('2026-07-01') === Date.UTC(2026, 5, 30, 22, 0), berlinMs('2026-07-01'))
  const andere: Preisaktion = { ...AKTION, id: 'x', titleIds: [900001] }
  pruefe('laufendeAktionen: nur der eigene Titel und nur laufend', laufendeAktionen([AKTION, andere], 100388, ms('2026-12-08T18:00:00+01:00')).map((a) => a.id).join() === AKTION.id && laufendeAktionen([AKTION], 100388, ms('2026-12-09T00:00:00+01:00')).length === 0)
  pruefe('bisZumEnde: 18:00 → 6 Stunden bis 00:00', bisZumEnde([AKTION], ms('2026-12-08T18:00:00+01:00')) === 6 * 3600_000, bisZumEnde([AKTION], ms('2026-12-08T18:00:00+01:00')))
  pruefe('bisZumEnde: ohne laufende undefined', bisZumEnde([AKTION], ms('2026-12-09T00:00:00+01:00')) === undefined)
  pruefe('endeKurz', endeKurz('2026-12-08 23:59') === '08.12. 23:59' && endeKurz('2026-12-08') === '08.12.', [endeKurz('2026-12-08 23:59'), endeKurz('2026-12-08')])
  const vol1 = { art: 'vol', nummer: 1 }
  pruefe('produktPasst: Standard', produktPasst({ art: 'vol', nummer: 1, limited: false }, { ...vol1, edition: '' }) && !produktPasst({ art: 'vol', nummer: 1, limited: false }, { ...vol1, edition: 'Limited + Schuber' }))
  pruefe('produktPasst: Limited, aber nicht die Sammelangabe', produktPasst({ art: 'vol', nummer: 1, limited: true }, { ...vol1, edition: 'Limited + Schuber' }) && !produktPasst({ art: 'vol', nummer: 1, limited: true }, { ...vol1, edition: 'Standard Limited' }))
  pruefe('produktPasst: andere Nummer nie, ohne limited jede Edition', !produktPasst({ art: 'vol', nummer: 2 }, { ...vol1, edition: '' }) && produktPasst({ art: 'vol', nummer: 1 }, { ...vol1, edition: 'Standard Limited' }))
  const gelesen = leseAktion({ beginn: null, produkte: [' Blu-ray '] })
  pruefe('leseAktion: Produkte getrimmt, beginn null', typeof gelesen === 'object' && gelesen.produkte[0] === 'Blu-ray' && gelesen.beginn === null, gelesen)
  pruefe('leseAktion: kaputter Beginn und leere Produkte sind Gründe', typeof leseAktion({ beginn: '8.12.', produkte: ['x y'] }) === 'string' && typeof leseAktion({ produkte: [] }) === 'string')
  const basis = { zitat: 'Nur heute zum Sonderpreis im Akiba Pass Shop.', datum: '2026-12-08', anbieter: 'Akiba Pass Shop' }
  pruefe('pruefeAktion: heute am Artikeltag gilt', pruefeAktion(basis, '2026-12-08') === undefined, pruefeAktion(basis, '2026-12-08'))
  pruefe('pruefeAktion: ohne Shop oder Ende verworfen', /anbieter/.test(pruefeAktion({ ...basis, anbieter: null }, '2026-12-08') ?? '') && /Ende/.test(pruefeAktion({ ...basis, datum: null }, '2026-12-08') ?? ''))
  pruefe('pruefeAktion: genanntes Ende im Zitat', pruefeAktion({ ...basis, zitat: 'Rabatt im Akiba Pass Shop bis 12. Dezember 2026.', datum: '2026-12-12' }, '2026-12-08') === undefined)
}

console.log('\nHelfer: Grenzfälle')
{
  pruefe('berlinMs: nach der Umstellung auf Sommerzeit (29.03. 03:00) = 01:00 UTC', berlinMs('2026-03-29 03:00') === Date.UTC(2026, 2, 29, 1, 0), berlinMs('2026-03-29 03:00'))
  const spaeter: Preisaktion = { ...AKTION, id: 'spaeter', beginn: '2026-12-10', ende: '2026-12-12 23:59' }
  pruefe('laufendeAktionen: Beginn in der Zukunft zählt nicht', laufendeAktionen([spaeter], 100388, ms('2026-12-09T23:59:00+01:00')).length === 0 && laufendeAktionen([spaeter], 100388, ms('2026-12-10T00:00:00+01:00')).length === 1)
  const lang: Preisaktion = { ...AKTION, id: 'lang', ende: '2026-12-09 05:59' }
  const um18 = ms('2026-12-08T18:00:00+01:00')
  pruefe('bisZumEnde: das nächste Ende zählt (6 h, nicht 12 h)', bisZumEnde([lang, AKTION], um18) === 6 * 3600_000 && bisZumEnde([AKTION, lang], um18) === 6 * 3600_000, bisZumEnde([lang, AKTION], um18))
  pruefe('bisZumEnde: Abgelaufenes zählt nicht mit', bisZumEnde([AKTION, lang], ms('2026-12-09T01:00:00+01:00')) === 5 * 3600_000, bisZumEnde([AKTION, lang], ms('2026-12-09T01:00:00+01:00')))
  pruefe('endeKurz: Tag vor Monat, führende Null bleibt', endeKurz('2026-01-05 09:00') === '05.01. 09:00', endeKurz('2026-01-05 09:00'))
  pruefe('produktPasst: andere Art nie', !produktPasst({ art: 'box', nummer: 1 }, { art: 'vol', nummer: 1, edition: '' }))
  pruefe('produktPasst: Film ohne Nummer passt', produktPasst({ art: 'film' }, { art: 'film', edition: 'Standard' }) && !produktPasst({ art: 'film' }, { art: 'film', nummer: 1, edition: '' }))
  pruefe('produktPasst: Edition ohne Rücksicht auf Groß/Klein', produktPasst({ art: 'vol', nummer: 1, limited: true }, { art: 'vol', nummer: 1, edition: 'LIMITED EDITION' }) && !produktPasst({ art: 'vol', nummer: 1, limited: false }, { art: 'vol', nummer: 1, edition: 'LIMITED EDITION' }))
  const namen = (n: number) => Array.from({ length: n }, (_, i) => `Band ${i + 1}`)
  pruefe('leseAktion: 12 Produkte ja, 13 nein', typeof leseAktion({ produkte: namen(12) }) === 'object' && typeof leseAktion({ produkte: namen(13) }) === 'string')
  pruefe('leseAktion: Name mit 80 Zeichen ja, 81 nein', typeof leseAktion({ produkte: ['x'.repeat(80)] }) === 'object' && typeof leseAktion({ produkte: ['x'.repeat(81)] }) === 'string')
  pruefe('leseAktion: Name kürzer als 2 Zeichen (nach Trimmen) nein', typeof leseAktion({ produkte: ['ab'] }) === 'object' && typeof leseAktion({ produkte: [' a '] }) === 'string')
  pruefe('leseAktion: Adresse im Namen nein (http und www.)', typeof leseAktion({ produkte: ['https://shop.de/x'] }) === 'string' && typeof leseAktion({ produkte: ['www.shop.de'] }) === 'string')
  pruefe('leseAktion: keine Liste oder Nicht-Text nein', typeof leseAktion({ produkte: 'Blu-ray' }) === 'string' && typeof leseAktion({ produkte: ['Blu-ray', 7] }) === 'string')
  const mitBeginn = leseAktion({ beginn: '2026-12-08', produkte: ['Blu-ray'] })
  pruefe('leseAktion: Beginn als Tag bleibt, als Zahl ist Grund', typeof mitBeginn === 'object' && mitBeginn.beginn === '2026-12-08' && typeof leseAktion({ beginn: 20261208, produkte: ['Blu-ray'] }) === 'string', mitBeginn)
  const basis = { zitat: 'Nur heute zum Sonderpreis im Akiba Pass Shop.', datum: '2026-12-08', anbieter: 'Akiba Pass Shop' }
  pruefe('pruefeAktion: Zitat ohne Aktionswort verworfen', /Aktionswort/.test(pruefeAktion({ ...basis, zitat: 'Nur heute im Akiba Pass Shop.' }, '2026-12-08') ?? ''))
  pruefe('pruefeAktion: Datum nicht als JJJJ-MM-TT verworfen', /JJJJ-MM-TT/.test(pruefeAktion({ ...basis, datum: '08.12.2026' }, '2026-12-08') ?? ''))
  pruefe('pruefeAktion: „heute“ gilt nur am Artikeltag', /steht nicht im Zitat/.test(pruefeAktion({ ...basis, datum: '2026-12-09' }, '2026-12-08') ?? ''))
  pruefe('pruefeAktion: Ende fehlt im Zitat (kein heute)', /steht nicht im Zitat/.test(pruefeAktion({ ...basis, zitat: 'Rabatt im Akiba Pass Shop.' }, '2026-12-08') ?? ''))
  const frueh = pruefeAktion({ ...basis, zitat: 'Rabatt im Akiba Pass Shop bis 1. Dezember 2026.', datum: '2026-12-01' }, '2026-12-08')
  pruefe('pruefeAktion: Ende vor dem Artikeldatum verworfen', /vor dem Artikeldatum/.test(frueh ?? ''), frueh)
}

console.log('\nAnzeige: Disc-Bereich von Banana Fish')
{
  const laeuft = await zeige('2026-12-08T18:00:00+01:00')
  pruefe('08.12. 18:00: eigener Aktionsbereich', Boolean(laeuft.bereich))
  pruefe('Kopfzeile nennt Shop und Ende', laeuft.kopf === 'Aktion bei Akiba Pass Shop bis 08.12. 23:59', laeuft.kopf)
  pruefe('der Bereich sagt, was reduziert ist', laeuft.text.includes('Blu-ray Band 1, Limited Edition mit Sammelschuber, Acrylplatte'), laeuft.text)
  pruefe('beide Vol.-1-Varianten stehen im Bereich und tragen die Marke', laeuft.aktionPillen === 2, laeuft.aktionPillen)
  pruefe('Disc-Pillen führen zum Shop-Produkt', laeuft.aktionLinks.includes(AKTION.produkte[0]!.url!) && laeuft.aktionLinks.includes(AKTION.produkte[1]!.url!), laeuft.aktionLinks)
  pruefe('keine Adresse im Disc-Bereich trägt ref=', laeuft.alleLinks.every((u) => !/[?&]ref=/i.test(u)), laeuft.alleLinks)
  pruefe('der Artikel steht nicht an der Pille', laeuft.alleLinks.every((u) => !u.includes('anime2you.de/news/1082439')), laeuft.alleLinks)
  pruefe('Vol. 2 bleibt außerhalb des Bereichs bei Amazon', laeuft.alleLinks.some((u) => u.includes('B0H8T2VB68')) && !laeuft.aktionLinks.some((u) => u.includes('B0H8T2VB68')), laeuft.alleLinks)
  const vorbei = await zeige('2026-12-09T00:00:30+01:00')
  pruefe('09.12. 00:00: kein Aktionsbereich mehr', !vorbei.bereich)
  pruefe('… und keine Pille führt mehr zum Shop', vorbei.alleLinks.every((u) => !u.includes('akibapassshop.de')), vorbei.alleLinks)
  pruefe('die Aktionspillen wandern, sie stehen nicht doppelt (gleich viele Pillen mit und ohne Aktion)', laeuft.allePillen === vorbei.allePillen, [laeuft.allePillen, vorbei.allePillen])
}

console.log('\nNews')
{
  const m = aktionMeldungen([TITEL], [AKTION])
  pruefe('eine Meldung der Art aktion zum Titel', m.length === 1 && m[0]!.art === 'aktion' && m[0]!.titel.id === 100388, m.length)
  pruefe('am Tag des Artikels, mit dem Artikel als Quelle', m[0]?.fallback === '2026-12-08' && m[0]?.quelle === AKTION.quelle && m[0]?.belege?.[0]?.url === AKTION.quelle)
  pruefe('ohne Titel im Bestand keine Meldung', aktionMeldungen([], [AKTION]).length === 0)
  const satz = m[0] ? newsSatz(m[0]) : ''
  pruefe('Satz nennt Shop, Ende und Produkte', satz === 'Sonderpreise bei Akiba Pass Shop bis 08.12. 23:59: Blu-ray Band 1, Limited Edition mit Sammelschuber, Acrylplatte', satz)
  pruefe('ohne unsicher kein Hinweis', m[0]?.hinweis === undefined, m[0]?.hinweis)
  const mail = m[0] ? mailSatz(m[0]) : ''
  pruefe('Mail: derselbe Satz wie die Seite', mail === satz, mail)
  const unsicher = aktionMeldungen([TITEL], [{ ...AKTION, unsicher: 'nicht gegengelesen' }])[0]
  pruefe('unsicher: die Meldung trägt den Hinweis (News und Panel zeigen hinweis)', unsicher?.hinweis === AKTION_UNGEPRUEFT, unsicher?.hinweis)
  pruefe('unsicher: die Mail nennt den Hinweis', unsicher ? mailSatz(unsicher).endsWith(`(${AKTION_UNGEPRUEFT})`) : false, unsicher && mailSatz(unsicher))
}

console.log('\nVerdrahtung: baueNews und Kennungs-Übersetzung')
{
  const zurueck = festeUhr('2026-12-09T12:00:00+01:00')
  const news = baueNews([{ ...TITEL, streams: [] }], [], [], [], { zuerst: {} } as NewsHistorie, [], [], new Set(), [], [{ ...AKTION, unsicher: 'x' }])
  zurueck()
  const eintrag = news.find((e) => e.titelId === 100388 && e.meldungen.some((x) => x.art === 'aktion'))
  pruefe('baueNews: Meldung der Art aktion am 08.12. für Banana Fish', eintrag?.am === '2026-12-08', news.map((e) => [e.am, e.titelId, e.meldungen.map((x) => x.art)]))
  pruefe('baueNews: Hinweis bleibt an der Meldung', eintrag?.meldungen.find((x) => x.art === 'aktion')?.hinweis === AKTION_UNGEPRUEFT)
  const uebersetzt = uebersetzeDatei('aktionen.json', [{ ...AKTION, titleIds: [100388, 900001] }], (id) => id + 1000) as Preisaktion[]
  pruefe('aktionen.json: titleIds werden in die Ausgabe-Kennung übersetzt', JSON.stringify(uebersetzt[0]?.titleIds) === '[101388,901001]', uebersetzt[0]?.titleIds)
  pruefe('aktionen.json: übrige Felder bleiben', uebersetzt[0]?.ende === AKTION.ende && uebersetzt[0]?.produkte.length === AKTION.produkte.length)
}

console.log('\nAnzeige: unsichere Aktion gekennzeichnet')
{
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const teil = (unsicher?: string) => ({ aktion: { ...AKTION, ...(unsicher ? { unsicher } : {}) }, varianten: [], ohneVariante: [] })
  const zaehle = async (unsicher?: string) => {
    await act(async () => wurzel.render(h(PreisaktionBereich, { teil: teil(unsicher), today: '2026-12-08', titel: { id: 100388, name: 'Banana Fish' } })))
    return dom.wurzel.finde((k) => k.getAttribute('data-aktion-ungeprueft') !== null).map((k) => k.textContent)
  }
  const mit = await zaehle('nicht gegengelesen')
  pruefe('mit unsicher: Zeile „nicht gegengelesen“ im Bereich', mit.length === 1 && /gegengelesen/.test(mit[0]!), mit)
  const ohne = await zaehle()
  pruefe('ohne unsicher: keine solche Zeile', ohne.length === 0, ohne)
  act(() => wurzel.unmount())
  dom.entferne()
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nPreisaktion: alle Zusicherungen erfüllt')
