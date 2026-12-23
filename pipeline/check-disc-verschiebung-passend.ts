/**
 * Disc-Verschiebung, Handeintrag trägt den neuen Tag schon (Dragon Maid, Afro Samurai; Nachtrag zu PR 5657):
 * Die Ankündigung davor nannte den alten Tag und ist überholt, nicht „aktuell“. Nichts wird gelöscht,
 * der Termin bleibt. Feste Fälle, kein Lesen von public/data.
 */
import type { Release } from '../shared/types.ts'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { discSchluessel, verschiebungenAnwenden } from './lib/disc-verschiebungen.ts'
import { handZeilenFehler, mitHandartikeln, toteHandzeilen, verschiebungsArtikelVonHand } from './lib/disc-verschiebungen-hand.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const A = 'https://www.anime2you.de/news/900001/'
const B = 'https://www.anime2you.de/news/900002/'
const C = 'https://www.anime2you.de/news/900003/'
const TABELLE = 'https://www.anime2you.de/news/900009/'
const SHOP = 'https://www.shop.example/900'
const disc = (name: string, datum: string, sources: string[]) =>
  ({ slug: name, titleId: 1, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: datum }, sources }) as unknown as Release
const artikel = [
  { articleUrl: A, publishedAt: '2026-08-29' },
  { articleUrl: B, publishedAt: '2026-09-01' },
  { articleUrl: C, publishedAt: '2026-09-30' },
  {
    articleUrl: TABELLE,
    publishedAt: '2026-09-22',
    verschiebungen: [
      { titel: 'Dragon Maid (Steelbook)', alt: '2026-11-06', neu: '2026-12-04' },
      { titel: 'Afro Samurai (Steelbook)', alt: '2026-12-18', neu: '2027-03-05' },
      { titel: 'Dritter Titel (Steelbook)', alt: '2026-10-02', neu: '2026-11-06' },
    ],
  },
]
const stand = (r: Release, url: string) => r.quellen?.find((q) => q.url === url)

{
  const rs = [
    disc('Dragon Maid (Steelbook)', '2026-12-04', [A, B, TABELLE, SHOP]),
    disc('Afro Samurai (Steelbook)', '2027-03-05', [A, TABELLE]),
    disc('Dritter Titel (Steelbook)', '2026-10-02', [A, TABELLE]),
  ]
  const geaendert = verschiebungenAnwenden(rs, artikel, '2026-12-01', new Map())
  const d = rs[0]!
  pruefe('Tag schon passend: Termin bleibt, nur der Fall mit altem Tag gemeldet', d.schedule.firstEpisodeDate === '2026-12-04' && geaendert.length === 1 && geaendert[0]!.name === 'Dritter Titel (Steelbook)', geaendert)
  pruefe('zwei ältere Ankündigungen: erste überholt mit altem Tag', stand(d, A)?.stand === 'ueberholt' && stand(d, A)?.sagt === '2026-11-06', stand(d, A))
  pruefe('zwei ältere Ankündigungen: zweite überholt mit altem Tag', stand(d, B)?.stand === 'ueberholt' && stand(d, B)?.sagt === '2026-11-06', stand(d, B))
  pruefe('Grund nennt den neuen Tag', stand(d, A)?.grund === 'Termin verschoben auf: 2026-12-04', stand(d, A))
  pruefe('Tabelle bleibt aktuell mit neuem Tag', stand(d, TABELLE)?.stand === undefined && stand(d, TABELLE)?.sagt === '2026-12-04', stand(d, TABELLE))
  pruefe('Quelle ohne bekannte Veröffentlichung bleibt unberührt', stand(d, SHOP)?.stand === undefined && stand(d, SHOP)?.sagt === '2026-12-04', stand(d, SHOP))
  pruefe('nichts gelöscht: alle vier Quellen stehen noch', d.quellen?.length === 4 && d.sources.length === 4, d.quellen?.length)
  const afro = rs[1]!
  pruefe('eine ältere Ankündigung: überholt mit altem Tag 18.12.', stand(afro, A)?.stand === 'ueberholt' && stand(afro, A)?.sagt === '2026-12-18', stand(afro, A))
  pruefe('Afro: Tabelle bleibt aktuell', stand(afro, TABELLE)?.stand === undefined, stand(afro, TABELLE))
  /* Gegenfall: Tag noch alt — der bisherige Weg (Termin zieht nach, Ankündigung überholt mit ihrem Tag). */
  const gegen = [disc('Dragon Maid (Steelbook)', '2026-11-06', [A, TABELLE])]
  verschiebungenAnwenden(gegen, artikel, '2026-12-01', new Map())
  pruefe('Gegenfall Tag noch alt: verschoben auf 04.12.', gegen[0]!.schedule.firstEpisodeDate === '2026-12-04', gegen[0]!.schedule.firstEpisodeDate)
  /* Artikel jünger als die Tabelle ist keine alte Ankündigung. */
  const jung = [disc('Dragon Maid (Steelbook)', '2026-12-04', [C, TABELLE])]
  verschiebungenAnwenden(jung, artikel, '2026-12-01', new Map())
  pruefe('Ankündigung nach der Tabelle bleibt aktuell (keine Quellen geändert)', jung[0]!.quellen === undefined, jung[0]!.quellen)
  /* Kette ohne Treffer im Namen: unberührt. */
  const fremd = [disc('Anderer Titel', '2026-12-04', [A])]
  verschiebungenAnwenden(fremd, artikel, '2026-12-01', new Map())
  pruefe('anderer Titel: unberührt', fremd[0]!.quellen === undefined, fremd[0]!.quellen)
  /* Ankündigung nicht im Vorschlagsbestand (Handdatei `disc-verschiebungen-hand.json`): der Tag der Quelle zählt. */
  const ohneBestand = [disc('Dragon Maid (Steelbook)', '2026-12-04', [])]
  ohneBestand[0]!.quellen = [{ url: SHOP, name: 'x', gesehenAm: '2026-10-01', sagt: '2026-12-04', veroeffentlichtAm: '2026-09-01' }, { url: TABELLE, name: 'x', gesehenAm: '2026-10-01', sagt: '2026-12-04' }]
  verschiebungenAnwenden(ohneBestand, artikel, '2026-12-01', new Map())
  pruefe('Ankündigung ohne Vorschlag: überholt über ihren eigenen Tag', stand(ohneBestand[0]!, SHOP)?.stand === 'ueberholt' && stand(ohneBestand[0]!, SHOP)?.sagt === '2026-11-06', stand(ohneBestand[0]!, SHOP))
  /* Kette zieht weiter (zweite Verschiebung): die Ankündigung davor sagt den alten Tag der Kette, nicht den angezeigten. */
  const weiter = [disc('Dragon Maid (Steelbook)', '2026-12-04', [A, TABELLE])]
  const kette = [...artikel, { articleUrl: 'https://www.anime2you.de/news/900004/', publishedAt: '2026-10-16', verschiebungen: [{ titel: 'Dragon Maid (Steelbook)', alt: '2026-12-04', neu: '2027-02-05' }] }]
  verschiebungenAnwenden(weiter, kette, '2026-12-01', new Map())
  pruefe('Kette zieht weiter: Termin 05.02.2027', weiter[0]!.schedule.firstEpisodeDate === '2027-02-05', weiter[0]!.schedule.firstEpisodeDate)
  pruefe('Kette zieht weiter: alte Ankündigung sagt 06.11., Grund nennt 05.02.', stand(weiter[0]!, A)?.sagt === '2026-11-06' && stand(weiter[0]!, A)?.grund === 'Termin verschoben auf: 2027-02-05', stand(weiter[0]!, A))
}

/* Tag schon passend: Der jüngste Artikel der Kette, der ihn nennt, kommt zu den Quellen (Beleg der Meldung). */
{
  const T2 = 'https://www.anime2you.de/news/900010/'
  const zweimal = [...artikel, { articleUrl: T2, publishedAt: '2026-10-16', verschiebungen: [{ titel: 'Dragon Maid (Steelbook)', alt: '2026-12-04', neu: '2027-02-05' }] }]
  const lauf = (sources: string[], quellen?: Release['quellen']) => {
    const rs = [{ ...disc('Dragon Maid (Steelbook)', '2027-02-05', sources), ...(quellen ? { quellen } : {}) }]
    verschiebungenAnwenden(rs, zweimal, '2026-12-01', new Map())
    return rs[0]!
  }
  const ohne = lauf([SHOP])
  pruefe('fehlt der jüngste Artikel: nur er kommt dazu, hinten, der Shop bleibt', ohne.sources.join(' ') === `${SHOP} ${T2}`, ohne.sources)
  pruefe('… als aktuelle Quelle mit dem gezeigten Tag', stand(ohne, T2)?.stand === 'aktuell' && stand(ohne, T2)?.sagt === '2027-02-05', stand(ohne, T2))
  pruefe('… die vorhandene Quelle bekommt keine Aussage angedichtet', stand(ohne, SHOP) !== undefined && stand(ohne, SHOP)?.sagt === undefined, stand(ohne, SHOP))
  pruefe('… beide Einträge vollständig', JSON.stringify(ohne.quellen?.map((x) => [x.url, x.name, x.gesehenAm, x.stand])) === JSON.stringify([[SHOP, 'shop.example', '2026-12-01', 'aktuell'], [T2, 'anime2you.de', '2026-12-01', 'aktuell']]), ohne.quellen)
  const mitAlt = lauf([A])
  pruefe('mit älterer Ankündigung: sie bleibt überholt, der jüngste Artikel kommt dazu', stand(mitAlt, A)?.stand === 'ueberholt' && stand(mitAlt, T2)?.stand === 'aktuell' && mitAlt.quellen?.length === 2, mitAlt.quellen)
  const schon = lauf([T2.replace(/\/$/, '')])
  pruefe('Artikel schon in sources (ohne Schrägstrich): nichts doppelt', schon.sources.length === 1 && schon.quellen === undefined, schon.sources)
  const nurAdresse = lauf([T2], [{ url: SHOP, name: 'x', gesehenAm: '2026-10-20', sagt: '2027-02-05' }])
  pruefe('Artikel nur in sources (quellen ohne ihn): nichts doppelt', nurAdresse.sources.length === 1 && nurAdresse.quellen?.length === 1, nurAdresse.sources)
  const nurQuelle = lauf([], [{ url: T2, name: 'x', gesehenAm: '2026-10-20', sagt: '2027-02-05' }])
  pruefe('Artikel nur in quellen: nichts doppelt', nurQuelle.quellen?.length === 1 && nurQuelle.sources.length === 0, nurQuelle.quellen)
}

/* Handdatei: Zusammenführen (Bestand gewinnt) und Verdrahtung gegen die echte Datei. */
{
  const zeile = { titel: 'Dragon Maid (Steelbook)', alt: '2026-11-06', neu: '2026-12-04' }
  const hand = [{ articleUrl: TABELLE, publishedAt: '2026-09-22', verschiebungen: [zeile, { titel: 'Nur Hand', alt: '2026-10-02', neu: '2026-11-06' }] }]
  const zusammen = mitHandartikeln(artikel, hand)
  const glieder = zusammen.flatMap((a) => (a.verschiebungen ?? []).filter((v) => discSchluessel(v.titel) === 'dragon maid' && a.articleUrl === TABELLE))
  pruefe('Hand und Bestand mit gleicher Zeile: Kettenglied nur einmal', glieder.length === 1, glieder.length)
  pruefe('Handzeile, die der Bestand nicht trägt, bleibt', zusammen.some((a) => (a.verschiebungen ?? []).some((v) => v.titel === 'Nur Hand')))
  const tot = toteHandzeilen(hand, [{ name: 'Dragon Maid (Steelbook)', releaseType: 'disc' }, { name: 'Nur Hand', releaseType: 'tv' }])
  pruefe('tote Handzeile gemeldet (Release fehlt oder ist keine Disc), lebende nicht', tot.length === 1 && tot[0] === 'Nur Hand', tot)
  const echt = verschiebungsArtikelVonHand()
  pruefe('echte Handdatei am Standardpfad lädt (Pfad und Feld stimmen, wie der Bau sie liest)', echt.length > 0 && echt.every((a) => a.articleUrl && a.publishedAt && a.verschiebungen?.length), echt.length)
  const fehlerHand = handZeilenFehler([{ name: 'Dragon Maid (Steelbook)', releaseType: 'disc' }], hand)
  pruefe('Wächter: tote Handzeile ist ein Fehler im Ergebnis', fehlerHand.length === 1 && fehlerHand[0]!.includes('Nur Hand'), fehlerHand)
  pruefe('Wächter: ohne Disc-Release im Ergebnis nichts zu prüfen', handZeilenFehler([{ name: 'x', releaseType: 'tv' }], hand).length === 0)
  let wirft = false
  const kaputt = join(mkdtempSync(join(tmpdir(), 'dv-hand-')), 'x.json')
  writeFileSync(kaputt, '{"artikle":[]}')
  try { verschiebungsArtikelVonHand(kaputt) } catch { wirft = true }
  pruefe('Datei mit falschem Feldnamen fällt laut auf, nicht still', wirft)
}

if (fehler) {
  console.error(`✖ ${fehler} Prüfung(en) rot`)
  process.exit(1)
}
console.log('✓ Disc-Verschiebung bei schon passendem Tag: alte Ankündigungen überholt')
