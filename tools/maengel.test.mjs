/**
 * Test von `tools/maengel.mjs` (Übersicht und `--top` des Mängel-Registers): Rangfolge nach Wirkung, bei gleicher Wirkung
 * Erstausgabe ab 2021 vor 2020 und früher, Termin in 30 Tagen vor späterem Termin vor keinem, dann laufend vor beendet, dann Titelrang `tr`; Filter `--wer`.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ALT_TAGE_HAND, AUSLASSLISTEN, LOESBAR, alteHandZeilen, alteWegZeilen, ALT_TAGE_WEG, blockiertZeilen, erschieneneKennungen, jahresGruppe, jahresZeilen, laeuft, loesbarerWeg, nextTop, terminStufe, trendZeilen, uebersicht, vorstandLesen } from './maengel.mjs'

// Typdatei `tools/maengel.d.mts` für den Import aus `pipeline/check-qualitaet.ts`: sie muss die Wache benennen.
assert.match(readFileSync(new URL('./maengel.d.mts', import.meta.url), 'utf8'), /^export function alteHandZeilen\(/m, 'maengel.d.mts deklariert alteHandZeilen')

const HEUTE = '2026-11-16'
const KOPIEN = ['maengel.mjs', 'handlung-offen.mjs']

// Typdatei `tools/handlung-offen.d.mts` für den Import aus `pipeline/`: Sie nennt genau die Exporte des Werkzeugs.
const exporte = (datei) => [...readFileSync(new URL(`./${datei}`, import.meta.url), 'utf8').matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]).sort()
assert.deepEqual(exporte('handlung-offen.d.mts'), exporte('handlung-offen.mjs'))
assert.equal(exporte('handlung-offen.mjs').length, 5)
const zeile = (t, art, wirkung, wer, status = 'offen') => ({ t, art, wirkung, wer, status, seit: '2026-11-01' })
const register = {
  zeilen: [
    zeile(1, 'fsk', 2, 'auto:justwatch'),
    zeile(1, 'kein-weg', 3, 'daniel'),
    zeile(2, 'cover', 3, 'auto:tmdb-poster'),
    zeile(3, 'cover', 3, 'auto:tmdb-poster'),
    zeile(4, 'cover', 3, 'auto:tmdb-poster'),
    zeile(5, 'cover', 3, 'auto:tmdb-poster'),
    zeile(6, 'banner', 1, 'auto:tmdb-banner'),
    zeile(7, 'cover', 3, 'auto:tmdb-poster', 'behoben'),
  ],
}
const titel = [
  { id: 1, titleDe: 'Eins', tr: 50, jpEnd: '2020-01-01' },
  { id: 2, titleDe: 'Zwei', tr: 40, jpEnd: '2020-01-01' },
  { id: 3, titleDe: 'Drei', tr: 30, jpEnd: '2020-01-01' },
  { id: 4, titleDe: 'Vier', tr: 20 },
  { id: 5, titleDe: 'Fünf', tr: 10 },
  { id: 6, titleDe: 'Sechs', tr: 1 },
  { id: 7, titleDe: 'Sieben', tr: 2 },
]
const events = [
  { titleId: 3, date: '2026-11-20' },
  { titleId: 5, date: '2027-03-01' },
  { titleId: 2, date: '2026-11-01' },
]

assert.equal(terminStufe(3, events, HEUTE), 0, 'Termin in 30 Tagen: Stufe 0')
assert.equal(terminStufe(5, events, HEUTE), 1, 'Termin später: Stufe 1')
assert.equal(terminStufe(2, events, HEUTE), 2, 'nur ein vergangener Termin: wie keiner')
assert.equal(terminStufe(9, events, HEUTE), 2, 'kein Termin: Stufe 2')

const alle = nextTop(register, titel, events, HEUTE, 10)
assert.deepEqual(alle.map((e) => e.t), [3, 5, 4, 2, 1, 6], 'Wirkung vor Termin: 3 (Termin ≤ 30 T), 5 (später), 4 (laufend), 2 (beendet, Rang 40), 1 (Wirkung 3 durch kein-weg, Rang 50), 6 (Wirkung 1); behobene Zeile fehlt')
assert.deepEqual(alle.find((e) => e.t === 1).arten, ['fsk', 'kein-weg'], 'alle offenen Arten des Titels, höchste Wirkung zählt')
assert.equal(alle.find((e) => e.t === 1).wirkung, 3)
assert.ok(!alle.some((e) => e.t === 7), 'behoben zählt nicht')

assert.deepEqual(nextTop(register, titel, events, HEUTE, 2).map((e) => e.t), [3, 5], 'N begrenzt')
assert.deepEqual(nextTop(register, titel, events, HEUTE, 10, 'daniel').map((e) => e.t), [1], '--wer daniel: nur Zeilen dieser Klasse')
assert.deepEqual(nextTop(register, titel, events, HEUTE, 10, 'auto').map((e) => e.t), [3, 5, 4, 2, 1, 6], '--wer auto: Klasse vor dem Doppelpunkt')
assert.deepEqual(nextTop(register, titel, events, HEUTE, 10, 'hand'), [], '--wer hand: nichts')
assert.equal(nextTop({ zeilen: [zeile(99, 'cover', 3, 'daniel')] }, titel, events, HEUTE, 5)[0].name, '?', 'Titel ohne Eintrag in titles.json: Name „?“')

/* laufend: Film nie, Altbestand ohne Ende nach Jahr, neue Serie ohne Ende ja (Echtformen: Zorro, 10009970, Ranma S3). */
assert.equal(laeuft({ format: 'MOVIE' }, HEUTE), false, 'Film ohne jpEnd')
assert.equal(laeuft({ format: 'TV', jpYear: 1977 }, HEUTE), false, 'Altbestand 1977 ohne jpEnd')
assert.equal(laeuft({ format: 'TV', jpYear: 2026 }, HEUTE), true, 'Serie 2026 ohne jpEnd')
assert.equal(laeuft({ format: 'TV' }, HEUTE), true, 'ohne jedes Jahr: unbekannt gilt als laufend wie bisher')

/* Übersicht: Wirkung und wer stammen aus dem Zähler, auch bei Arten ohne offene Zeile. */
const zeilenUebersicht = uebersicht({
  stand: HEUTE,
  zaehler: {
    fsk: { wirkung: 2, wer: 'auto:justwatch', offen: 5, neu: 1, behoben: 2, rueckfall: 0, ausnahme: 3 },
    banner: { wirkung: 1, wer: 'auto:tmdb-banner', offen: 0, neu: 0, behoben: 0, rueckfall: 0, ausnahme: 0 },
  },
  zeilen: [],
  hinweis: 'Vorfassung kaputt',
})
assert.equal(zeilenUebersicht[0], `Mängel am ${HEUTE}`)
assert.match(zeilenUebersicht.find((z) => z.startsWith('fsk')), /fsk +5 +1 +2 +0 +3 +W2 +auto:justwatch$/, 'Zahlen, Wirkung und wer der Art')
assert.match(zeilenUebersicht.find((z) => z.startsWith('banner')), /banner +0 +0 +0 +0 +0 +W1 +auto:tmdb-banner$/, 'Art ohne offene Zeile zeigt Wirkung und wer')
assert.equal(zeilenUebersicht.at(-1), 'Hinweis: Vorfassung kaputt', 'Hinweis des Baus steht am Ende')
/* Erstausgabe 2020 und früher (F152, 21.11.2026): bleibt Mangel, steht in --top hinter neueren; ohne Jahr wird nicht zurückgestellt. Alte haben hier den besseren Titelrang, damit nur die Jahresregel sie nach hinten schiebt. */
const jahrRegister = { zeilen: [1, 2, 3, 4, 5, 6].map((t) => zeile(t, 'kein-weg', 3, 'daniel')).concat(zeile(7, 'erstausgabe-ohne-weg', 3, 'daniel'), zeile(8, 'kein-weg', 3, 'daniel', 'behoben')) }
const mitJahr = (id, tr, von) => ({ id, tr, titleDe: `T${id}`, jpEnd: '2020-01-01', ...(von ? { deErstausgabe: { von, synchro: true } } : {}) })
const jahrTitel = [mitJahr(1, 1, '1998-05-01'), mitJahr(2, 2, '2020-12-31'), mitJahr(3, 3, '2021-01-01'), mitJahr(4, 4, '2024-04-04'), mitJahr(5, 5), mitJahr(6, 6, 'unklar'), mitJahr(7, 7, '2003')]
assert.deepEqual(nextTop(jahrRegister, jahrTitel, [], HEUTE, 10).map((e) => e.t), [3, 4, 5, 6, 1, 2, 7], 'gleiche Wirkung: ab 2021 und ohne Jahr vor ≤ 2020 (Grenze 2020/2021), darin nach Rang')
assert.equal(nextTop(jahrRegister, jahrTitel, [], HEUTE, 10).length, 7, 'alte Titel bleiben in der Liste (Mangel zählt weiter)')
assert.deepEqual(['1998-05-01', '2020-12-31', '2021-01-01', '2024-04-04', undefined, 'unklar'].map((von) => jahresGruppe(von ? { deErstausgabe: { von } } : {})), ['alt', 'alt', 'neu', 'neu', 'ohneJahr', 'ohneJahr'], 'Jahr aus deErstausgabe.von; fehlend oder unlesbar: ohneJahr')
assert.deepEqual([{ zeitraum: '02.2003 - 03.2003' }, { zeitraum: '1998 - 1999' }, { zeitraum: '01.2002' }, { zeitraum: '2021' }, { zeitraum: '?' }, { von: '2022-01-01', zeitraum: '1990' }, { zeitraum: '12.2020 - 01.2021' }, { zeitraum: '? - 1987' }].map((deErstausgabe) => jahresGruppe({ deErstausgabe })), ['alt', 'alt', 'alt', 'neu', 'ohneJahr', 'neu', 'alt', 'alt'], 'ohne von zählt das erste Jahr aus zeitraum; von geht vor')
assert.deepEqual(nextTop({ zeilen: [zeile(1, 'kein-weg', 3, 'daniel'), zeile(3, 'fsk', 1, 'auto:x')] }, jahrTitel, [], HEUTE, 10).map((e) => e.t), [1, 3], 'Wirkung bleibt vor dem Jahr: alt mit Wirkung 3 vor neu mit Wirkung 1')
assert.deepEqual(jahresZeilen(jahrRegister, jahrTitel), ['kein-weg: ≤ 2020 2 · ab 2021 2 · ohne Jahr 2', 'erstausgabe-ohne-weg: ≤ 2020 1 · ab 2021 0 · ohne Jahr 0'], 'getrennte Zählung offener Weg-Mängel; behobene zählen nicht')

/* --loesbar (19.12.2026): nur Arten ohne gesperrte Quelle (Tabelle LOESBAR), nur an erschienenen Titeln, außer die Art ist auch vorab lösbar. Je Rolle zwei Glieder. */
const lbRegister = {
  zeilen: [
    zeile(1, 'folgenzahl-widerspruch', 2, 'hand:synchro-belegen'), // lösbar, erschienen
    zeile(2, 'folgenzahl-widerspruch', 2, 'hand:synchro-belegen'), // lösbar, unveröffentlicht: nicht vorab
    zeile(3, 'fsk', 2, 'auto:justwatch'), // nicht lösbar, erschienen
    zeile(4, 'fsk', 2, 'auto:justwatch'), // nicht lösbar, unveröffentlicht
    zeile(5, 'studio', 2, 'hand:studio-von-hand'), // lösbar auch vorab (Studio steht vor dem Start fest), unveröffentlicht
    zeile(6, 'cover', 3, 'auto:tmdb-poster'), // erschienen: Cover gesperrt, Handlung lösbar
    zeile(6, 'handlung-satz', 2, 'hand:handlung-satz'), // lösbar, auch vorab
    zeile(7, 'neue-art', 3, 'auto:x'), // Art ohne Einstufung gilt als nicht lösbar
    zeile(8, 'adresse-mehrfach', 3, 'hand:synchro-belegen', 'behoben'),
    zeile(9, 'adresse-mehrfach', 2, 'hand:synchro-belegen'), // erschienen nur durch deutsche Erstausgabe 2001
    zeile(10, 'adresse-mehrfach', 2, 'hand:synchro-belegen'), // Erstausgabe erst 2027
    zeile(11, 'adresse-mehrfach', 2, 'hand:synchro-belegen'), // Erstausgabe nur Jahr 2026: noch nicht vor dem Jahr heute
  ],
}
const lbTitel = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({ id, titleDe: `T${id}`, tr: id })).concat([{ id: 9, titleDe: 'T9', tr: 9, deErstausgabe: { von: '2001-05-01' } }, { id: 10, titleDe: 'T10', tr: 10, deErstausgabe: { von: '2027-01-01' } }, { id: 11, titleDe: 'T11', tr: 11, deErstausgabe: { zeitraum: '2026' } }])
const lbEvents = [1, 3, 6, 7, 8].map((titleId) => ({ titleId, date: '2026-10-01' })).concat([{ titleId: 2, date: '2026-12-01' }, { titleId: 4, date: HEUTE }])
const lb = nextTop(lbRegister, lbTitel, lbEvents, HEUTE, 10, undefined, true)
assert.deepEqual(lb.map((e) => e.t), [1, 5, 6, 9], 'lösbar und erschienen (1), vorab lösbar (5), erschienen mit lösbarer Art (6), nur Erstausgabe davor (9); nicht lösbar, unveröffentlicht, unbekannt, behoben fehlen')
assert.deepEqual(lb.find((e) => e.t === 6).arten, ['handlung-satz'], 'gesperrte Art (cover) steht nicht in den Arten')
assert.equal(lb.find((e) => e.t === 6).wirkung, 2, 'Wirkung zählt nur die lösbaren Zeilen (cover W3 nicht)')
assert.deepEqual(lb.find((e) => e.t === 1).wege, ['folgenzahl-widerspruch: ' + LOESBAR['folgenzahl-widerspruch'].weg], 'Weg je Zeile')
assert.deepEqual(nextTop(lbRegister, lbTitel, lbEvents, HEUTE, 10).map((e) => e.t), [6, 7, 2, 4, 1, 3, 5, 10, 11, 9], 'ohne --loesbar unverändert (alle offenen Titel, ohne Wege)')
assert.deepEqual(nextTop(lbRegister, lbTitel, lbEvents, HEUTE, 10).find((e) => e.t === 1).wege, [], 'ohne --loesbar keine Wege')
assert.deepEqual([loesbarerWeg('folgenzahl-widerspruch', true) !== null, loesbarerWeg('folgenzahl-widerspruch', false), loesbarerWeg('fsk', true), loesbarerWeg('studio', false) !== null, loesbarerWeg('gibt-es-nicht', true), loesbarerWeg('handlung-satz', false) !== null], [true, null, null, true, null, true], 'Tabelle: lösbar/erschienen, lösbar/unveröffentlicht, gesperrt, vorab, unbekannt')
assert.deepEqual([...erschieneneKennungen(lbTitel, lbEvents, HEUTE)].sort((a, b) => a - b), [1, 3, 6, 7, 8, 9], 'erschienen = Termin oder Erstausgabe vor heute (heute und später zählt nicht, ein bloßes Jahr erst im Folgejahr)')
for (const [art, e] of Object.entries(LOESBAR)) assert.ok(Boolean(e.weg) !== Boolean(e.sperre), `${art}: entweder Weg (lösbar) oder Sperre, nie beides oder keins`)

/* Auslasslisten: Titel mit ruhender Suche (`tools/handlung-offen.mjs`) fallen weg und werden gezählt. */
assert.deepEqual(AUSLASSLISTEN, { 'handlung-satz': 'data/handlung-offen.json' })
const aus = nextTop(lbRegister, lbTitel, lbEvents, HEUTE, 10, undefined, true, new Map([['handlung-satz', new Set([6])], ['adresse-mehrfach', new Set([9])], ['folgenzahl-widerspruch', new Set([5])]]))
assert.deepEqual(aus.map((e) => e.t), [1, 5], 'ausgelassen (6 bei handlung-satz, 9 bei adresse-mehrfach) fällt weg; die Kennung 5 gilt nur für ihre Art, nicht für studio')
assert.deepEqual(aus.verdeckt, { zeilen: 2, titel: 2 }, 'verdeckte Zeilen und Titel werden gezählt')
assert.deepEqual(nextTop(lbRegister, lbTitel, lbEvents, HEUTE, 10, undefined, true).verdeckt, { zeilen: 0, titel: 0 }, 'ohne Auslassliste nichts verdeckt')
assert.deepEqual(nextTop(lbRegister, lbTitel, lbEvents, HEUTE, 10, undefined, false, new Map([['handlung-satz', new Set([6])]])).map((e) => e.t), [6, 7, 2, 4, 1, 3, 5, 10, 11, 9], 'ohne --loesbar blendet die Auslassliste nichts aus')

/* Trend (05.12.2026): „offen“ fiel 337 → 156 nur durch Umbuchung in Ausnahmen (512 → 693), behoben blieb 0. */
const zaehler = (offen, ausnahme, behoben) => ({ wirkung: 2, wer: 'auto:x', offen, neu: 0, behoben, rueckfall: 0, ausnahme })
const reg = (z) => ({ stand: HEUTE, zaehler: z, zeilen: [] })
const umgebucht = trendZeilen(reg({ a: zaehler(300, 100, 0) }), reg({ a: zaehler(200, 200, 0) }))
assert.deepEqual(umgebucht.filter((z) => z.includes('WARNUNG')), ['⚠ WARNUNG Mängel a: offen −100 durch Ausnahme (+100), behoben ±0'], '−100 offen / +100 Ausnahme / 0 behoben: Warnung')
assert.match(umgebucht.find((z) => z.startsWith('a ')), /a +−100 +\+100 +±0$/, 'Δ-Spalten je Art')
const abgebaut = trendZeilen(reg({ a: zaehler(300, 100, 0) }), reg({ a: zaehler(200, 100, 100) }))
assert.ok(!abgebaut.some((z) => z.includes('WARNUNG')), '−100 offen / 0 Ausnahme / +100 behoben: keine Warnung')
assert.match(abgebaut.find((z) => z.startsWith('a ')), /a +−100 +±0 +\+100$/)
assert.ok(!trendZeilen(reg({ a: zaehler(300, 100, 0) }), reg({ a: zaehler(200, 150, 50) })).some((z) => z.includes('WARNUNG')), 'Ausnahme +50 gleich behoben +50: Grenze, keine Warnung')
assert.ok(trendZeilen(reg({ a: zaehler(300, 100, 0) }), reg({ a: zaehler(200, 151, 50) })).some((z) => z.includes('WARNUNG')), 'Ausnahme +51 über behoben +50: Warnung')
assert.ok(!trendZeilen(reg({ a: zaehler(300, 100, 0) }), reg({ a: zaehler(300, 100, 0) })).some((z) => z.includes('WARNUNG')), 'nichts geändert: keine Warnung')
assert.ok(!trendZeilen(reg({ a: zaehler(300, 100, 10) }), reg({ a: zaehler(250, 100, 0) })).some((z) => z.includes('WARNUNG')), 'Ausnahme unverändert, behoben gesunken: keine Warnung (Ausnahme muss steigen)')
assert.ok(!trendZeilen(reg({ a: zaehler(300, 100, 0) }), reg({ a: zaehler(400, 150, 0) })).some((z) => z.includes('WARNUNG')), 'offen gestiegen: nichts versteckt, keine Warnung')
assert.equal(trendZeilen(reg({}), reg({ neu: zaehler(5, 0, 0) })).length, 1, 'Art, die der Vorstand nicht kennt: nur die Kopfzeile')
assert.equal(trendZeilen(reg({ a: zaehler(5, 1, 1) }), reg({ a: zaehler(5, 1, 1) })).length, 1, 'Art ohne Änderung: keine Zeile')

/* Blockiert (N-748): Quelle gesperrt. Sichtbar und gezählt, nicht „offen“, von --top nicht vorgeschlagen, kein Umweg um die Trend-Warnung. */
const mitBlock = (offen, blockiert, behoben = 0) => ({ ...zaehler(offen, 0, behoben), blockiert })
const sperreZeile = (t, art, quelle) => ({ ...zeile(t, art, 3, 'auto:anbieterkalender', 'blockiert'), quelle, grund: `Seite nur bei ${quelle}`, beleg: '2026-12-19 Abruf gesperrt' })
const blockReg = { stand: HEUTE, zaehler: {}, zeilen: [zeile(1, 'weg-ohne-adresse', 3, 'auto:anbieterkalender'), sperreZeile(2, 'weg-ohne-adresse', 'plus.rtl.de'), sperreZeile(3, 'termin-geschaetzt-ohne-weg', 'amazon.de'), zeile(4, 'weg-ohne-adresse', 3, 'auto:anbieterkalender', 'behoben')] }
assert.deepEqual(nextTop(blockReg, titel, events, HEUTE, 10).map((e) => e.t), [1], '--top: nur der offene Mangel (1); blockiert (2, 3) und behoben (4) werden nicht vorgeschlagen')
assert.deepEqual(nextTop({ zeilen: [sperreZeile(2, 'weg-ohne-adresse', 'plus.rtl.de')] }, titel, events, HEUTE, 10), [], '--top: nur blockierte Zeilen ergeben nichts')
assert.deepEqual(blockiertZeilen(blockReg), ['Blockiert, Quelle gesperrt (2, nicht in „offen“, nicht lösbar vorgeschlagen):', '  weg-ohne-adresse 2  plus.rtl.de — Seite nur bei plus.rtl.de (2026-12-19 Abruf gesperrt)', '  termin-geschaetzt-ohne-weg 3  amazon.de — Seite nur bei amazon.de (2026-12-19 Abruf gesperrt)'], 'Liste: Zahl, dann je Mangel Art, Kennung, Host, Grund, Beleg')
assert.deepEqual(blockiertZeilen({ zeilen: [zeile(1, 'weg-ohne-adresse', 3, 'auto:x'), zeile(4, 'weg-ohne-adresse', 3, 'auto:x', 'behoben')] }), [], 'ohne blockierte Zeile keine Ausgabe')
const umBlock = trendZeilen(reg({ a: mitBlock(5, 0) }), reg({ a: mitBlock(2, 3) }))
assert.deepEqual(umBlock.filter((z) => z.includes('WARNUNG')), ['⚠ WARNUNG Mängel a: offen −3 durch Sperre (+3 blockiert), behoben ±0'], 'offen −3 nur durch Sperre (+3), behoben 0: Warnung')
assert.ok(!trendZeilen(reg({ a: mitBlock(5, 0) }), reg({ a: mitBlock(2, 3, 3) })).some((z) => z.includes('WARNUNG')), 'Sperre +3 gleich behoben +3: Grenze, keine Warnung')
assert.ok(trendZeilen(reg({ a: mitBlock(5, 0) }), reg({ a: mitBlock(2, 4, 3) })).some((z) => z.includes('WARNUNG')), 'Sperre +4 über behoben +3: Warnung')
assert.ok(!trendZeilen(reg({ a: mitBlock(5, 0) }), reg({ a: mitBlock(6, 3) })).some((z) => z.includes('WARNUNG')), 'offen gestiegen: keine Warnung')
assert.ok(!trendZeilen(reg({ a: zaehler(5, 0, 0) }), reg({ a: zaehler(2, 0, 3) })).some((z) => z.includes('WARNUNG')), 'Vorfassung ohne Feld blockiert: lesbar, keine Warnung')

/* Alterswache für Hand-Mängel: je Hand-Art eine Zeile, wenn eine offene Zeile älter als 14 Tage ist (Stand minus seit). */
const altZeile = (t, art, wer, seit, status = 'offen') => ({ t, art, wirkung: 2, wer, status, seit })
const altReg = (zeilen) => ({ stand: '2026-12-05', zaehler: {}, zeilen })
assert.equal(ALT_TAGE_HAND, 14, 'Schwelle 14 Tage')
{
  const alt = altReg([
    altZeile(508, 'folgenzahl-widerspruch', 'hand:synchro-belegen', '2026-11-16'),
    altZeile(2043, 'folgenzahl-widerspruch', 'hand:synchro-belegen', '2026-11-20'),
    altZeile(99, 'studio', 'hand:studio-von-hand', '2026-11-18'),
    altZeile(98, 'studio', 'hand:studio-von-hand', '2026-11-16'),
  ])
  assert.deepEqual(alteHandZeilen(alt), [
    '⚠ WARNUNG Mängel alt: folgenzahl-widerspruch (hand:synchro-belegen) 2 offen seit mehr als 14 Tagen, älteste seit 2026-11-16, Titel 508, 2043',
    '⚠ WARNUNG Mängel alt: studio (hand:studio-von-hand) 2 offen seit mehr als 14 Tagen, älteste seit 2026-11-16, Titel 98, 99',
  ], 'zwei alte Arten mit je zwei alten Zeilen: eine Zeile je Art, IDs aufsteigend, ältestes seit')
  const still = altReg([
    altZeile(1, 'studio', 'hand:studio-von-hand', '2026-11-22'), // 13 Tage
    altZeile(2, 'studio', 'hand:studio-von-hand', '2026-11-21'), // genau 14 Tage: noch nicht
    altZeile(3, 'titel-de', 'hand:synchro-belegen', '2026-11-01', 'behoben'),
    altZeile(4, 'titel-de', 'hand:synchro-belegen', '2026-11-01', 'abwesend'),
    altZeile(5, 'fsk', 'auto:justwatch', '2026-11-01'),
    altZeile(6, 'kein-weg', 'daniel', '2026-11-01'),
  ])
  assert.deepEqual(alteHandZeilen(still), [], 'junge, behobene, abwesende, auto- und daniel-Zeilen: still')
  const gemischt = altReg([altZeile(7, 'studio', 'hand:studio-von-hand', '2026-11-20'), altZeile(8, 'studio', 'hand:studio-von-hand', '2026-12-01')])
  assert.match(alteHandZeilen(gemischt).join('\n'), /studio \(hand:studio-von-hand\) 1 offen .* Titel 7$/, 'nur die alte der beiden Zeilen zählt, die junge nicht')
  assert.equal(alteHandZeilen(altReg([altZeile(7, 'studio', 'hand:x', '2026-12-01')]), 3).length, 1, 'Schwelle als Parameter: 4 Tage alt, Grenze 3')
  const acht = altReg(Array.from({ length: 8 }, (_, i) => altZeile(100 - i, 'handlung-satz', 'hand:handlung-satz', '2026-11-16')))
  assert.match(alteHandZeilen(acht)[0], /8 offen .* Titel 93, 94, 95, 96, 97, 98, 99, 100$/, 'genau acht IDs: alle, kein Rest')
  const viele = altReg(Array.from({ length: 12 }, (_, i) => altZeile(100 - i, 'handlung-satz', 'hand:handlung-satz', '2026-11-16')))
  assert.match(alteHandZeilen(viele)[0], /12 offen .* Titel 89, 90, 91, 92, 93, 94, 95, 96 … \+4$/, 'mehr als acht IDs: die ersten acht, Rest als Zahl')
}

/* Git-Lesen in Wegwerf-Repos (mkdtemp, nie unter data/): Standard-Vorstand und --gegen. */
const gitIn = (ordner, ...a) => execFileSync('git', ['-C', ordner, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const schreibe = (ordner, z, text) => {
  mkdirSync(join(ordner, 'data'), { recursive: true })
  writeFileSync(join(ordner, 'data/maengel.json'), JSON.stringify(reg(z)))
  writeFileSync(join(ordner, 'andere.txt'), text)
  gitIn(ordner, 'add', '-A')
  gitIn(ordner, 'commit', '-m', text)
  return gitIn(ordner, 'rev-parse', 'HEAD')
}
const wurzel = mkdtempSync(join(tmpdir(), 'maengel-trend-'))
const einzel = mkdtempSync(join(tmpdir(), 'maengel-trend-1-'))
try {
  gitIn(wurzel, 'init', '-q')
  const eins = schreibe(wurzel, { a: zaehler(10, 0, 0) }, 'eins')
  const zwei = schreibe(wurzel, { a: zaehler(9, 0, 0) }, 'zwei')
  schreibe(wurzel, { a: zaehler(9, 0, 0) }, 'drei') // Register unverändert, nur andere Datei
  const vier = schreibe(wurzel, { a: zaehler(5, 4, 0) }, 'vier')
  assert.equal(vorstandLesen(wurzel).ref, zwei, 'Standard: der Commit, der die Datei vor dem letzten Stand änderte (nicht der Vorgänger-Commit überhaupt)')
  assert.equal(vorstandLesen(wurzel).register.zaehler.a.offen, 9)
  assert.equal(vorstandLesen(wurzel, eins).register.zaehler.a.offen, 10, '--gegen <ref>')
  writeFileSync(join(wurzel, 'data/maengel.json'), JSON.stringify(reg({ a: zaehler(1, 8, 0) })))
  assert.equal(vorstandLesen(wurzel).ref, vier, 'Arbeitsfassung weicht von HEAD ab: HEAD ist der Vorstand')
  assert.match(vorstandLesen(wurzel, 'gibt-es-nicht').fehler, /nicht lesbar/, 'unbekannter Ref: Fehler statt Abbruch')
  /* main als Prozess (AK_ROOT = Wegwerf-Repo): --gegen wird durchgereicht, Trend und Warnung erscheinen auf stdout. */
  const lauf = (umgebung, ...argumente) => spawnSync('node', [join(import.meta.dirname, 'maengel.mjs'), ...argumente], { env: { ...process.env, ...umgebung }, encoding: 'utf8', timeout: 30_000 })
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  writeFileSync(join(wurzel, 'public/data/titles.json'), '[]')
  schreibe(wurzel, { a: zaehler(5, 4, 0) }, 'fünf')
  const gegenEins = lauf({ AK_ROOT: wurzel }, '--gegen', eins)
  assert.equal(gegenEins.status, 0, gegenEins.stderr)
  assert.match(gegenEins.stdout, new RegExp(`Trend gegen ${eins}`), '--gegen erreicht vorstandLesen')
  assert.match(gegenEins.stdout, /⚠ WARNUNG Mängel a: offen −5 durch Ausnahme \(\+4\), behoben ±0/, 'Warnzeile auf stdout')
  const standard = lauf({ AK_ROOT: wurzel })
  assert.match(standard.stdout, /Trend gegen /, 'ohne --gegen: Standard-Vorstand, Trend steht da')
  assert.ok(!standard.stdout.includes(`Trend gegen ${eins}`), 'ohne --gegen nicht der Ref von eben')
  const unbekannt = lauf({ AK_ROOT: wurzel }, '--gegen', 'gibt-es-nicht')
  assert.match(unbekannt.stdout, /^Trend: Vorstand gibt-es-nicht nicht lesbar/m, 'Fehler wird als Zeile gezeigt, Exit 0')
  assert.equal(unbekannt.status, 0)
  /* Verdrahtung: main gibt die Alterswache aus (Wegwerf-Wurzel ohne Git, der Trend meldet dort nur den Fehler). */
  const altWurzel = mkdtempSync(join(tmpdir(), 'maengel-alt-'))
  try {
    mkdirSync(join(altWurzel, 'data'), { recursive: true })
    mkdirSync(join(altWurzel, 'public/data'), { recursive: true })
    writeFileSync(join(altWurzel, 'public/data/titles.json'), '[]')
    writeFileSync(join(altWurzel, 'data/maengel.json'), JSON.stringify(altReg([altZeile(508, 'folgenzahl-widerspruch', 'hand:synchro-belegen', '2026-11-16'), altZeile(2043, 'folgenzahl-widerspruch', 'hand:synchro-belegen', '2026-11-17')])))
    const altLauf = lauf({ AK_ROOT: altWurzel })
    assert.match(altLauf.stdout, /⚠ WARNUNG Mängel alt: folgenzahl-widerspruch \(hand:synchro-belegen\) 2 offen seit mehr als 14 Tagen, älteste seit 2026-11-16, Titel 508, 2043/, 'main gibt die Alterszeile aus')
  } finally {
    rmSync(altWurzel, { recursive: true, force: true })
  }
  /* Verdrahtung: main gibt die Wegwache aus (blockierter Weg ohne Adresse, 3 Tage alt, Titel aus titles.json). */
  const wegWurzel = mkdtempSync(join(tmpdir(), 'maengel-weg-'))
  try {
    mkdirSync(join(wegWurzel, 'data'), { recursive: true })
    mkdirSync(join(wegWurzel, 'public/data'), { recursive: true })
    writeFileSync(join(wegWurzel, 'public/data/titles.json'), JSON.stringify([{ id: 108553, titleDe: 'MHA Heroes Rising', streams: [{ platform: 'joyn', url: '' }] }]))
    writeFileSync(join(wegWurzel, 'data/maengel.json'), JSON.stringify({ stand: '2026-12-20', zaehler: {}, zeilen: [{ t: 108553, art: 'weg-ohne-adresse', wirkung: 3, wer: 'auto:anbieterkalender', status: 'blockiert', seit: '2026-12-17' }] }))
    const wegLauf = lauf({ AK_ROOT: wegWurzel })
    assert.match(wegLauf.stdout, /⚠ WARNUNG Weg ohne Adresse seit 3 Tagen: joyn — MHA Heroes Rising \(108553, blockiert\)/, 'main gibt die Wegzeile aus')
  } finally {
    rmSync(wegWurzel, { recursive: true, force: true })
  }
  /* Verdrahtung --loesbar: main reicht die Option an nextTop durch und druckt den Weg unter der Zeile. */
  const lbWurzel = mkdtempSync(join(tmpdir(), 'maengel-lb-'))
  try {
    mkdirSync(join(lbWurzel, 'data'), { recursive: true })
    mkdirSync(join(lbWurzel, 'public/data'), { recursive: true })
    const gross = (x) => x + 100000 // Kennungen mit fünf Stellen wie in der echten Datei
    writeFileSync(join(lbWurzel, 'public/data/titles.json'), JSON.stringify(lbTitel.map((t) => ({ ...t, id: gross(t.id) }))))
    writeFileSync(join(lbWurzel, 'public/data/events.json'), JSON.stringify(lbEvents.map((e) => ({ ...e, titleId: gross(e.titleId) }))))
    /* Vier Cartoons ohne Satz: -12 ruht, -13 hat seit der Suche eine Meldung, -14 einen Start, bei -15 ist die Suche über 30 Tage her; die drei stehen mit Namen da. */
    const gesucht = (gesuchtAm) => ({ titel: 'x', gesuchtAm, gesucht: ['TMDB'], grund: 'x' })
    writeFileSync(join(lbWurzel, 'public/data/cartoons.json'), JSON.stringify([-12, -13, -14, -15].map((id) => ({ id, titleDe: `Cartoon ${-id}` }))))
    writeFileSync(join(lbWurzel, 'public/data/news.json'), JSON.stringify([{ titelId: -13, am: '2026-11-10' }]))
    writeFileSync(join(lbWurzel, 'public/data/releases.json'), JSON.stringify([{ titleId: -14, schedule: { firstEpisodeDate: '2026-11-11' } }]))
    writeFileSync(join(lbWurzel, 'data/handlung-offen.json'), JSON.stringify({ 100006: gesucht('2026-11-01'), [-12]: gesucht('2026-11-01'), [-13]: gesucht('2026-11-01'), [-14]: gesucht('2026-11-01'), [-15]: gesucht('2026-10-01') }))
    writeFileSync(join(lbWurzel, 'data/maengel.json'), JSON.stringify({ stand: HEUTE, zeilen: [...lbRegister.zeilen.map((z) => ({ ...z, t: gross(z.t) })), ...[-12, -13, -14, -15].map((t) => zeile(t, 'handlung-satz', 2, 'hand:handlung-satz'))] }))
    const lbLauf = lauf({ AK_ROOT: lbWurzel }, '--top', '10', '--loesbar')
    assert.equal(lbLauf.status, 0, lbLauf.stderr)
    assert.equal(lbLauf.stdout.split('\n').filter((z) => /^ *-?\d+ {2}W/.test(z)).length, 6, '--loesbar: sechs Titel (Titel 6 und Cartoon -12 ruhen)')
    assert.match(lbLauf.stdout, /^ +-13 {2}W2 .*Cartoon 13 — handlung-satz$/m, 'Cartoon mit Namen, wieder fällig durch eine Meldung')
    assert.match(lbLauf.stdout, /^ +-14 {2}W2 .*Cartoon 14 — handlung-satz$/m, 'wieder fällig durch den Start')
    assert.match(lbLauf.stdout, /^ +-15 {2}W2 .*Cartoon 15 — handlung-satz$/m, 'wieder fällig nach 30 Tagen am Stand des Registers')
    assert.match(lbLauf.stdout, /^verdeckt durch Auslassliste \(data\/handlung-offen\.json\): 2 Zeilen an 2 Titeln$/m, 'Zählzeile am Ende')
    assert.match(lbLauf.stdout, /^ +Weg handlung-satz: Satz in data\/curated\/ein-satz-handlung\//m, 'Weg unter der Zeile')
    assert.equal(lauf({ AK_ROOT: lbWurzel }, '--top', '20').stdout.split('\n').filter((z) => /^ *-?\d+ {2}W/.test(z)).length, 14, 'ohne --loesbar alle vierzehn offenen Titel')
  } finally {
    rmSync(lbWurzel, { recursive: true, force: true })
  }
  /* Standardwurzel: eine Kopie des Werkzeugs im Wegwerf-Repo (tools/), ohne AK_ROOT liest sie dessen data/ (der echte Bestand ist in Tests gesperrt). */
  mkdirSync(join(wurzel, 'tools'), { recursive: true })
  for (const datei of KOPIEN) copyFileSync(join(import.meta.dirname, datei), join(wurzel, 'tools', datei))
  const ohneWurzel = spawnSync('node', [join(wurzel, 'tools/maengel.mjs'), '--gegen', eins], { env: { ...process.env, AK_ROOT: '' }, encoding: 'utf8', timeout: 30_000 })
  assert.match(ohneWurzel.stdout, new RegExp(`Trend gegen ${eins}`), `ohne AK_ROOT gilt das Elternverzeichnis von tools/ (Exit ${ohneWurzel.status}, stderr: ${ohneWurzel.stderr.slice(0, 300)})`)
  gitIn(einzel, 'init', '-q')
  schreibe(einzel, {}, 'nur')
  assert.match(vorstandLesen(einzel).fehler, /kein früherer Stand/, 'nur ein Commit der Datei: Hinweis auf flachen Klon')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(einzel, { recursive: true, force: true })
}
/* Alterswache für Wege ohne Adresse: älter als 1 Tag, `offen` und `blockiert` zählen, mit Anbieter und Titel. */
{
  const wegZeile = (t, seit, status = 'offen', art = 'weg-ohne-adresse') => ({ t, art, wirkung: 3, wer: 'auto:anbieterkalender', status, seit })
  const titel = [
    { id: 108553, titleDe: 'My Hero Academia: Heroes Rising', streams: [{ platform: 'crunchyroll', url: 'https://x/y' }, { platform: 'joyn', url: '' }] },
    { id: 2571, titleDe: 'Die Biene Maja', streams: [{ platform: 'rtlplus', url: '' }, { platform: 'rtlplus', url: '' }] },
    { id: 5, titleEn: 'Neu', streams: [{ platform: 'netflix', url: '' }] },
  ]
  const reg = { stand: '2026-12-20', zaehler: {}, zeilen: [wegZeile(108553, '2026-12-18', 'blockiert'), wegZeile(2571, '2026-12-15'), wegZeile(5, '2026-12-19'), wegZeile(6, '2026-12-10', 'behoben'), wegZeile(7, '2026-12-10', 'offen', 'cover'), wegZeile(8, '2026-12-10', 'abwesend')] }
  assert.equal(ALT_TAGE_WEG, 1, 'Schwelle 1 Tag')
  assert.deepEqual(alteWegZeilen(reg, titel), [
    '⚠ WARNUNG Weg ohne Adresse seit 5 Tagen: rtlplus — Die Biene Maja (2571, offen)',
    '⚠ WARNUNG Weg ohne Adresse seit 2 Tagen: joyn — My Hero Academia: Heroes Rising (108553, blockiert)',
  ], 'ältester zuerst, blockiert zählt, genau 1 Tag alt nicht, behoben/abwesend/andere Art nicht, Anbieter nur ohne Adresse und einmal')
  assert.equal(alteWegZeilen(reg, titel, 0).length, 3, 'Schwelle als Parameter: 0 Tage lässt den 1 Tag alten zu')
  assert.match(alteWegZeilen({ stand: '2026-12-20', zeilen: [wegZeile(99, '2026-12-01')] }, [])[0], /Anbieter unbekannt — \? \(99, offen\)/, 'Titel fehlt: kein Absturz')
}
console.log('maengel: ok')
