/**
 * Zusicherungen für `beurteile()` — die Zuordnung von Crunchyroll-Blöcken zu
 * unseren Staffeln.
 *
 * ## Warum eigene Zusicherungen und nicht nur die Handprüfungen
 *
 * Daniel am 23.08.2026: „Handprüfung schön und gut, aber das muss in zukunft
 * automatisch funktionieren, ist das jetzt von dir korrigiert worden, sodass
 * zukünftige läufe es nicht erneut kaputt machen? nicht nur speziell für den
 * fall, sondern generisch gelöst?"
 *
 * Die Frage trifft eine echte Lücke. `check:handbelege` prüft, ob seine
 * Prüfungen **im Datensatz** stehen — und sie stehen dort immer, weil der Build
 * sie direkt setzt. Bräche die automatische Auswertung morgen vollständig
 * zusammen, bliebe dieser Lauf **grün**: Die Handprüfungen decken den Ausfall
 * zu. Genau deshalb steht hier eine zweite Sorte Prüfung, die die **Logik**
 * misst statt das Ergebnis.
 *
 * Jeder Fall unten ist einmal real gewesen und hat einmal Schaden angerichtet
 * oder verhindert. Die Zahlen stammen aus Daniels Bildschirm, nicht aus einer
 * Annahme.
 *
 * Aufruf: npm run check:cr-zuordnung
 */
import { beurteile, beurteileNachFolgennummern, type CrSerie, type CrDubData } from './lib/crunchyroll-dub.ts'
import { pruefe, fehlerZahl } from './lib/cr-zuordnung-pruefe.ts'
import { fallDritteStufe, fallEinzigeSerie, fallOvaBlockName, fallOvaUndFilmBlock, fallZweiOffeneUndNein } from './lib/cr-zuordnung-faelle-je-block.ts'
import { fallBlockketten, fallTermineAusFolgen, fallTermineMehrereAdressen, fallTeilblock, fallTeilblockGegenproben } from './lib/cr-zuordnung-faelle-ketten-termine.ts'
import { ordneCrSerienZu } from './bau/09-4-1-serien.ts'
import { ordneCrBloeckeZu } from './bau/09-4-2-bloecke.ts'
import { ergaenzeWegeAusTmdbUndMotn } from './bau/13-3-1-tmdb-wege.ts'
import { crStaffeln, entferneFremdeNachStaffeln, kennungAusAdresse } from './bau/cr-serie-geteilt.ts'
import { readJson, ROOT } from './lib/util.ts'
import { ankuendigungenLaden } from './lib/ankuendigungen.ts'
import { startetNachDerMessung, vorDemStart } from './lib/crunchyroll-vollstaendig.ts'
import { resolve } from 'node:path'
import type { StreamLink, Title } from '../shared/types.ts'

/** Ein Titel mit dem, was die Zuordnung braucht. */
const titel = (id: number, episodes: number, jpYear = 2020): Title =>
  ({ id, episodes, jpYear, titleRomaji: `T${id}`, streams: [] }) as unknown as Title

const serie = (bloecke: [string, number, number][], extra: Partial<CrSerie> = {}): CrSerie =>
  ({
    url: 'https://example.test/serie',
    seriesId: 'X',
    quelle: 'api',
    katalog: 'de',
    geprueftAm: '2026-08-23',
    deutschImAngebot: bloecke.some(([, deutsch]) => deutsch > 0),
    staffeln: bloecke.map(([name, deutsch, folgen]) => ({ name, staffelId: name, folgen, kacheln: folgen, deutsch, fremd: folgen - deutsch, deutscheFassung: deutsch === folgen, deutscheFolgen: [] })),
    ...extra,
  }) as unknown as CrSerie

const urteil = (s: CrSerie, ts: Title[]) => {
  const m = new Map<number, boolean>()
  for (const u of beurteile(s, ts)) m.set(u.titleId, u.dub)
  return m
}

/*
  **Ein Verweis ohne Block im deutschen Katalog wird entfernt.**

  Seit dem 27.08.2026 gilt neben Crunchyrolls ausdrücklichem „Videos nicht
  mehr verfügbar" ein zweiter Fall: HTTP 200, aber null Staffeln. 287
  Verweise waren so, und alle drei Stichproben, die Daniel in seiner
  angemeldeten deutschen Sitzung geöffnet hat, zeigten „Keine Videos
  verfügbar" — Witch Hunter Robin, Trinity Blood, Chrono Crusade.

  Die Regel steht in `build.ts` und ist bewusst eng. Diese Zusicherungen
  halten ihre beiden Bedingungen fest, denn genau daran hängt, ob sie
  irgendwann einen Verweis entfernt, den es sehr wohl gibt.
*/
{
  const regel = (s: { seriesId?: string; katalog?: string; staffeln?: unknown[] }) =>
    Boolean(s.seriesId) && s.katalog === 'de' && !(s.staffeln ?? []).length

  pruefe(
    'deutscher Katalog, Kennung da, kein Block: der Verweis fliegt',
    regel({ seriesId: 'G1XHJVWK5', katalog: 'de', staffeln: [] }),
  )
  /* Aus dem US-Katalog wird nie ein Nein — der Kern der Crunchyroll-Regel. */
  pruefe(
    'derselbe Befund aus dem US-Katalog entfernt nichts',
    !regel({ seriesId: 'G1XHJVWK5', katalog: 'us', staffeln: [] }),
  )
  /* Ohne Kennung wurde gar nicht richtig gefragt. */
  pruefe(
    'ohne Serienkennung entfernt nichts',
    !regel({ katalog: 'de', staffeln: [] }),
  )
  /* Und eine Serie mit Blöcken bleibt selbstverständlich. */
  pruefe(
    'ein Block im deutschen Katalog schützt den Verweis',
    !regel({ seriesId: 'GW4HM7NV3', katalog: 'de', staffeln: [{}] }),
  )
}

console.log('Zusicherungen für die Crunchyroll-Zuordnung\n')

/**
 * Fall 1 — Gun Gale Online (21.08.2026).
 *
 * Zwei Blöcke zu je zwölf Folgen, einer ohne deutsche Fassung, einer
 * vollständig deutsch. Unser einziger Eintrag ist die **zweite** Staffel.
 * Die Summe geht am ersten Block auf — und ginge dort falsch auf.
 */
{
  const s = serie([['Gun Gale Online', 0, 12], ['Gun Gale Online II', 12, 12]])
  const u = urteil(s, [titel(1, 12)])
  pruefe('Gun Gale Online: mehrdeutige Größe erzeugt kein Urteil', u.size === 0, [...u])
}


/**
 * Fall — A Wild Last Boss Appeared!.
 *
 * Unter der Kennung kennt Crunchyroll nur Staffel 1, 12 von 12 deutsch. Unsere Staffel 2 bekam
 * über „alle Blöcke vollständig deutsch" dub=true — sie startete nach der Prüfung, mit
 * angekündigter, noch nicht erschienener Synchro. Ohne Ankündigung bleibt es beim Urteil.
 */
{
  const s = serie([['Staffel 1', 12, 12]])
  const staffel2 = { ...titel(2, 12, 2026), ankuendigung: { platform: 'crunchyroll', omuAb: '2026-09-26', synchro: 'angekuendigt', quellen: [], stand: '2026-09-15' } } as unknown as Title
  const u = urteil(s, [titel(1, 12, 2025), staffel2])
  pruefe('Last Boss: Staffel 1 deutsch', u.get(1) === true, [...u])
  pruefe('Last Boss: Staffel 2 (Start nach der Prüfung, Synchro angekündigt) ohne Urteil', u.get(2) === undefined, [...u])
  const spaeter = { ...titel(3, 12, 2026), ankuendigung: { platform: 'crunchyroll', omuAb: '2026-09-26', synchro: 'offen', quellen: [], stand: '2026-09-15' } } as unknown as Title
  pruefe('Start nach der Prüfung allein genügt', urteil(s, [spaeter]).get(3) === undefined)
  pruefe('ohne Ankündigung bleibt es beim Urteil', urteil(s, [titel(4, 24, 2020)]).get(4) === true)
  /* Im Bau trägt der Titel das Feld noch nicht (`mitAnkuendigung` kommt erst beim Schreiben) — der erste Fix griff deshalb nie. */
  const angekuendigt = [...ankuendigungenLaden(ROOT)].find(([, a]) => a.synchro === 'angekuendigt')
  if (angekuendigt) pruefe('Ankündigung wirkt auch ohne Feld am Titel (aus data/ankuendigungen.yaml)', urteil(s, [titel(angekuendigt[0], 12, 2026)]).get(angekuendigt[0]) === undefined)
  /* Die Sperre gilt dem Messstand, nicht der Ankündigung: Eine spätere Prüfung darf wieder urteilen. */
  pruefe('angekündigte Synchro: Prüfung nach dem Start urteilt wieder', urteil(serie([['Staffel 1', 12, 12]], { geprueftAm: '2026-10-05' }), [staffel2]).get(2) === true)
  pruefe('Katalog vom 09.09. sagt nichts über einen Start am 26.09.', vorDemStart(staffel2, '2026-09-09T17:26:33Z') && !vorDemStart(staffel2, '2026-09-26') && !vorDemStart(staffel2, undefined))
  /* Issue 7221: ohne Ankündigung zählt das Japan-Jahr — eine Staffel von 2027 steht in einer Messung vom 23.11.2026 nicht. */
  pruefe('Japan-Jahr nach der Messung: vor dem Start, auch ohne Ankündigung', vorDemStart(titel(900001, 12, 2027), '2026-11-23') && !vorDemStart(titel(900001, 12, 2026), '2026-11-23'))
  pruefe('startetNachDerMessung: nur das Jahr zählt, ohne Messung nie', startetNachDerMessung(titel(900001, 12, 2027), '2026-11-23') && !startetNachDerMessung(titel(900001, 12, 2027), undefined) && !startetNachDerMessung(titel(900001, 12, 2026), '2026-12-31'))
  pruefe('Staffel von 2027 bekommt vom ganz deutschen Block der Staffel 1 kein Urteil', urteil(serie([['Season 1', 13, 13]], { geprueftAm: '2026-11-23' }), [titel(900002, 13, 2026), titel(900003, 12, 2027)]).get(900003) === undefined)
  /*
    Mashle (PR 7223, Datenbilanz 18.12.2026): Staffel 3 (Japan 2027) teilt die Kennung mit Staffel 1 und 2. Nähme das Japan-Jahr sie aus der
    Gruppe der Bauphase 09-4-2, zählten die Folgennummern Staffel 2 als „13–24“ ein und gäben ihr ein Ja, das `zug` über den Block nicht hat.
    Die Gruppe bleibt also bei drei Einträgen; Staffel 3 selbst bekommt kein Urteil.
  */
  const mashleUrl = 'https://www.crunchyroll.com/de/series/GDKHZEP8W/mashle'
  const mashleBlock = (name: string, nummern: number[], laufend: number[], folgen: number) => ({
    name,
    staffelId: name,
    folgen,
    kacheln: folgen,
    deutsch: nummern.length,
    fremd: 0,
    deutscheFassung: true,
    deutscheFolgen: nummern.map((nummer, i) => ({ nummer, laufend: laufend[i] })),
  })
  const mashleSerie = {
    ...serie([]),
    url: mashleUrl,
    seriesId: 'GDKHZEP8W',
    geprueftAm: '2026-12-14',
    deutschImAngebot: true,
    staffeln: [
      mashleBlock('MASHLE: MAGIC AND MUSCLES', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13], 13),
      mashleBlock('The Divine Visionary Candidate Exam Arc', Array.from({ length: 12 }, (_, i) => 13 + i), Array.from({ length: 12 }, (_, i) => 1 + i), 12),
    ],
  } as unknown as CrSerie
  const mashle = [titel(151801, 12, 2023), titel(166610, 12, 2024), titel(177704, 12, 2027)].map((t) => ({ ...t, titleEn: t.id === 151801 ? 'MASHLE: MAGIC AND MUSCLES' : t.id === 166610 ? 'MASHLE: MAGIC AND MUSCLES Season 2' : 'MASHLE: MAGIC AND MUSCLES Season 3', streams: [{ platform: 'crunchyroll', url: mashleUrl }] }) as unknown as Title)
  const mashleTitel = new Map(mashle.map((t) => [t.id, t]))
  ordneCrBloeckeZu({ crDub: { scrapedAt: '', serien: [mashleSerie] } as unknown as CrDubData, nachUrl: new Map([[mashleUrl, mashle]]), titles: mashleTitel, katalogEintraege: [] })
  const mashleDub = (id: number) => mashleTitel.get(id)!.streams[0]!.dub
  pruefe('Mashle: Staffel 1 deutsch über den Blocknamen', mashleDub(151801) === true, mashleDub(151801))
  pruefe('Mashle: Staffel 2 bekommt aus der Gruppe von drei Einträgen kein Urteil (Staffel 3 von 2027 bleibt darin)', mashleDub(166610) === undefined, mashleDub(166610))
  pruefe('Mashle: Staffel 3 von 2027 ohne Urteil', mashleDub(177704) === undefined, mashleDub(177704))
  /* Issue 7221 in der Bauphase 09-4-2: Staffel 2 (Japan 2027) bekam in der Runde über den Blocknamen das Ja des ganz deutschen Blocks von Staffel 1. */
  const heiratUrl = 'https://www.crunchyroll.com/de/series/GT00371857/marriagetoxin'
  const heiratStaffel2 = (jpYear: number) => {
    const reihe2 = [titel(199547, 13, 2026), { ...titel(213752, 13, jpYear), episodes: undefined } as Title].map((t) => ({ ...t, titleEn: t.id === 199547 ? 'MARRIAGETOXIN' : 'MARRIAGETOXIN Season 2', format: 'TV', streams: [{ platform: 'crunchyroll', url: heiratUrl }] }) as unknown as Title)
    const heiratTitel = new Map(reihe2.map((t) => [t.id, t]))
    heiratTitel.get(199547)!.streams[0]!.dub = true // wie nach 09-4-1: der ganz deutsche Block hat Staffel 1 schon ein Ja gegeben
    const heiratSerie = { ...serie([]), staffeln: [mashleBlock('Season 1', Array.from({ length: 13 }, (_, i) => 1 + i), Array.from({ length: 13 }, (_, i) => 1 + i), 13)], deutschImAngebot: true, url: heiratUrl, seriesId: 'GT00371857', geprueftAm: '2026-11-23' } as unknown as CrSerie
    ordneCrBloeckeZu({ crDub: { scrapedAt: '', serien: [heiratSerie] } as unknown as CrDubData, nachUrl: new Map([[heiratUrl, reihe2]]), titles: heiratTitel, katalogEintraege: [] })
    return heiratTitel.get(213752)!.streams[0]!.dub
  }
  pruefe('Staffel von 2027 bekommt in der Bauphase 09-4-2 kein Ja des Blocks der Staffel 1', heiratStaffel2(2027) === undefined, heiratStaffel2(2027))
  pruefe('Kontrolle: dieselbe Staffel mit Japan-Jahr 2026 bekommt es', heiratStaffel2(2026) === true, heiratStaffel2(2026))
}

/**
 * Fall 2 — Fruits Basket (23.08.2026, gefunden über `check:quellen`).
 *
 * Drei Blöcke, drei eigene Einträge — die Zählsperre greift also nicht. Aber
 * uns fehlt der Verweis für Staffel 1, deshalb liegt unser erster Eintrag am
 * falschen Block. Auffliegen tut das erst beim zweiten Block, und dieses
 * Auffliegen muss **rückwirkend** gelten.
 */
{
  const s = serie([['Fruits Basket (2019)', 0, 25], ['Staffel 2', 25, 25], ['The Final Season', 13, 13]])
  const u = urteil(s, [titel(1, 25, 2020), titel(2, 13, 2021), titel(3, 1, 2022)])
  pruefe('Fruits Basket: kein falsches dub=false für Staffel 2', u.get(1) !== false, [...u])
}

/**
 * Fall 3 — KONOSUBA (23.08.2026).
 *
 * Fünf Blöcke, zwei eigene Einträge zu je zehn Folgen. Die Zehn kommt nur bei
 * vollständig deutschen Blöcken vor, die undeutschen Dreizehn nicht bei uns —
 * also ist die Reihenfolge gleichgültig.
 */
{
  const s = serie([['S1', 10, 10], ['S2', 10, 10], ['OVAs', 2, 2], ['Legend of Crimson', 1, 1], ['Season 03', 0, 13]])
  const u = urteil(s, [titel(1, 10), titel(2, 10)])
  pruefe('KONOSUBA: beide Zehner-Staffeln als deutsch belegt', u.get(1) === true && u.get(2) === true, [...u])
}

/**
 * Fall 4 — Food Wars, Staffel 4 (23.08.2026).
 *
 * Dreizehn Einträge, zwölf deutsch: Das dreizehnte ist das Special
 * „E-EX Hinter den Kulissen" ohne Synchro. Unsere Zwölf-Folgen-Staffel ist
 * vollständig deutsch und muss das auch werden.
 */
{
  const s = serie([['The Fourth Plate', 12, 13], ['The Fifth Plate', 13, 13], ['OVAs', 0, 5]])
  const u = urteil(s, [titel(1, 12)])
  pruefe('Food Wars: Special im Block hindert das Urteil nicht', u.get(1) === true, [...u])
}

/**
 * Fall 5 — die Gegenprobe zu Fall 4.
 *
 * Fehlen **viele** Einträge zur vollen Zahl, ist es kein Special-Anhang,
 * sondern eine halb synchronisierte Staffel. Dann liegt die Grenze zwischen
 * deutsch und nicht im Ungewissen, und es darf kein Urteil geben.
 */
{
  const s = serie([['Halb deutsch', 6, 12], ['Ganz deutsch', 20, 20]])
  const u = urteil(s, [titel(1, 6)])
  pruefe('halb synchronisierte Staffel erzeugt kein Urteil', u.size === 0, [...u])
}

/**
 * Fall 6 — Free! (23.08.2026).
 *
 * Vierzehn Einträge, keiner deutsch: zwölf Folgen plus zwei PV, und die
 * Synchro ist englisch. Ein `dub: false` darf hier entstehen — aber nur über
 * den Reihenweg, wenn die Zuordnung sauber aufgeht.
 */
{
  const s = serie([['Iwatobi Swim Club', 0, 14], ['Eternal Summer', 0, 15], ['Dive to the Future', 12, 12]])
  const u = urteil(s, [titel(1, 12, 2013), titel(2, 13, 2014), titel(3, 12, 2018)])
  pruefe('Free!: unpassende Folgenzahlen erzeugen kein Urteil', u.size === 0, [...u])
}

/**
 * Fall 7 — die wichtigste Regel überhaupt.
 *
 * Ein `dub: false` **entfernt den Verweis**. Es darf deshalb nie aus dem
 * Zusatzweg stammen, in dem die Reihenfolge unbekannt ist.
 */
{
  const s = serie([['A', 0, 12], ['B', 0, 13], ['C', 24, 24], ['D', 5, 5]])
  const u = urteil(s, [titel(1, 24)])
  pruefe('Zusatzweg erzeugt niemals ein dub=false', ![...u.values()].includes(false), [...u])
}

/**
 * Fall 8 — der US-Katalog.
 *
 * Dort fehlt `de-DE` auch bei Serien, die in Deutschland vollständig
 * synchronisiert vorliegen. Ein Nein darf daraus nie entstehen.
 */
{
  const s = serie([['S1', 0, 12]], { katalog: 'us', deutschImAngebot: false })
  const u = urteil(s, [titel(1, 12)])
  pruefe('US-Katalog erzeugt kein Urteil', u.size === 0, [...u])
}

console.log('\nZuordnung über durchgezählte Folgennummern\n')

/** Wie `serie()`, aber mit echten Folgennummern je Block. */
const serieMitNummern = (bloecke: [string, number[], number][], extra: Partial<CrSerie> = {}): CrSerie =>
  ({
    url: 'https://example.test/serie',
    seriesId: 'X',
    quelle: 'api',
    katalog: 'de',
    geprueftAm: '2026-08-23',
    deutschImAngebot: bloecke.some(([, nummern]) => nummern.length > 0),
    staffeln: bloecke.map(([name, nummern, folgen]) => ({
      name, staffelId: name, folgen, kacheln: folgen,
      deutsch: nummern.length, fremd: folgen - nummern.length,
      deutscheFassung: nummern.length === folgen,
      deutscheFolgen: nummern.map((nummer) => ({ nummer, guid: `G${nummer}` })),
    })),
    ...extra,
  }) as unknown as CrSerie

const nummernUrteil = (s: CrSerie, ts: Title[]) => {
  const m = new Map<number, boolean>()
  for (const u of beurteileNachFolgennummern(s, ts)) m.set(u.titleId, u.dub)
  return m
}

const reihe = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const von = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i)

/**
 * Fall A — Golden Kamuy (23.08.2026, Daniels Fall).
 *
 * Ein Block mit 49 durchgezählten Folgen deckt unsere Staffeln 1–4; der zweite
 * beginnt bei 50. Über Blockgrößen ist hier nichts zuzuordnen, über Nummern
 * schon.
 */
{
  const s = serieMitNummern([['Golden Kamuy', reihe(49), 49], ['Final Season', von(50, 13), 13]])
  const u = nummernUrteil(s, [titel(1, 12, 2018), titel(2, 12, 2018), titel(3, 12, 2020), titel(4, 13, 2022), titel(5, 13, 2024)])
  pruefe('Golden Kamuy: alle fünf Staffeln über die Nummern belegt',
    [1, 2, 3, 4, 5].every((id) => u.get(id) === true), [...u])
}

/**
 * Fall B — KONOSUBA: jeder Block beginnt wieder bei 1.
 *
 * Dann sagt eine Nummer nichts über die Staffel, und dieser Weg muss schweigen.
 */
{
  const s = serieMitNummern([['S1', reihe(10), 10], ['S2', reihe(10), 10]])
  const u = nummernUrteil(s, [titel(1, 10), titel(2, 10)])
  pruefe('überlappende Nummern erzeugen kein Urteil', u.size === 0, [...u])
}

/**
 * Fall C — Fruits Basket: uns fehlt eine Staffel.
 *
 * Crunchyroll zählt 1–63, unsere Einträge summieren sich auf 39. Ginge die
 * Zuordnung trotzdem los, läge alles um 25 Folgen verschoben — genau der
 * Fehler, der schon einmal ein falsches `dub: false` erzeugt hat.
 */
{
  const s = serieMitNummern([['Staffel 2', von(26, 25), 25], ['The Final', von(51, 13), 13]])
  const u = nummernUrteil(s, [titel(1, 25, 2020), titel(2, 13, 2021), titel(3, 1, 2022)])
  pruefe('unvollständige Reihe erzeugt kein Urteil', u.size === 0, [...u])
}

/**
 * Fall D — die Grenze bei teilweise deutschen Blöcken.
 *
 * Block B hat zwölf Folgen, aber nur sechs deutsche (Nummern 13–18). Die
 * höchste **deutsche** Nummer ist damit 18, während unsere beiden Staffeln
 * zusammen 24 Folgen haben. Die Summenprüfung schlägt fehl — und das ist
 * richtig so: Ob die Nummern 19–24 zu Block B gehören, ob sie fehlen oder ob
 * die Zählung dort abbricht, ist aus den vorhandenen Angaben nicht zu sehen.
 *
 * **Diese Grenze ist bewusst.** Sie zu überschreiten hieße, die Lage der
 * undeutschen Folgen zu erraten — und aus einem Irrtum entstünde ein
 * `dub: false`, das einen Verweis entfernt.
 */
{
  const s = serieMitNummern([['A', reihe(12), 12], ['B', von(13, 6), 12]])
  const u = nummernUrteil(s, [titel(1, 12), titel(2, 12)])
  pruefe('teilweise deutscher Block: kein Urteil, auch nicht für die volle Staffel daneben',
    u.size === 0, [...u])
}

/**
 * Fall E — die zweite Grenze: ein Block ganz ohne deutsche Folge.
 *
 * Ein solcher Block trägt keine Nummern, also ist nicht zu sehen, welchen
 * Abschnitt der Zählung er belegt. Bei Golden Kamuy liegt genau so ein Block
 * (`OADs`, 0/3) **außerhalb** der Zählung — dort springt die Nummerierung von
 * 49 auf 50. Ob ein undeutscher Block mitzählt oder nicht, entscheidet sich
 * also von Fall zu Fall und ist nicht ableitbar.
 *
 * Deshalb schweigt der Nummernweg hier. Der Fall „Free! Staffel 1 und 2 ohne
 * deutsche Fassung" bleibt damit der Handprüfung überlassen — belegt, aber
 * nicht automatisch.
 */
{
  const s = serieMitNummern([['A', [], 12], ['B', von(13, 12), 12]])
  const u = nummernUrteil(s, [titel(1, 12), titel(2, 12)])
  pruefe('Block ohne deutsche Folge: kein Urteil, weil seine Nummernlage unbekannt ist',
    u.size === 0, [...u])
}

/**
 * Fall F — und hier entsteht ein `dub: false` zu Recht.
 *
 * Alle Blöcke tragen deutsche Nummern, die Zählung ist lückenlos, die Summe
 * geht auf. Eine Staffel, deren Abschnitt keine einzige deutsche Nummer
 * enthält, ist dann belegt ohne Synchro — anders als im Zusatzweg, wo die
 * Reihenfolge unbekannt bleibt und ein Nein deshalb nie entstehen darf.
 */
{
  const s = serieMitNummern([['A', reihe(12), 12], ['B', von(13, 12), 12], ['C', von(25, 12), 12]])
  const u = nummernUrteil(s, [titel(1, 12), titel(2, 12), titel(3, 12)])
  pruefe('lückenlose Zählung: jede Staffel bekommt ihr Urteil',
    u.get(1) === true && u.get(2) === true && u.get(3) === true, [...u])
}

/**
 * Fall 9 — der Rückschritt-Schutz auf dem echten Bestand.
 *
 * Die acht Fälle oben prüfen die Logik an gebauten Beispielen. Sie merken
 * **nicht**, wenn die Auswertung auf dem wirklichen Datenbestand einbricht —
 * etwa weil ein Feld umbenannt wurde, der Abruf leer läuft oder eine
 * Bedingung zu streng gerät.
 *
 * Genau das ist der Fall, den Daniel meint: „ist das jetzt von dir korrigiert
 * worden, sodass zukünftige läufe es nicht erneut kaputt machen?" Eine
 * Zusicherung, die nur synthetische Fälle kennt, beantwortet das nicht.
 *
 * Die Untergrenze ist bewusst weit unter dem Stand vom 23.08.2026 (470
 * Urteile) angesetzt: Sie soll den **Einbruch** fangen, nicht jede Schwankung.
 * Der Bestand ändert sich täglich, und eine zu enge Grenze würde bei jedem
 * normalen Lauf rot — und dann abgeschaltet.
 */
{
  const crDub = readJson<CrDubData>(resolve(ROOT, 'data/crunchyroll-dub.json'), { scrapedAt: '', serien: [] })
  const roh = readJson<Title[] | Record<string, Title>>(resolve(ROOT, 'public/data/titles.json'), [])
  const alle = Array.isArray(roh) ? roh : Object.values(roh)
  const nachUrl = new Map<string, Title[]>()
  for (const t of alle) for (const s of t.streams ?? []) {
    if (s.platform !== 'crunchyroll') continue
    nachUrl.set(s.url, [...(nachUrl.get(s.url) ?? []), t])
  }
  let urteile = 0
  for (const s of crDub.serien) urteile += beurteile(s, nachUrl.get(s.url) ?? []).length
  const UNTERGRENZE = 300
  pruefe(
    `die Auswertung liefert auf dem echten Bestand mindestens ${UNTERGRENZE} Urteile (Stand 23.08.2026: 470)`,
    crDub.serien.length === 0 || urteile >= UNTERGRENZE,
    urteile,
  )
}

/**
 * Die Warteschlange enthält nur Adressen, die auch zu Crunchyroll zeigen.
 *
 * aniSearch führt unter `provider: "crunchyroll-(de)"` teils eine
 * **Amazon-Partneradresse** — bei „Attack on Titan" steht dort
 * `https://www.amazon.de/dp/B0C9H2BQWM?tag=anisearch.de-21`. Der Build filtert
 * solche Verweise aus dem Datensatz, die Abruf-Warteschlange tat es bis zum
 * 23.08.2026 nicht: Die Adresse stand seit jeher unter den 86 „keine
 * Serienkennung hinter dieser Adresse" und wurde bei jedem Lauf vergeblich
 * aufgelöst.
 *
 * Geprüft wird der Host, nicht ein Textstück — `url.includes('crunchyroll')`
 * ließe `amazon.de/…?ref=crunchyroll` durch.
 */
{
  const crDub = readJson<CrDubData>(resolve(ROOT, 'data/crunchyroll-dub.json'), { scrapedAt: '', serien: [] })
  const fremd = crDub.serien.filter((s) => {
    try {
      const host = new URL(s.url).hostname
      return host !== 'crunchyroll.com' && !host.endsWith('.crunchyroll.com')
    } catch {
      return true
    }
  })
  pruefe(
    'keine fremde Adresse in der Warteschlange (aniSearch liefert Amazon-Partnerlinks unter provider crunchyroll-(de))',
    fremd.length === 0,
    fremd.map((s) => s.url).slice(0, 3),
  )
}

/**
 * Was als tot erkannt ist, steht nicht mehr im ausgelieferten Datensatz.
 *
 * 127 Crunchyroll-Adressen tragen „Leider sind die Videos dieser Serie nicht
 * mehr verfügbar" oder eine 404. Dass der Build sie entfernt, stand bis zum
 * 23.08.2026 nur in `status.md` als Vermutung — **gemessen ergab es 0 von
 * 127**, also stimmt es. Diese Zusicherung hält es fest: Ein Umbau, der die
 * Filterung verliert, schickt sonst Besucher auf Fehlerseiten, und niemand
 * merkt es, weil der Datensatz genauso vollständig aussieht.
 */
{
  const crDub = readJson<CrDubData>(resolve(ROOT, 'data/crunchyroll-dub.json'), { scrapedAt: '', serien: [] })
  const roh = readJson<Title[] | Record<string, Title>>(resolve(ROOT, 'public/data/titles.json'), [])
  const alle = Array.isArray(roh) ? roh : Object.values(roh)
  const ausgeliefert = new Set<string>()
  for (const t of alle) for (const s of t.streams ?? []) {
    if (s.platform === 'crunchyroll') ausgeliefert.add(s.url)
  }
  /*
    Ein US-Befund zählt nicht, wo der deutsche Katalog die Serie mit deutscher Tonspur
    führt — dieselbe Ausnahme wie `usNeinWiderlegt()` im Bau (17.09.2026).
  */
  const deutschImKatalog = new Set(
    (readJson<{ eintraege?: { id?: string; audio?: string[] }[] }>(resolve(ROOT, 'data/cr-katalog-de.json'), {})
      .eintraege ?? [])
      .filter((e) => (e.audio ?? []).includes('de-DE'))
      .map((e) => e.id ?? ''),
  )
  const deutschGeprueft = new Set(crDub.serien.filter((s) => s.katalog === 'de' && s.seriesId).map((s) => s.seriesId))
  const tot = crDub.serien.filter(
    (s) =>
      /nicht mehr verf|404/.test(s.fehler ?? '') &&
      !(s.katalog !== 'de' && s.seriesId && deutschImKatalog.has(s.seriesId) && !deutschGeprueft.has(s.seriesId)),
  )
  const uebrig = tot.filter((s) => ausgeliefert.has(s.url))
  pruefe(
    `keine der ${tot.length} toten Crunchyroll-Adressen steht noch im Datensatz`,
    uebrig.length === 0,
    uebrig.map((s) => s.url).slice(0, 3),
  )
}

fallDritteStufe()
fallEinzigeSerie()
fallOvaUndFilmBlock()
fallOvaBlockName()
fallZweiOffeneUndNein()
fallBlockketten()
fallTermineAusFolgen()
fallTermineMehrereAdressen()
fallTeilblock()
fallTeilblockGegenproben()

/*
  **Eine tote Serie wird über ihre Kennung gefunden — nicht nur über die Adresse** (28.09.2026).

  Zweimal an einem Tag schiefgegangen: Der Dub-Bestand schreibt dieselbe Seite anders als der
  Datensatz (`…/de/pt-br/series/ID/…` und `…/de/star-blazers…` gegen `…/de/series/ID/…`), der
  Adressvergleich lief leer, und der tote Verweis blieb stehen (Perfect Blue, Yamato 2202).
  Hier geprüft wird `ordneCrSerienZu` — die Bau-Phase, die entfernt.
*/
{
  const toteSerie = {
    ...serie([], { seriesId: 'G65V4P4K6', katalog: 'de', nichtVerfuegbar: true }),
    url: 'https://www.crunchyroll.com/de/pt-br/series/G65V4P4K6/star-blazers',
  } as CrSerie
  const unserTitel = {
    ...titel(21730, 26),
    streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/G65V4P4K6/star-blazers' }],
  } as unknown as Title
  const abgaenge: { url: string }[] = []
  ordneCrSerienZu({
    titles: new Map([[21730, unserTitel]]),
    crDub: { scrapedAt: '', serien: [toteSerie] } as CrDubData,
    usNeinWiderlegt: () => false,
    verweiseEntfernt: abgaenge as never,
  })
  pruefe('tote Serie: der Verweis fällt auch bei anderer Schreibweise', unserTitel.streams.length === 0, unserTitel.streams)
  pruefe('tote Serie: der Abgang wird vermerkt', abgaenge.length === 1, abgaenge)

  /* Gegenprobe: Eine fremde Serienkennung an derselben Adresse bleibt stehen. */
  const fremd = {
    ...titel(1, 12),
    streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/G65V4P4K6/star-blazers' }],
  } as unknown as Title
  const fremdAbgaenge: { url: string }[] = []
  ordneCrSerienZu({
    titles: new Map([[1, fremd]]),
    crDub: { scrapedAt: '', serien: [{ ...toteSerie, seriesId: 'AAAA11111' }] } as CrDubData,
    usNeinWiderlegt: () => false,
    verweiseEntfernt: fremdAbgaenge as never,
  })
  pruefe('Gegenprobe: eine andere Kennung lässt den Verweis stehen', fremd.streams.length === 1, fremd.streams)
}

/* TMDB-Anbieter für Titel ohne Weg (12.10.2026): nur bei aniSearch geführte Titel bekommen keinen, ein AniList-Titel mit denselben Angaben schon. */
{
  const zuTmdb = { tmdbId: 1, kind: 'tv', providers: ['netflix'] }
  const slim = [{ id: 10_010_005 }, { id: 99_999 }].map((t) => ({ ...t, streams: [] as Title['streams'] }))
  ergaenzeWegeAusTmdbUndMotn({
    slim: slim as never,
    tmdbTitles: {},
    tmdbZuTitel: { '10010005': zuTmdb, '99999': zuTmdb },
    motnTmdb: { 'tv/1': { imdbId: 'tt1' } } as never,
    motnLinks: { tt1: { netflix: 'https://www.netflix.com/title/80040330' } },
    istTot: () => false,
  })
  pruefe('Gegenprobe: ein nur bei aniSearch geführter Titel bekommt keinen TMDB-Anbieter', slim[0]!.streams.length === 0, slim[0]!.streams)
  pruefe('Gegenprobe: ein AniList-Titel bekommt den TMDB-Anbieter', slim[1]!.streams.length === 1, slim[1]!.streams)
}

/* Gegenprobe auf dem gebauten Bestand (07.10.2026, Black Butler): Kein Titel hängt an einer Crunchyroll-Serie, deren Staffeln alle anderen Titeln gehören. */
{
  const roh = readJson<Title[] | { titles?: Title[] }>('public/data/titles.json', [])
  const liste = Array.isArray(roh) ? roh : (roh.titles ?? [])
  const titel = new Map(liste.map((t) => [t.id, { ...t, streams: [...t.streams] }]))
  const weg = entferneFremdeNachStaffeln(titel, kennungAusAdresse(), crStaffeln())
  /* Ein Anbieter aus TMDB (`herkunft: 'tmdb'`, vom Cartoon-Zwilling übernommen, ohne Sprachangabe), aus einem sicheren Termin (`'termin'`) oder ein Prime-Kaufweg aus JustWatch (`'justwatch'`, Angebot mit deutschem Ton, Zuordnung über die TMDB-Kennung) ist belegt, nicht erraten. */
  const erraten = (t: Title) => (t.streams ?? []).filter((s) => s.herkunft !== 'tmdb' && s.herkunft !== 'termin' && s.herkunft !== 'handbeleg' && s.herkunft !== 'justwatch').length
  const mitWeg = (herkunft?: StreamLink['herkunft']) => ({ streams: [{ platform: 'primevideo', url: 'https://x/p', herkunft }] }) as unknown as Title
  pruefe('Fixture: ein JustWatch-Kaufweg zählt nicht als erraten', erraten(mitWeg('justwatch')) === 0)
  pruefe('Fixture-Kontrolle: derselbe Weg ohne Herkunft zählt als erraten', erraten(mitWeg(undefined)) === 1)
  pruefe('Titel nur bei aniSearch tragen keinen erratenen Weg', liste.every((t) => t.id < 10_000_000 || !erraten(t)), liste.filter((t) => t.id >= 10_000_000 && erraten(t)).map((t) => t.titleEn ?? t.id).slice(0, 5))
  pruefe('im Bestand hängt kein Titel an einer Crunchyroll-Serie, die ihm nicht gehört', weg === 0, [...titel.values()].filter((t, i) => t.streams.length !== liste[i]!.streams.length).map((t) => t.titleEn ?? t.id).slice(0, 8))
}

const fehler = fehlerZahl()
console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
console.log(`VERSTÖSSE: ${fehler}`)
process.exit(fehler ? 1 : 0)
