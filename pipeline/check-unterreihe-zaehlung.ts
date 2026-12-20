/**
 * Zusicherung: **Eine Unterreihe zählt für sich** (Auftrag 18.12.2026, Rest der Staffelzählung aus PR 3481). Baki 2018 und Baki Hanma stehen
 * bei fernsehserien.de als eigene Serien mit „Staffel 1, 2“; in der AniList-Reihe liefen sie als „Staffel 3, 4, 5“ von Baki. Ein Eintrag in
 * `data/unterreihe-von-hand.yaml` setzt `FranchiseMember.neueZaehlung`; `zaehlgruppen()` schneidet dort eine Gruppe, die für sich von 1 zählt,
 * die Reihenliste nennt sie „Eigene Staffelfolge“ (nicht „Neuverfilmung“). Läuft in `check:logic`.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FranchiseMember, Title } from '../shared/types.ts'
import { hauptstaffeln, staffelBeschriftungen, staffelStaende, zaehlgruppeVon, zaehlgruppen } from '../shared/titles.ts'
import { reihenGruppen } from '../web/src/components/detail/reihen-gruppen.ts'
import { ladeUnterreihenHand, markiereUnterreihen, unterreihenBeginne } from './bau/unterreihe.ts'
import { doppelteNummern } from './lib/remake-zaehlung-pruefung.ts'
import { staffelDesTitels } from './bau/widerlegung-staffel.ts'
import { reihenIndex, staffelNummer } from './lib/disc-verschiebungen-staffel.ts'
import { bewerteAbweichung } from './lib/staffelzaehlung-abweichung.ts'
import { reihennummer } from './lib/anbieter-zuschnitt.ts'

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const tv = (id: number, name: string, jpStart: string, mehr: Partial<FranchiseMember> = {}): FranchiseMember =>
  ({ id, name, format: 'TV', jpYear: Number(jpStart.slice(0, 4)), jpStart, episodes: 13, ...mehr }) as FranchiseMember
const nr = (m: Map<number, { staffel: number; von: number }>, id: number): string => (m.has(id) ? `${m.get(id)!.staffel}/${m.get(id)!.von}` : '-')
const ids = (g: FranchiseMember[]) => g.map((m) => m.id)

/** Die Reihe von Baki, verkürzt aus `franchises.json` (Kennung 287), 18.12.2026. */
const BAKI = (): FranchiseMember[] => [
  tv(287, 'Baki — the Grappler', '2001-01-09', { episodes: 24 }),
  tv(551, 'Baki (2)', '2001-07-24', { episodes: 24 }),
  tv(97888, 'Baki', '2018-06-25', { episodes: 26 }),
  tv(108522, 'Baki: Die Saga vom Raitai-Turnier', '2020-06-04', { staffelQuelle: 3 }),
  tv(124195, 'Baki Hanma', '2021-09-30', { episodes: 12 }),
  tv(146646, 'Baki Hanma: Staffel 2', '2023-07-26', { episodes: 27, staffelQuelle: 2 }),
]
const BAKI_MARKIERT = (): FranchiseMember[] => BAKI().map((m) => ({ ...m, neueZaehlung: m.id === 97888 || m.id === 124195 ? true : undefined }))

function zaehlung(): void {
  console.log('\nBaki (Anlassfall):')
  const alt = staffelStaende(hauptstaffeln(BAKI()), 'Baki — the Grappler')
  pruefe('ohne Unterreihe trägt Baki Hanma 2023 dieselbe „Staffel 2“ wie Baki (2) von 2001 (der alte Fehler)', nr(alt, 551) === '2/4' && nr(alt, 146646) === '2/4', [...alt])
  pruefe('ohne Unterreihe meldet der Wächter die doppelte Nummer', doppelteNummern({ 1: BAKI() }).length === 2, doppelteNummern({ 1: BAKI() }))
  const reihe = hauptstaffeln(BAKI_MARKIERT())
  const stand = staffelStaende(reihe, 'Baki — the Grappler')
  pruefe('Baki (2001) bleibt 1 und 2', nr(stand, 287) === '1/2' && nr(stand, 551) === '2/2', [...stand])
  pruefe('Baki (2018) beginnt wieder bei Staffel 1, die Saga vom Raitai-Turnier ist laut Quelle Staffel 3', nr(stand, 97888) === '1/3' && nr(stand, 108522) === '3/3', [...stand])
  pruefe('Baki Hanma zählt 1 und 2', nr(stand, 124195) === '1/2' && nr(stand, 146646) === '2/2', [...stand])
  pruefe('keine Nummer kommt doppelt vor', doppelteNummern({ 1: BAKI_MARKIERT() }).length === 0, doppelteNummern({ 1: BAKI_MARKIERT() }))
  const beschriftung = staffelBeschriftungen(reihe, 'Baki — the Grappler')
  pruefe('Beschriftung Baki Hanma: „Staffel 1“ und „Staffel 2“', beschriftung.get(124195) === 'Staffel 1' && beschriftung.get(146646) === 'Staffel 2', [...beschriftung])
}

function gruppen(): void {
  console.log('\nZählgruppen und Reihenliste:')
  const reihe = BAKI_MARKIERT()
  pruefe('drei Gruppen nach Start der Unterreihen', JSON.stringify(zaehlgruppen(reihe).map(ids)) === '[[287,551],[97888,108522],[124195,146646]]', zaehlgruppen(reihe).map(ids))
  pruefe('ohne Markierung bleibt es eine Gruppe', zaehlgruppen(BAKI()).length === 1)
  pruefe('zaehlgruppeVon: Baki Hanma → Gruppe der Unterreihe', JSON.stringify(ids(zaehlgruppeVon(reihe, 146646))) === '[124195,146646]')
  const gemischt = [tv(1, 'A', '1990-01-01'), tv(2, 'A neu', '2000-01-01', { remakeVon: 1 }), tv(3, 'A Ableger', '2005-01-01', { neueZaehlung: true }), tv(4, 'A Ableger 2', '2007-01-01')]
  pruefe('Neuverfilmung und Unterreihe in einer Reihe: drei Gruppen', JSON.stringify(zaehlgruppen(gemischt).map(ids)) === '[[1],[2],[3,4]]', zaehlgruppen(gemischt).map(ids))
  const haupt = (m: FranchiseMember) => m.format === 'TV'
  const nachJahr = (a: FranchiseMember, b: FranchiseMember) => (a.jpYear ?? 0) - (b.jpYear ?? 0)
  const titel = reihenGruppen(reihe, haupt, nachJahr, (k) => k).map((g) => g.titel)
  pruefe('Reihenliste: Hauptserie, dann zweimal „Eigene Staffelfolge“', titel.join('|') === 'detail.gruppeStaffeln|detail.gruppeUnterreihe|detail.gruppeUnterreihe', titel)
  const mitRemake = reihenGruppen(gemischt, haupt, nachJahr, (k) => k).map((g) => g.titel)
  pruefe('Reihenliste: die Neuverfilmung heißt weiter „Neuverfilmung“, die Unterreihe nicht', mitRemake.join('|') === 'detail.gruppeStaffeln|detail.gruppeNeuverfilmung|detail.gruppeUnterreihe', mitRemake)
}

/** Die Zähler der Pipeline (Widerlegung, Disc) zählen die Unterreihe wie das Panel; Beginne kommen aus der echten Handliste. */
function pipelineZaehler(): void {
  console.log('\nZähler der Pipeline (Baki Hanma, Kennungen der Handliste):')
  const titel = (id: number, titleDe: string, jpStart: string, episodes = 13, franchiseId = 287): Title =>
    ({ id, titleDe, titleEn: titleDe, format: 'TV', jpYear: Number(jpStart.slice(0, 4)), jpStart, episodes, franchiseId, streams: [] }) as unknown as Title
  const reihe = [titel(287, 'Baki', '2001-01-09', 24), titel(97888, 'Baki (2018)', '2018-06-25', 26), titel(124195, 'Baki Hanma', '2021-09-30', 12), titel(146646, 'Baki Hanma: Staffel 2', '2023-07-26', 27)]
  const index = reihenIndex(reihe)
  const jeTitel = (id: number) => [staffelDesTitels(reihe.find((t) => t.id === id)!, reihe), staffelNummer(reihe.find((t) => t.id === id)!, index)]
  pruefe('Baki Hanma 2021 ist Staffel 1 (Widerlegung und Disc)', JSON.stringify(jeTitel(124195)) === '[1,1]', jeTitel(124195))
  pruefe('Baki Hanma 2023 ist Staffel 2 (Widerlegung und Disc)', JSON.stringify(jeTitel(146646)) === '[2,2]', jeTitel(146646))
  const allein = [titel(287, 'Baki', '2001-01-09', 24), titel(97888, 'Baki (2018)', '2018-06-25', 26)]
  const alleinNr = [staffelDesTitels(allein[1]!, allein), staffelNummer(allein[1]!, reihenIndex(allein))]
  pruefe('Baki (2018) allein in seiner Unterreihe ist Staffel 1, nicht Staffel 2 der Reihe', JSON.stringify(alleinNr) === '[1,1]', alleinNr)
  const urteil = bewerteAbweichung(reihe[2]!, reihe, 1, 5)
  pruefe('abweichende Nummer in einer Reihe mit Unterreihe gilt als erklärt', urteil === 'neuverfilmung', urteil)
  const ohneBeginn = [titel(700, 'Alpha', '2000-01-01'), titel(701, 'Alpha Zwei', '2002-01-01')].map((t) => ({ ...t, franchiseId: 700 }) as Title)
  const ungeklaert = bewerteAbweichung(ohneBeginn[1]!, ohneBeginn, 1, 2)
  pruefe('ohne Unterreihe bleibt dieselbe Abweichung unerklärt', ungeklaert === 'unerklaert', ungeklaert)
  const dou = [...BAKI_MARKIERT(), tv(176509, 'Baki-Dou', '2026-02-26', { neueZaehlung: true }), tv(210032, 'Baki-Dou Teil 2', '2026-06-18')]
  pruefe('Anbieter-Zuschnitt: zwei Teile als einzige Staffel ihrer Linie sind Staffel 1', reihennummer(dou, [176509, 210032]) === 1, reihennummer(dou, [176509, 210032]))
  pruefe('Anbieter-Zuschnitt: Teile, die nicht die ganze Linie sind, bleiben ohne Nummer', typeof reihennummer(dou, [176509]) === 'string', reihennummer(dou, [176509]))
  const einzel = [titel(500, 'Einzel', '2000-01-01', 13, 500)]
  pruefe('eine Reihe ohne Unterreihe mit einer Staffel bleibt ohne Nummer', staffelDesTitels(einzel[0]!, einzel) === undefined)
}

function handDatei(): void {
  console.log('\nHandliste `data/unterreihe-von-hand.yaml`:')
  const echt = ladeUnterreihenHand()
  pruefe('die echte Liste ist gelesen und nicht leer', echt.length > 0)
  pruefe('Beginne sind eindeutig', new Set(echt.map((e) => e.beginn)).size === echt.length)
  pruefe('Beginne der Standarddatei stimmen mit der Liste überein', [...unterreihenBeginne()].sort().join() === echt.map((e) => e.beginn).sort().join())
  pruefe('Baki 2018, Baki Hanma und SAC_2045 stehen darin', [97888, 124195, 106154].every((id) => unterreihenBeginne().has(id)))
  const reihen: Record<number, FranchiseMember[]> = { 1: BAKI() }
  markiereUnterreihen(reihen, [{ beginn: 97888, titel: 't', grund: 'g', quelle: 'https://x', belegtAm: '2026-12-18' }])
  pruefe('markiereUnterreihen setzt nur den genannten Beginn', reihen[1]!.filter((m) => m.neueZaehlung).map((m) => m.id).join() === '97888', reihen[1]!.filter((m) => m.neueZaehlung).map((m) => m.id))
  const ordner = mkdtempSync(join(tmpdir(), 'unterreihe-'))
  try {
    const kaputt = (zeilen: string): boolean => {
      const datei = join(ordner, 'k.yaml')
      writeFileSync(datei, zeilen)
      try {
        ladeUnterreihenHand(datei)
        return false
      } catch {
        return true
      }
    }
    const ganz = "- beginn: 1\n  titel: 'T'\n  grund: 'G'\n  quelle: 'https://x'\n  belegtAm: '2026-12-18'\n"
    pruefe('ein vollständiger Eintrag wird gelesen', !kaputt(ganz))
    pruefe('ohne Quelle bricht das Lesen ab', kaputt(ganz.replace("  quelle: 'https://x'\n", '')))
    pruefe('Quelle ohne https bricht ab', kaputt(ganz.replace('https://x', 'http://x')))
    pruefe('ohne Lesetag bricht ab', kaputt(ganz.replace("  belegtAm: '2026-12-18'\n", '')))
    pruefe('ohne Grund bricht ab', kaputt(ganz.replace("  grund: 'G'\n", '')))
    pruefe('ohne Kennung bricht ab', kaputt(ganz.replace('beginn: 1', 'beginn: x')))
    pruefe('fehlende Datei ergibt keine Einträge', ladeUnterreihenHand(join(ordner, 'gibt-es-nicht.yaml')).length === 0)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
  const echteQuellen = echt.every((e) => /^https:\/\//.test(e.quelle) && /^\d{4}-\d{2}-\d{2}$/.test(e.belegtAm))
  pruefe('jeder echte Eintrag hat https-Quelle und Lesetag', echteQuellen)
}

/** Rest der Staffelzählung (zweiter Zug 18.12.2026): Berserk und Bleach als Unterreihen, Pokémon 16 als geteilte Staffel. */
function restfaelle(): void {
  console.log('\nBerserk, Bleach, geteilte Staffel:')
  const berserk = [
    tv(33, 'Berserk', '1997-10-07', { episodes: 25 }),
    tv(21560, 'Berserk (2016)', '2016-07-01', { episodes: 12, neueZaehlung: true }),
    tv(97643, 'Berserk: Staffel 2', '2017-04-07', { episodes: 12, staffelQuelle: 2 }),
    tv(155011, 'Berserk: Das Goldene Zeitalter - Memorial Edition', '2022-10-02', { episodes: 13, neueZaehlung: true }),
  ]
  const stand = staffelStaende(hauptstaffeln(zaehlgruppen(berserk)[1]!), 'Berserk')
  pruefe('Berserk (2016) ist Staffel 1 von 2, 2017 Staffel 2 von 2', nr(stand, 21560) === '1/2' && nr(stand, 97643) === '2/2', [...stand])
  pruefe('Berserk: die Memorial Edition zählt nicht als Staffel 3', zaehlgruppen(berserk).length === 3 && !stand.has(155011))
  pruefe('Berserk: keine doppelte Nummer', doppelteNummern({ 1: berserk }, new Map()).length === 0)
  const bleach = [
    tv(269, 'Bleach', '2004-10-05', { episodes: 366 }),
    tv(116674, 'Bleach: Thousand-Year Blood War', '2022-10-11', { neueZaehlung: true }),
    tv(159322, 'Bleach: Thousand-Year Blood War — The Separation', '2023-07-08'),
    tv(169755, 'Bleach: Thousand-Year Blood War — The Conflict', '2024-10-05', { episodes: 14, staffelQuelle: 3 }),
    tv(185874, 'Bleach: Thousand-Year Blood War - The Calamity', '2026-07-25', { episodes: 10 }),
  ]
  const tybw = staffelStaende(zaehlgruppen(bleach)[1]!, 'Bleach')
  pruefe('Bleach TYBW zählt 1, 2, 3 (Disc-Staffeln) und The Calamity 4', [116674, 159322, 169755, 185874].map((id) => nr(tybw, id)).join(' ') === '1/4 2/4 3/4 4/4', [...tybw])
  pruefe('Bleach: keine doppelte Nummer', doppelteNummern({ 1: bleach }, new Map()).length === 0)
  const pokemon = [tv(17115, 'Pokémon: Schwarz & Weiß Staffel 2 - Episode N', '2013-01-17', { staffelQuelle: 16 }), tv(17873, 'Pokémon: Schwarz & Weiß - Abenteuer in Einall', '2013-04-25', { staffelQuelle: 16 })]
  const geteilt = new Map<number, [number, number, number][]>([[17115, [[16, 1, 14]]], [17873, [[16, 15, 34]]]])
  pruefe('ohne Staffelliste meldet der Wächter die gleiche Nummer', doppelteNummern({ 1: pokemon }, new Map()).length === 1)
  pruefe('mit geteilter Staffel (Staffelliste) ist es keine Kollision', doppelteNummern({ 1: pokemon }, geteilt).length === 0)
  const andereNummer = new Map<number, [number, number, number][]>([[17115, [[15, 1, 14]]], [17873, [[15, 15, 34]]]])
  pruefe('geteilt ist nur die Staffel 15, nicht die gemeinsame 16: Kollision bleibt', doppelteNummern({ 1: pokemon }, andereNummer).length === 1)
  const nurEiner = new Map<number, [number, number, number][]>([[17115, [[16, 1, 14]]]])
  pruefe('teilt nur einer die Staffel, bleibt die Kollision', doppelteNummern({ 1: pokemon }, nurEiner).length === 1)
}

/** Fate (vierter Zug 20.12.2026): jede Fernsehserie zählt für sich; strange Fake und Zoku-hen sind Staffel 1 und 2, Prisma Illya (eigene Serie) bleibt draußen. */
function fate(): void {
  console.log('\nFate:')
  const reihe = (): FranchiseMember[] => [
    tv(356, 'Fate/Stay Night', '2006-01-07', { episodes: 24 }),
    tv(20467, 'Fate/Kaleid Liner Prisma Illya 2wei!', '2014-07-10', { episodes: 10 }),
    tv(19603, 'Fate/Stay Night: Unlimited Blade Works', '2014-10-05'),
    tv(20792, 'Fate/Stay Night: Unlimited Blade Works 2', '2015-04-05'),
    tv(98035, 'Fate/Apocrypha', '2017-07-02', { episodes: 25 }),
    tv(166617, 'Fate/Strange Fake', '2026-01-03'),
    tv(138511, 'Fate/kaleid liner Prisma☆Illya: FINALE', '2027', { episodes: undefined }),
    { id: 209984, name: 'Fate/strange Fake (Zoku-hen)', format: 'TV', staffelQuelle: 2 } as FranchiseMember,
  ]
  const ohne = doppelteNummern({ 1: reihe() }, new Map())
  pruefe('Fate ohne Eintrag: gleiche Nummern in einer Gruppe', ohne.length > 0, ohne)
  const illya = new Set([20467, 138511])
  const beginne = unterreihenBeginne()
  const mit = reihe().filter((m) => !illya.has(m.id)).map((m) => (beginne.has(m.id) ? { ...m, neueZaehlung: true } : m))
  pruefe('Fate mit den echten Handeinträgen: keine doppelte Nummer', doppelteNummern({ 1: mit }, new Map()).length === 0, doppelteNummern({ 1: mit }, new Map()))
  const stand = staffelStaende(hauptstaffeln(zaehlgruppeVon(mit, 166617)), 'Fate/Stay Night')
  pruefe('strange Fake ist Staffel 1 von 2, Zoku-hen Staffel 2 von 2', nr(stand, 166617) === '1/2' && nr(stand, 209984) === '2/2', [...stand])
  const ubw = staffelStaende(hauptstaffeln(zaehlgruppeVon(mit, 19603)), 'Fate/Stay Night')
  pruefe('UBW zählt 1 und 2, Apocrypha steht nicht dabei', nr(ubw, 19603) === '1/2' && nr(ubw, 20792) === '2/2' && !ubw.has(98035), [...ubw])
}

zaehlung()
gruppen()
pipelineZaehler()
handDatei()
restfaelle()
fate()
console.log(`\ncheck-unterreihe-zaehlung: ${faelle} Zusicherungen, ${verletzt} verletzt`)
if (verletzt) process.exit(1)
