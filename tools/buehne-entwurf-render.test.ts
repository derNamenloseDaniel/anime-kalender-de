/**
 * Render-Test der Bühnen-Ansicht „entwurf“ (`renderToString`, ohne Browser und ohne die App):
 * Fälle bauen (`faelle-bau.ts`), Zelle (`zelle-inhalt.tsx`), Ausschnitt `entwurf` und der Prüfstein `empfehlung-reise`.
 * Vorlage für künftige Bühnen-Entwürfe (Skill `mockups`).
 */
import assert from 'node:assert/strict'
import { createElement, type ComponentType } from 'react'
import { renderToString } from 'react-dom/server'
import { EIGENE_AUSSCHNITTE } from '../web/buehne/ausschnitte/eigene.ts'
import { EntwurfAnsicht } from '../web/buehne/ausschnitte/entwurf.tsx'
import type { Release, Title } from '../shared/types.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { abzeichenVon, angekuendigteOhneTermin, bildeZeilen, datumKurz, erscheinungsArt } from '../web/buehne/mockups/demnaechst-lanes-art.ts'
import { DemnaechstAnsicht, DemnaechstVorher } from '../web/buehne/mockups/demnaechst-lanes-teile.tsx'
import '../web/buehne/mockups/demnaechst-lanes.tsx'
import type { AusschnittEigenschaften } from '../web/buehne/ausschnitte/typ.ts'
import { readFileSync } from 'node:fs'
import { EIGENE_BESTAENDE, baueFaelle, ladeFaelleAus, type FaelleDatei, type Fall } from '../web/buehne/faelle-bau.ts'
import { mockup, mockupMit } from '../web/buehne/register.ts'
import { ZelleInhalt } from '../web/buehne/zelle-inhalt.tsx'
import { VorschlaegeAnsicht } from '../web/buehne/mockups/empfehlung-reise.tsx'
import { waehleVerpasstFavoriten } from '../web/buehne/mockups/verpasst-heute.tsx'

const rendere = <P extends object>(komponente: ComponentType<P>, eigenschaften: P): string => renderToString(createElement(komponente, eigenschaften))

// --- Fälle bauen: drei Fälle mit je eigenen Titeln, Kennungen 10…19 und 20…
const titel = (id: number) => ({ id, titleDe: `Titel ${id}`, coverImage: `https://bild.invalid/${id}.jpg` })
const roh = (): FaelleDatei => ({
  heute: '2999-12-31',
  meta: {},
  faelle: {
    a: { name: 'A', titleId: 10, synopsen: {}, disc: {}, sprecher: {}, folgen: {}, 'titles.json': [10, 11, 12, 13].map(titel) },
    b: { name: 'B', titleId: 14, synopsen: {}, disc: {}, sprecher: {}, folgen: {}, 'titles.json': [14, 15, 16].map(titel) },
    c: { name: 'C', titleId: 17, synopsen: {}, disc: {}, sprecher: {}, folgen: {}, 'titles.json': [17, 18, 19].map(titel) },
  },
})
const abgerufen: string[] = []
const attrappe = (async (adresse: URL) => {
  abgerufen.push(adresse.href)
  return new Response(JSON.stringify(roh()))
}) as unknown as typeof fetch
const fertig = await ladeFaelleAus(new URL('https://buehne.invalid/faelle.json'), attrappe)
assert.deepEqual(abgerufen, ['https://buehne.invalid/faelle.json'])
assert.deepEqual(Object.keys(fertig.faelle), ['a', 'b', 'c', 'alle', 'nutzer-neu', 'nutzer-aktiv'])
assert.equal((fertig.faelle.alle!['titles.json'] as unknown[]).length, 10)
assert.equal(fertig.faelle['nutzer-neu']!.name, 'Nutzer: neu (nichts gemerkt)')
assert.equal(fertig.faelle['nutzer-aktiv']!.name, 'Nutzer: 3 gemerkt, 5 gesehen')
assert.deepEqual(fertig.faelle['nutzer-neu']!.nutzer, { merkliste: [], verlauf: [] })
assert.deepEqual(fertig.faelle['nutzer-aktiv']!.nutzer, { merkliste: [10, 11, 12], verlauf: [13, 14, 15, 16, 17] })
assert.deepEqual(fertig.faelle['nutzer-aktiv']!['titles.json'], fertig.faelle.alle!['titles.json'])
assert.equal(fertig.faelle.alle!.nutzer, undefined)
assert.deepEqual(baueFaelle(roh()).faelle['nutzer-aktiv']!.nutzer, fertig.faelle['nutzer-aktiv']!.nutzer)

// --- Eigene Bestände (PR 7894): ihre Fälle stehen nicht in `alle`, ältere Mockups sehen sie nicht; der eigene Bestand ist `alle` plus sie.
{
  const kennungenVon = (f: Fall) => (f['titles.json'] as { id: number }[]).map((x) => x.id)
  const mitEigenem = baueFaelle(roh(), { eigen: { name: 'Eigener Bestand', faelle: ['c', 'gibt-es-nicht'] }, leer: { name: 'Leer', faelle: ['gibt-es-nicht'] } }).faelle
  assert.deepEqual(kennungenVon(mitEigenem.alle!), [10, 11, 12, 13, 14, 15, 16], '`alle` ohne den Fall des eigenen Bestands')
  assert.equal(mitEigenem.alle!.name, 'Alle 2 Fälle zusammen')
  assert.deepEqual(kennungenVon(mitEigenem.eigen!), [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], 'eigener Bestand: `alle` plus seine Fälle')
  assert.equal(mitEigenem.eigen!.name, 'Eigener Bestand')
  assert.deepEqual(kennungenVon(mitEigenem.c!), [17, 18, 19], 'der Fall selbst bleibt wählbar')
  assert.ok(!('leer' in mitEigenem), 'ein Bestand ohne vorhandenen Fall entsteht nicht')
  assert.deepEqual(kennungenVon(mitEigenem['nutzer-aktiv']!), kennungenVon(mitEigenem.alle!), 'Nutzer-Fälle tragen `alle`, nicht den eigenen Bestand')
  const echteDatei = JSON.parse(readFileSync(new URL('../web/buehne/faelle.json', import.meta.url), 'utf8')) as FaelleDatei
  const echt = baueFaelle(echteDatei).faelle
  const eigeneKennungen = EIGENE_BESTAENDE['demnaechst-alle']!.faelle
  for (const kennung of eigeneKennungen) assert.ok(echt[kennung], `${kennung} steht in faelle.json`)
  assert.equal(echt.alle!.name, 'Alle 29 Fälle zusammen', '`alle` bleibt der freigegebene Bestand; ein neuer Fall für ein einzelnes Mockup gehört in EIGENE_BESTAENDE')
  const eigeneTitel = new Set(eigeneKennungen.flatMap((k) => kennungenVon(echt[k]!)))
  assert.ok(eigeneTitel.size >= 5, 'eigene Fälle tragen Titel')
  assert.ok(kennungenVon(echt.alle!).every((id) => !eigeneTitel.has(id)), 'kein Titel der neuen Fälle in `alle`')
  assert.ok([...eigeneTitel].every((id) => kennungenVon(echt['demnaechst-alle']!).includes(id)), 'alle Titel der neuen Fälle im eigenen Bestand')
  assert.equal(kennungenVon(echt['demnaechst-alle']!).length, kennungenVon(echt.alle!).length + eigeneTitel.size)
}

// --- Zelle: Mockup-Name, Variante (leer ohne `v`), Ersatz und Stil kommen beim Ausschnitt an.
const erhalten: AusschnittEigenschaften[] = []
const ausschnitte = {
  entwurf: (e: AusschnittEigenschaften) => {
    erhalten.push(e)
    return createElement('p', null, `mockup=${e.mockup};variante=${e.variante}`)
  },
}
const fall = fertig.faelle['nutzer-aktiv']!
const ersatzB = {}
mockup({ name: 'zz-zelle', titel: 'Zelle', ausschnitt: 'entwurf', faelle: [], varianten: { A: { ersatz: {}, stil: '.zz{}' }, B: { ersatz: ersatzB } } })
const zelle = (suche: string) => rendere(ZelleInhalt, { werte: new URLSearchParams(suche), fall, ausschnitte: ausschnitte as never })
assert.match(zelle('mockup=zz-zelle&v=B'), /mockup=zz-zelle;variante=B/)
assert.equal(erhalten.at(-1)!.fall, fall)
assert.equal(erhalten.at(-1)!.ersatz, ersatzB)
assert.match(zelle('mockup=zz-zelle'), /mockup=zz-zelle;variante=<\/p>$/)
assert.equal(erhalten.at(-1)!.variante, '')
assert.deepEqual(erhalten.at(-1)!.ersatz, {})
assert.match(zelle('mockup=zz-zelle&v=A'), /^<style>\.zz\{\}<\/style>/)
assert.doesNotMatch(zelle('mockup=zz-zelle&v=B'), /<style>/)
assert.match(zelle('mockup=zz-zelle&v=Z'), /variante=Z/)
assert.equal(zelle('mockup=gibt-es-nicht'), '')
assert.equal(zelle(''), '')

// --- Ausschnitt `entwurf`: Entwurf der Variante, Vorher = heutige Seite oder „Neu“.
assert.equal(EIGENE_AUSSCHNITTE.entwurf, EntwurfAnsicht)
const zeigeNutzer = (name: string) => (e: { fall: Fall }) => createElement('p', null, `${name}:${e.fall.nutzer?.merkliste.length}`)
mockup({ name: 'zz-neu', titel: 'Neu', ausschnitt: 'entwurf', faelle: [], varianten: { A: { ersatz: {}, entwurf: zeigeNutzer('EA') }, B: { ersatz: {}, entwurf: zeigeNutzer('EB') }, C: { ersatz: {} } } })
mockup({ name: 'zz-heute', titel: 'Heute', ausschnitt: 'entwurf', faelle: [], vorher: zeigeNutzer('HEUTE'), varianten: { A: { ersatz: {}, entwurf: zeigeNutzer('EA') } } })
const ansicht = (mockupName: string, variante: string) => rendere(EntwurfAnsicht, { fall, ersatz: {}, mockup: mockupName, variante })
assert.match(ansicht('zz-neu', 'A'), /EA:3/)
assert.match(ansicht('zz-neu', 'B'), /EB:3/)
assert.match(ansicht('zz-heute', ''), /HEUTE:3/)
assert.match(ansicht('zz-neu', ''), /Neu – diese Ansicht gibt es heute nicht/)
assert.match(ansicht('zz-neu', 'C'), /Neu – diese Ansicht/)
assert.match(ansicht('zz-heute', 'Z'), /Neu – diese Ansicht/)
assert.match(ansicht('gibt-es-nicht', 'A'), /Neu – diese Ansicht/)

// --- Prüfstein `empfehlung-reise`: Vorschläge je Nutzer-Fall.
const bestand = fertig.faelle.alle!['titles.json'] as Title[]
const data = { titles: bestand, titleById: new Map(bestand.map((t) => [t.id, t])) }
const vorschlaege = (nutzerFall: string) => rendere(VorschlaegeAnsicht, { fall: fertig.faelle[nutzerFall]!, data })
const zeilen = (html: string) => html.match(/<li /g)?.length ?? 0
const gemerkt = (html: string) => html.match(/aria-label="Gemerkt"/g)?.length ?? 0
const aktiv = vorschlaege('nutzer-aktiv')
assert.equal(zeilen(aktiv), 5)
assert.equal(gemerkt(aktiv), 3)
assert.deepEqual([...aktiv.matchAll(/Titel (\d+)</g)].map((m) => Number(m[1])), [10, 11, 12, 18, 19])
for (const gesehen of [13, 14, 15, 16, 17]) assert.ok(!aktiv.includes(`Titel ${gesehen}<`), `gesehen ${gesehen} fehlt`)
assert.ok(aktiv.indexOf('Gemerkt') < aktiv.indexOf('Titel 10<') + 400)
const neu = vorschlaege('nutzer-neu')
assert.equal(zeilen(neu), 5)
assert.equal(gemerkt(neu), 0)
assert.deepEqual([...neu.matchAll(/Titel (\d+)</g)].map((m) => Number(m[1])), [10, 11, 12, 13, 14])
assert.match(neu, /Fünf Vorschläge für dich/)

const reise = mockupMit('empfehlung-reise')!
assert.deepEqual(reise.faelle, ['nutzer-neu', 'nutzer-aktiv'])
assert.equal(reise.ausschnitt, 'entwurf')
assert.deepEqual(Object.keys(reise.varianten), ['A', 'B'])
assert.notEqual(reise.varianten.A.entwurf, reise.varianten.B.entwurf)
assert.match(ansicht('empfehlung-reise', 'A'), /Entdecken/)
assert.match(ansicht('empfehlung-reise', 'A'), /Los geht&#x27;s/)
assert.doesNotMatch(ansicht('empfehlung-reise', 'B'), /Entdecken/)
assert.match(ansicht('empfehlung-reise', ''), /Neu – diese Ansicht/)

// --- Bildbeleg „Verpasst?: Heute“ (11.12.2026): Favoriten aus den echten Terminen des eingefrorenen Tages.
{
  const ev = (titleId: number, date: string, time: string) => ({ id: `${titleId}${date}`, releaseSlug: `r${titleId}`, titleId, date, time, platform: 'tv', releaseType: 'weekly', episode: 1, name: `T${titleId}` }) as never
  const gewaehlt = waehleVerpasstFavoriten([ev(1, '2026-10-11', '01:55'), ev(2, '2026-10-09', '17:10'), ev(3, '2026-10-12', '17:10'), ev(4, '2026-10-10', '22:00')], '2026-10-11', '20:00')
  assert.deepEqual([...gewaehlt].sort(), [1, 2, 4], 'je ein Titel mit Termin heute, gestern und früher; Zukunft fehlt')
}

// --- „Demnächst“ nach Erscheinungsart (Issue 7885): Regel der Zeile, Abzeichen und die drei Varianten.
{
  const HEUTE = '2026-10-11'
  let nr = 0
  const termin = (titleId: number, platform: string, releaseType: string, tag?: string, mehr: object = {}) =>
    ({ slug: `r${nr++}`, titleId, name: `T${titleId}`, platform, releaseType, schedule: tag ? { firstEpisodeDate: tag } : {}, ...mehr }) as unknown as Release
  const art = (rs: Release[], ab?: string) => erscheinungsArt(rs, ab, HEUTE)
  assert.deepEqual(art([termin(1, 'netflix', 'weekly', '2026-11-20'), termin(1, 'disc', 'disc', '2026-11-20')], '2026-11-20'), { art: 'stream', auchDisc: true }, 'Stream und Disc am selben Tag: Zeile Stream, Disc im Abzeichen')
  assert.deepEqual(art([termin(1, 'crunchyroll', 'weekly'), termin(1, 'disc', 'disc', '2026-12-04')], '2026-12-04'), { art: 'disc', auchDisc: false }, 'Stream ohne Datum plus Disc mit Datum: Zeile Disc')
  assert.equal(art([termin(1, 'disc', 'disc', '2026-12-18'), termin(1, 'kino', 'movie', '2026-10-15')], '2026-10-15').art, 'kino', 'mehrere Termine: der früheste zählt')
  assert.equal(art([termin(1, 'tv', 'movie', '2026-12-25')], '2026-12-25').art, 'tv')
  assert.equal(art([termin(1, 'primevideo', 'disc', '2026-12-25')], '2026-12-25').art, 'disc', 'Disc gilt auch über die Art des Termins')
  assert.equal(art([termin(1, 'disc', 'disc', '2026-12-10')], '2026-10-23').art, 'disc', 'Datum aus der Erstausgabe: der früheste kommende Termin sagt, wo')
  assert.equal(art([termin(1, 'netflix', 'batch', '2026-01-01'), termin(1, 'disc', 'disc', '2026-12-10')], '2026-10-23').art, 'disc', 'ein vergangener Termin sagt nicht, wo es demnächst erscheint')
  assert.equal(art([termin(1, 'netflix', 'weekly', '2026-11-20', { widerlegt: { quelle: 'x' } }), termin(1, 'disc', 'disc', '2026-11-20')], '2026-11-20').art, 'disc', 'ein widerlegter Termin zählt nicht')
  assert.deepEqual(art([], '2026-11-16'), { art: 'offen', auchDisc: false }, 'ohne Termin bleibt der Ort offen')
  assert.equal(datumKurz('2026-11-07', HEUTE), '07.11.')
  assert.equal(datumKurz('2027-01-06', HEUTE), '06.01.27', 'anderes Jahr steht dabei')

  const t = (id: number, name: string, mehr: object = {}) => ({ id, titleDe: name, coverImage: `https://bild.invalid/${id}.jpg`, streams: [], watchLinks: [], genres: [], ...mehr }) as unknown as Title
  const quelle = { platform: 'crunchyroll', omuAb: '2026-10-03', quellen: ['https://beleg.invalid/de'], stand: '2026-09-15' }
  const titelListe = [
    t(1, 'Strom'), t(2, 'Lichtspiel'), t(3, 'Scheibe Eins'), t(4, 'Scheibe Zwei'), t(5, 'Beides'),
    t(6, 'Angesagt', { ohneSynchro: true, ankuendigung: { ...quelle, synchro: 'angekuendigt' } }),
    t(7, 'Nur Untertitel', { ohneSynchro: true, ankuendigung: { ...quelle, synchro: 'offen' } }),
    t(8, 'Ohne Beleg', { ohneSynchro: true, ankuendigung: { ...quelle, synchro: 'angekuendigt', quellen: [] } }),
    t(9, 'Verlag', { ohneSynchro: true, synchroAnkuendigung: { anbieter: 'KSM', zeitraum: '2027', quelle: 'https://beleg.invalid/ksm', stand: '2026-08-02' } }),
    t(10, 'Längst da'),
    t(11, 'Trickfilm', { ohneSynchro: true, westlich: true, synchroAnkuendigung: { anbieter: 'KSM', zeitraum: '2027', quelle: 'https://beleg.invalid/ksm', stand: '2026-08-02' } }),
    t(12, 'Schon auf Disc', { ankuendigung: { ...quelle, synchro: 'angekuendigt' } }),
  ]
  const termine = [
    termin(1, 'netflix', 'weekly', '2027-01-06'), termin(2, 'kino', 'movie', '2026-10-15'), termin(2, 'disc', 'disc', '2026-12-18'),
    termin(3, 'disc', 'disc', '2026-12-04'), termin(4, 'disc', 'disc', '2026-11-20'), termin(5, 'adn', 'batch', '2026-11-27'), termin(5, 'disc', 'disc', '2026-11-27'),
    termin(10, 'disc', 'disc', '2020-01-01'), termin(10, 'disc', 'disc', '2026-12-01'), termin(12, 'disc', 'disc', '2026-01-01'),
  ]
  const releasesByTitle = new Map<number, Release[]>()
  for (const r of termine) releasesByTitle.set(r.titleId, [...(releasesByTitle.get(r.titleId) ?? []), r])
  const zeilen = bildeZeilen(titelListe, releasesByTitle, HEUTE)
  assert.deepEqual(zeilen.map((z) => [z.art, z.eintraege.map((e) => e.titelId)]), [['stream', [5, 1]], ['kino', [2]], ['disc', [4, 3]], ['angekuendigt', [6, 9]]], 'feste Reihenfolge, je Zeile nächster Termin zuerst, leere Zeilen fehlen, „Längst da“ fehlt')
  assert.deepEqual(angekuendigteOhneTermin(titelListe, releasesByTitle, HEUTE).map((e) => e.titelId), [6, 9], 'ohne Quelle, nur Untertitel, Trickfilm oder schon erschienen: nicht dabei')
  const eintrag = (id: number) => zeilen.flatMap((z) => z.eintraege).find((e) => e.titelId === id)!
  assert.deepEqual(abzeichenVon(eintrag(5), HEUTE), { haupt: '27.11. + Disc' })
  assert.deepEqual(abzeichenVon({ ...eintrag(1), staffel: 'Staffel 2' }, HEUTE), { haupt: '06.01.27', klein: 'Staffel 2' })
  assert.deepEqual(abzeichenVon(eintrag(9), HEUTE), { haupt: '2027' })
  assert.equal(abzeichenVon(eintrag(6), HEUTE), undefined, 'ohne Datum, Zeitraum und Staffel kein Abzeichen')
  assert.deepEqual(abzeichenVon({ ...eintrag(6), staffel: 'Staffel 3' }, HEUTE), { haupt: 'Staffel 3' })

  const bestandDemnaechst = { releasesByTitle } as unknown as Dataset
  const nachher = (variante: 'A' | 'B' | 'C') => rendere(DemnaechstAnsicht, { variante, data: bestandDemnaechst, titel: titelListe, today: HEUTE })
  const treffer = (html: string, muster: RegExp) => [...html.matchAll(muster)].map((m) => m[1])
  for (const [variante, form] of [['A', 'pille'], ['B', 'blatt'], ['C', 'leiste']] as const) {
    const html = nachher(variante)
    assert.match(html, new RegExp(`data-zeilen="${variante}"`))
    assert.deepEqual(treffer(html, /data-zeilen-kopf="(\w+)"/g), ['stream', 'kino', 'disc', 'angekuendigt'], `${variante}: Zeilen in fester Reihenfolge`)
    assert.deepEqual(treffer(html, /data-zeilen-karte="(\w+)"/g), ['stream', 'stream', 'kino', 'disc', 'disc', 'angekuendigt'], `${variante}: Karten mit Abzeichen je Zeile („Angesagt“ trägt keins)`)
    assert.deepEqual([...new Set(treffer(html, /data-abzeichen="(\w+)"/g))], [form], `${variante}: eigene Form des Abzeichens`)
    assert.equal((html.match(/class="ak-oeffnen/g) ?? []).length, 7, `${variante}: sieben Karten`)
    assert.match(html, /Demnächst<!-- --> <span[^>]*>· <!-- -->7</)
    assert.match(html, /27\.11\. \+ Disc/)
    const platz = treffer(html, /data-streifen-platz="([^"]+)"/g)
    assert.equal(platz.length, 1, `${variante}: nur die Karte mit Streifen und Abzeichen („Verlag“) trägt den Platzhalter`)
    assert.ok(html.includes(`>${platz[0]}</span>`), `${variante}: der Platzhalter trägt den Text des Streifens der Karte`)
    assert.match(html, /data-streifen-platz="[^"]+" class="invisible[^"]*"><\/span>/, `${variante}: Platzhalter unsichtbar und ohne Textknoten`)
    assert.doesNotMatch(html, />ab \d\d\.\d\d\.</, `${variante}: die Pille „ab …“ unter dem Titel entfällt`)
    assert.doesNotMatch(html, />angekündigt</, `${variante}: „angekündigt“ sagt die Zeile, nicht die Karte`)
    for (const fehlt of ['Nur Untertitel', 'Ohne Beleg', 'Längst da', 'Trickfilm', 'Schon auf Disc']) assert.ok(!html.includes(fehlt), `${variante}: ${fehlt} steht nicht unter „Demnächst“`)
  }
  assert.match(nachher('C').replaceAll('<!-- -->', ''), /2 Titel · ab 27\.11\./, 'C: die Kopf-Kachel nennt Zahl und nächsten Termin')
  assert.equal(rendere(DemnaechstAnsicht, { variante: 'A', data: bestandDemnaechst, titel: [t(10, 'Längst da')], today: HEUTE }), '<div class="p-4"></div>', 'nichts unter „Demnächst“: keine Überschrift')

  const vorher = rendere(DemnaechstVorher, { data: bestandDemnaechst, titel: titelListe, today: HEUTE })
  assert.deepEqual(treffer(vorher, />(ab \d\d\.\d\d\.)</g), ['ab 15.10.', 'ab 20.11.', 'ab 27.11.', 'ab 04.12.', 'ab 06.01.'], 'Vorher: das echte Raster mit der Pille unter dem Titel')
  assert.match(vorher, />angekündigt</)
  assert.doesNotMatch(vorher, /data-abzeichen/)

  const lanes = mockupMit('demnaechst-lanes')!
  assert.equal(lanes.ausschnitt, 'entwurf')
  assert.deepEqual(Object.keys(lanes.varianten), ['A', 'B', 'C'])
  assert.equal(new Set(Object.values(lanes.varianten).map((v) => v.entwurf)).size, 3, 'jede Variante hat ihren eigenen Entwurf')
  assert.ok(lanes.vorher, 'Vorher ist ein Bauteil, nicht „Neu“')
  const imRaster = mockupMit('demnaechst-lanes-kachel')!
  assert.equal(imRaster.ausschnitt, 'kachel')
  assert.deepEqual([lanes.faelle[0], ...imRaster.faelle], ['demnaechst-alle', 'demnaechst-alle'], 'beide zeigen den eigenen Bestand, nicht `alle`')
  assert.equal(new Set(Object.values(imRaster.varianten).map((v) => v.ersatz.DbRaster)).size, 3, 'im echten Raster tauscht jede Variante nur `DbRaster`')
}

console.log('buehne-entwurf-render.test: ok')
