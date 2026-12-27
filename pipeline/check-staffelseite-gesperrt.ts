/**
 * Zusicherung: Eine gesperrte Prime-Staffelseite (`staffelseiteGesperrt`, `lib/staffelseite-gesperrt.ts`) nimmt nur den Weg mit genau
 * ihrer Adresse weg. Anlass Naruto Shippuden (1735, 27.12.2026): 19 Staffelseiten sind in Deutschland gesperrt, die übrigen auf Deutsch.
 * Geprüft wird der echte Weg: Handbeleg-Datei einer Kulisse (`AK_ROOT`) → `sammleBelege` → `werteLinkpruefungAus` →
 * `uebernehmePrimeUndCrVorschlaege` und `ergaenzeWegeAusTerminen`; dazu jeder Leser, der die Sperre je Adresse auswertet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-staffelseite-gesperrt.ts`
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const kulisse = mkdtempSync(join(tmpdir(), 'ak-staffelseite-gesperrt-'))
mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
process.env.AK_ROOT = kulisse
const { sammleBelege } = await import('./bau/09-1-belege.ts')
const { werteLinkpruefungAus } = await import('./bau/09-2-linkpruefung.ts')
const { uebernehmePrimeUndCrVorschlaege } = await import('./bau/09-3-prime.ts')
const { ergaenzeWegeAusTerminen, ueberholteNeins } = await import('./bau/11-7-wege-aus-terminen.ts')
const { belegGestrichen } = await import('./bau/beleg-wege-protokoll.ts')
const { wendeCartoonBelegeAn } = await import('./bau/cartoon-belege.ts')
const { ladeHandbelege, loadDubChecks, neinHandbelege } = await import('./lib/dub-confirmed.ts')
const { gesperrteStaffelseiten, mitGesperrten } = await import('./lib/staffelseite-gesperrt.ts')
const { kanalWissen } = await import('./lib/kanal-wissen.ts')
const { baueNeinGilt } = await import('./lib/maengel-nein.ts')
const { haengeBelegeAn } = await import('./lib/belege-anhaengen.ts')
const { rueckeDatumVor } = await import('./lib/beleg-datum-vorruecken.ts')
const { handGesehenAm } = await import('./lib/hand-gesehen.ts')
const { fehlDoppelungen } = await import('./lib/gleiche-adresse.ts')
const { handBelegFuer } = await import('./lib/bestand-link-abgang.ts')
const { seiteZuPruefen } = await import('../tools/prime-faellig.mjs')

const AMAZON = 'https://www.amazon.de/gp/video/detail/'
const DATEI = join(kulisse, 'data', 'dub-confirmed.yaml')
const ID = 1735
const [A, B, C] = ['B0FV7YYGQC', 'B084DBMYFX', 'B0FWXZ5QTD'] as [string, string, string]

const kopf = (seite: string, id = ID) => `- anilistId: ${id}\n  title: "Naruto Shippuden"\n  platform: primevideo\n  url: ${AMAZON}${seite}\n`
/** Ein Ja der Erweiterung; `staffel` steht wie dort in der Notiz („laut Adresse Staffel N“). */
const ja = (seite: string, datum = '2026-10-16', staffel?: number, id = ID) =>
  `${kopf(seite, id)}  dub: true\n  checkedAt: '${datum}'\n  note: "Tonspuren: Deutsch, 日本語 — Amazon-Seite ${seite}: alle 20 Folgen geprüft, Abos: Prime${staffel ? `, laut Adresse Staffel ${staffel}` : ''}, zugang=abo_und_kauf"\n`
const weg = (seite: string, datum: string) => `${kopf(seite)}  available: false\n  checkedAt: '${datum}'\n  note: "Amazon-Seite ${seite}: nicht verfügbar"\n`
const sperre = (seite: string, datum = '2026-12-27', staffel = 5, id = ID) =>
  `${kopf(seite, id)}  staffelseiteGesperrt: true\n  staffel: ${staffel}\n  checkedAt: '${datum}'\n  note: "Amazon-Seite ${seite}: nur 0 von 20 Folgen geladen — Rest ungeprüft, Abos: keine Angabe, nur-staffelseite=1, regionsperre=laut Seite nicht mehr im Abo"\n`

function lade(zeilen: string[]): DubCheck[] {
  writeFileSync(DATEI, zeilen.join(''))
  return loadDubChecks()
}

type Weg = { platform: string; url: string; dub?: boolean }

/** Baut wie `09-synchro` und `11-wege-abschluss`: Startwege, Rohfolgen einer Seite, Termine; liefert die Prime-Wege. */
function baue(zeilen: string[], startWege: string[], o: { rohfolgen?: string; termin?: string } = {}): string[] {
  lade(zeilen)
  const roh = o.rohfolgen ? { [`${AMAZON}${o.rohfolgen}#1`]: { titleId: ID, asin: o.rohfolgen, seite: o.rohfolgen, plattform: 'primevideo', folgen: [{ unsere: 1, sprachen: ['Deutsch'] }] } } : {}
  writeFileSync(join(kulisse, 'data', 'prime-zugeordnet.json'), JSON.stringify(roh))
  const titel = { id: ID, slug: 'naruto', titleDe: 'Naruto Shippuden', streams: startWege.map((s) => ({ platform: 'primevideo', url: AMAZON + s })) } as unknown as Title
  const titles = new Map<number, Title>([[ID, titel]])
  const belege = sammleBelege({ releases: [] as Release[], titles, crBySeriesId: new Map(), tmdbMehrdeutig: new Set(), tmdbTitles: {}, tvJeTmdb: new Set(), toteAdressen: new Set(), crDub: { scrapedAt: '', serien: [] } as never })
  const pruefung = werteLinkpruefungAus({ ...belege, titles, vorherTitles: [] })
  uebernehmePrimeUndCrVorschlaege({ ...belege, ...pruefung, titles, tmdbTitles: {}, anisearch: {} })
  if (o.termin !== undefined) {
    const release = { titleId: ID, platform: 'primevideo', platformUrl: o.termin, releaseType: 'weekly', sources: ['https://example.org/x'], schedule: { firstEpisodeDate: '2026-11-01' } } as unknown as Release
    ergaenzeWegeAusTerminen({ titles, releases: [release], istTot: () => false, verweiseEntfernt: [], belegFuer: belege.belegFuer, nein: ueberholteNeins(belege.alleChecks, [release], '2026-12-27') })
  }
  return (titel.streams as Weg[]).filter((s) => s.platform === 'primevideo').map((s) => `${s.url.replace(AMAZON, '')}:${String(s.dub)}`).sort()
}
const gleich = (ist: string[], ...soll: string[]) => ist.join() === [...soll].sort().join()

function bauweg(): void {
  console.log('\nBauweg: nur die gesperrte Seite fällt weg')
  const drei = baue([ja(A), ja(B), ja(C), sperre(C)], [A, B, C])
  pruefe('drei Staffelseiten, eine gesperrt: die beiden anderen bleiben deutsch', gleich(drei, `${A}:true`, `${B}:true`), drei)
  const einWeg = baue([ja(A), ja(C), sperre(C)], ['B07Q6VL4QC'])
  pruefe('ein einziger Weg an einer anderen Adresse: er bleibt deutsch', gleich(einWeg, `${A}:true`), einWeg)
  const seineAdresse = baue([ja(A), ja(C), sperre(C)], [C])
  pruefe('der einzige Weg ist die gesperrte Seite: die Serie bleibt über die andere Staffel deutsch', gleich(seineAdresse, `${A}:true`), seineAdresse)
  const nurDiese = baue([ja(C), sperre(C)], [C])
  pruefe('die gesperrte Seite war die einzige: kein Weg', gleich(nurDiese), nurDiese)
  const nurSperre = baue([sperre(C)], ['B07Q6VL4QC'])
  pruefe('nur eine Sperre, der Weg steht woanders: Weg bleibt, Ton offen, Adresse unverändert', gleich(nurSperre, 'B07Q6VL4QC:undefined'), nurSperre)
  const ohneWeg = baue([ja(C), sperre(C)], [])
  pruefe('Titel ohne Weg: die gesperrte Seite legt keinen an', gleich(ohneWeg), ohneWeg)
  const roh = baue([ja(A), ja(C), sperre(C)], [A], { rohfolgen: C })
  pruefe('alte Rohfolgen der gesperrten Seite legen ihren Weg nicht wieder an', gleich(roh, `${A}:true`), roh)

  console.log('\nBauweg: ein echtes „weg“ streicht weiter')
  const echt = baue([ja(A), weg(C, '2026-12-27')], ['B07Q6VL4QC'])
  pruefe('jüngstes „nicht verfügbar“ am einzigen Weg: der Weg fällt', gleich(echt), echt)
  const echtNachSperre = baue([ja(C), sperre(C, '2026-12-20'), weg(C, '2026-12-27')], ['B07Q6VL4QC'])
  pruefe('ein echtes „weg“ nach der Sperre gilt wie ohne sie', gleich(echtNachSperre), echtNachSperre)

  console.log('\nBauweg: wieder verfügbar hebt die Sperre auf')
  const wieder = baue([ja(A), sperre(C, '2026-12-27'), ja(C, '2026-12-28')], [A, C])
  pruefe('ein Tag jüngeres Ja: Staffel wieder deutsch', gleich(wieder, `${A}:true`, `${C}:true`), wieder)
  const gleicherTag = baue([ja(A), sperre(C, '2026-12-27'), ja(C, '2026-12-27')], [A, C])
  pruefe('Ja vom selben Tag: Staffel deutsch', gleich(gleicherTag, `${A}:true`, `${C}:true`), gleicherTag)
  const vortag = baue([ja(A), sperre(C, '2026-12-27'), ja(C, '2026-12-26')], [A, C])
  pruefe('Ja vom Vortag: die Sperre gilt', gleich(vortag, `${A}:true`), vortag)

  console.log('\nBauweg: Termin bei Prime')
  const termin = baue([ja(C), sperre(C)], [], { termin: `${AMAZON}${A}` })
  pruefe('Termin mit anderer Seite: der Weg entsteht', gleich(termin, `${A}:undefined`), termin)
  const terminGesperrt = baue([ja(C), sperre(C)], [], { termin: `${AMAZON}${C}` })
  pruefe('Termin mit der gesperrten Seite: kein Weg', gleich(terminGesperrt), terminGesperrt)

  console.log('\nBauweg: eine Adresse, mehrere Staffeln')
  const sammel = baue([ja(C, '2026-10-16', 1), sperre(C, '2026-12-27', 2)], [C])
  pruefe('das Ja derselben Adresse gilt einer anderen Staffel: der Weg bleibt deutsch', gleich(sammel, `${C}:true`), sammel)
  const dieselbe = baue([ja(C, '2026-10-16', 2), sperre(C, '2026-12-27', 2)], [C])
  pruefe('das Ja derselben Adresse gilt dieser Staffel: der Weg fällt', gleich(dieselbe), dieselbe)
}

function leser(): void {
  console.log('\nJe Titel und Anbieter sagt die Sperre nichts')
  const belege = lade([ja(A), ja(C), sperre(C)])
  pruefe('der Lader gibt weder die Sperre noch das überholte Ja heraus', belege.length === 1 && belege[0]!.url === AMAZON + A, belege)
  pruefe('kein Nein (`neinHandbelege`, `maengel-nein`)', neinHandbelege(belege).size === 0 && !baueNeinGilt(belege)(ID, 'primevideo', '2026-01-01'), [...neinHandbelege(belege)])
  const alleinNein = lade([sperre(C)])
  pruefe('auch die Sperre allein ist kein Nein und kein Beleg', alleinNein.length === 0 && gesperrteStaffelseiten(alleinNein).length === 1, alleinNein)
  const altesNein = lade([weg(C, '2026-08-25'), ja(C, '2026-10-16'), sperre(C)])
  pruefe('ein altes, vom Ja überholtes „nicht verfügbar“ derselben Seite lebt nicht wieder auf', altesNein.length === 0 && neinHandbelege(altesNein).size === 0, altesNein)
  const geltendesNein = lade([ja(C, '2026-08-25'), weg(C, '2026-10-16'), sperre(C)])
  pruefe('ein geltendes „nicht verfügbar“ bleibt neben der Sperre stehen', geltendesNein.some((c) => c.available === false), geltendesNein)
  const fremderTitel = lade([ja(C, '2026-10-16', undefined, 900001), sperre(C)])
  pruefe('das Ja eines anderen Titels an derselben Seite bleibt', fremderTitel.length === 1 && fremderTitel[0]!.anilistId === 900001, fremderTitel)

  console.log('\nJe Adresse gilt sie')
  const gesperrt = gesperrteStaffelseiten(belege)
  pruefe('eine Sperre mit `available: false` und Staffel', gesperrt.length === 1 && gesperrt[0]!.available === false && gesperrt[0]!.staffel === 5 && gesperrt[0]!.url === AMAZON + C, gesperrt)
  pruefe('das Kanal-Wissen kennt sie auch', gesperrteStaffelseiten(kanalWissen(belege)).length === 1)
  const vorher = [{ id: ID, titleDe: 'Naruto Shippuden', titleRomaji: 'x', streams: [A, C].map((s) => ({ platform: 'primevideo', url: AMAZON + s, dub: true }) as StreamLink) }]
  const protokoll = belegGestrichen(vorher, [{ ...vorher[0]!, streams: [] }], mitGesperrten(ladeHandbelege()), '2026-12-27')
  pruefe('das Wachprotokoll erklärt den Wegfall dieser Seite, nicht den einer anderen', protokoll.length === 1 && protokoll[0]!.url === AMAZON + C, protokoll)
  pruefe('die Delta-Wache findet den Grund je Adresse', handBelegFuer(mitGesperrten(belege), ID, 'primevideo', AMAZON + C)?.available === false && handBelegFuer(mitGesperrten(belege), ID, 'primevideo', AMAZON + A)?.dub === true)
  const cartoon = () => ({ id: -5, streams: [{ platform: 'primevideo', url: AMAZON + C }] }) as unknown as Title
  const [zu, frei] = [cartoon(), cartoon()]
  wendeCartoonBelegeAn([zu], [], gesperrteStaffelseiten(lade([sperre(C, '2026-12-27', 5, -5)])))
  wendeCartoonBelegeAn([frei], [], gesperrteStaffelseiten(lade([sperre(A, '2026-12-27', 5, -5)])))
  pruefe('Cartoon: nur der Weg mit der gesperrten Adresse fällt', zu.streams.length === 0 && frei.streams.length === 1, [zu.streams, frei.streams])

  console.log('\nLeser der rohen Datei')
  const roh = { anilistId: ID, platform: 'primevideo', url: AMAZON + C, staffelseiteGesperrt: true as const, checkedAt: '2026-12-27' }
  pruefe('zählt nicht als „von Hand gesehen“', handGesehenAm([roh], []).size === 0 && handGesehenAm([{ ...roh, staffelseiteGesperrt: undefined }], []).size === 1)
  const fremd = { anilistId: 2, url: AMAZON + C }
  const zuordnung = { [AMAZON + C]: { titleId: 2 } }
  pruefe('beansprucht die Seite nicht gegen ihren Eigentümer', fehlDoppelungen([roh, fremd], zuordnung).length === 0 && fehlDoppelungen([{ ...roh, staffelseiteGesperrt: undefined }, fremd], zuordnung).length === 1)
  const termin = { titleId: ID, platform: 'primevideo' as const, meldungSeite: AMAZON + C, platformUrl: AMAZON + A }
  pruefe('Artikelseite gesperrt: zu prüfen ist die eigene Seite des Termins', seiteZuPruefen(termin, [roh]) === AMAZON + A && seiteZuPruefen(termin, []) === AMAZON + C)
}

function einlesen(zeilen: string): string[] {
  const protokoll: string[] = []
  haengeBelegeAn({ datei: DATEI, zeilen: zeilen.split('\n'), heute: '2027-02-01', log: (t) => protokoll.push(t), warn: (t) => protokoll.push(t), faellig: new Map() })
  return protokoll
}

function datum(): void {
  console.log('\nWortgleiche Meldung an einer gesperrten Seite')
  lade([ja(A), ja(C), sperre(C)])
  const log = einlesen(ja(C, '2027-01-15'))
  pruefe('dasselbe Ja noch einmal hebt die Sperre auf', loadDubChecks().some((c) => c.url === AMAZON + C && c.dub === true) && gesperrteStaffelseiten(loadDubChecks()).length === 0, log)
  pruefe('… ohne einen zweiten Beleg, und der Lauf nennt die Zahl', readFileSync(DATEI, 'utf8').split('- anilistId').length === 4 && log.some((t) => t.startsWith('1 Beleg(e) an gesperrten Staffelseiten')), log)
  einlesen(sperre(C, '2027-01-20'))
  pruefe('dieselbe Sperre noch einmal gilt wieder', gesperrteStaffelseiten(loadDubChecks()).length === 1 && !loadDubChecks().some((c) => c.url === AMAZON + C))
  einlesen(ja(A, '2027-01-25'))
  pruefe('eine Seite ohne Sperre behält ihr Datum', readFileSync(DATEI, 'utf8').includes("checkedAt: '2026-10-16'"))
  einlesen(ja(C, '2027-01-10'))
  pruefe('eine ältere Meldung rückt nichts vor', gesperrteStaffelseiten(loadDubChecks()).length === 1)

  const bestand = [ja(A), sperre(C)].join('')
  const vorgerueckt = rueckeDatumVor(bestand, ja(A, '2027-01-15').split('\n'), new Map([[`${ID}|primevideo`, '2027-01-01']]))
  pruefe('eine Wiedervorlage der Serie schließt trotz jüngerer Sperre einer Staffel', vorgerueckt.vorgerueckt === 1, vorgerueckt.vorgerueckt)
}

try {
  bauweg()
  leser()
  datum()
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten: Eine gesperrte Staffelseite nimmt nur ihren eigenen Weg weg.')
process.exit(verletzt ? 1 : 0)
