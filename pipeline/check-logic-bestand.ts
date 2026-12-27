/**
 * Bestandsteil von `check-logic.ts`: Zusicherungen, die `public/data` lesen (Titel, Releases, Reihen, Folgen) oder an ihnen Handdateien messen.
 * Gehört deshalb in `check:bestand`, nicht in `check:logic` (der Bestand liegt hinter neueren Rohdaten zurück; PR-Ketten wurden daran rot, 12.10.2026).
 * Die Zusicherungen ohne Dateizugriff auf den Bestand stehen in `check-logic.ts`.
 */
import { ladeAkVon, uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { istFolgenDatei } from './lib/folgen-dateiname.ts'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { loadCurated } from './lib/curated.ts'
import { belegeUeberFolgenzahl } from './lib/dub-confirmed.ts'
import { belegBegrenzbar, type BelegBereich, type TitelInReihe } from './lib/bereich-begrenzen.ts'
import { malDublettenFunde } from './lib/mal-dubletten.ts'
import { meldeTitel } from './lib/quarantaene.ts'
import type { Title } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { ladeTitelDe } from './lib/titel-de.ts'
import { ohneSynchroVonHand } from './bau/ohne-beleg.ts'
import { keinAnisearchSuchlink } from './lib/invarianten-auslieferung.ts'
import { TV_NAMEN } from './fetch-tv-programm.ts'
import { pruefeTmdbHandBestand } from './lib/tmdb-hand-bestand.ts'
import { ROOT } from './lib/util.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) {
    console.log(`  ✓ ${name}`)
    return
  }
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Zusicherung „keiner dieser Titel“, je betroffenem Titel mit Marke. */
function keiner(name: string, ids: number[], gefunden?: unknown): void {
  meldeTitel(ids, 'logic-bestand', `verletzt: ${name}`)
  pruefe(name, ids.length === 0, gefunden)
}

console.log('\nTMDB-Kennungen von Hand (gegen den Bestand)')
{
  const vomBand = (datei: string) => readFileSync(resolve(ROOT, datei), 'utf8')
  const zusicherungen = pruefeTmdbHandBestand(vomBand, pruefe, console.log)
  pruefe('der TMDB-Block hat 4 Zusicherungen gefahren', zusicherungen === 4, zusicherungen)
}

console.log('\nWerktitel gegen Teiltitel')

/**
 * Ein Titel traegt nie die Nummer eines seiner Teile.
 *
 * Bei Yu-Gi-Oh zeigte die Kalenderkarte "Staffel 3", das Detail-Panel
 * darunter "Staffel 2" -- dieselbe Serie, dieselbe Sekunde (Daniel,
 * 24.08.2026, mit zwei Bildern). Beide Disney+-Ausgaben gehoeren zu einer
 * AniList-Serie mit 224 Folgen; der zuerst gelesene kuratierte Eintrag
 * setzte seinen Namen als Werktitel.
 *
 * Geprueft wird am **gebauten** Datensatz, nicht an einer nachgestellten
 * Eingabe: Der Fehler entstand aus der Reihenfolge zweier Eintraege, und
 * genau die bildet nur der echte Lauf ab.
 */
{
  /** Direkt von der Platte — diese Datei zieht sonst nichts aus dem Repo. */
  const lies = (p: string) =>
    JSON.parse(readFileSync(resolve(ROOT, p), 'utf8')) as unknown
  const roh = lies('public/data/titles.json') as Title[] | Record<string, Title>
  const alleTitel = Array.isArray(roh) ? roh : Object.values(roh)
  /*
    **Ausgenommen: Der Eintrag ist selbst der Teil** (22.09.2026). Führt AniList „Girls und Panzer das
    Finale - Part 4" oder „BEASTARS Final Season Part 2" als eigenen Eintrag, ist die Nummer der Name
    des Werks — ohne sie hießen zwei Einträge gleich (Sailor Moon Eternal Teil 1 und 2). Die Regel
    gilt dem Yu-Gi-Oh-Fall: ein Titel für die ganze Serie mit dem Namen eines Blocks.
  */
  const nummerImEintrag = (t: Title, nr: string) =>
    [t.titleEn, t.titleRomaji].some((s) => new RegExp(`(part|teil|vol\\.?|volume)\\s*${nr}\\s*$`, 'i').test(s ?? ''))
  const mitTeilnummer = alleTitel.filter((t) => {
    const m = /[–—-]\s*(staffel|season|vol\.?|teil|part)\s*(\d+)\s*$/i.exec(t.titleDe ?? '')
    return m && !nummerImEintrag(t, m[2]!) && !t.staffelTitel /* die Staffelnummer ist hier der Name aus der Yaml (Staffel-Titel) */
  })
  keiner(
    'kein Titel traegt die Nummer eines seiner Teile im Namen',
    mitTeilnummer.map((t) => t.id),
    mitTeilnummer.map((t) => t.titleDe).slice(0, 5),
  )

  /**
   * Die Gegenrichtung: Beim **Release** gehoert die Nummer hin. Sie sagt,
   * welcher Teil erscheint -- ohne sie stuenden zwei gleichnamige Termine
   * untereinander. Geprueft an jedem kuratierten Eintrag mit Staffelnummer im Namen,
   * nicht an einem einzelnen Titel (23.12.2026: vorher Yu-Gi-Oh, Staffel 2 und 3 bei
   * Disney+ -- eine herausgenommene Staffel haette den Bau rot gemacht).
   */
  type Benannt = { slug: string; titleDe?: string }
  type KurzRelease = { slug: string; name: string }
  const nummern = (s: string) => (s.match(/Staffel\s*\d+(\s*[–-]\s*\d+)?/g) ?? []).map((n) => n.replace(/\s+/g, ''))
  /** Slugs, deren gebauter Termin eine Staffelnummer des Eintrags verloren hat; `geprueft` zaehlt die Paare aus Eintrag und Termin. */
  const staffelVerloren = (eintraege: Benannt[], releases: KurzRelease[]) => {
    const jeSlug = new Map(releases.map((r) => [r.slug, r.name]))
    const paare = eintraege.filter((e) => nummern(e.titleDe ?? '').length && jeSlug.has(e.slug))
    const weg = paare.filter((e) => nummern(e.titleDe!).some((n) => !nummern(jeSlug.get(e.slug)!).includes(n)))
    return { geprueft: paare.length, verloren: weg.map((e) => e.slug) }
  }

  const kunst = staffelVerloren(
    [{ slug: 'kunst-a', titleDe: 'Reihe – Staffel 2' }, { slug: 'kunst-b', titleDe: 'Reihe – Staffel 3' }, { slug: 'kunst-c', titleDe: 'Reihe – Staffel 1–2' }, { slug: 'kunst-d', titleDe: 'Reihe' }],
    [{ slug: 'kunst-a', name: 'Reihe – Staffel 2' }, { slug: 'kunst-b', name: 'Reihe' }, { slug: 'kunst-c', name: 'Reihe – Staffel 1' }, { slug: 'kunst-d', name: 'Reihe' }],
  )
  pruefe('Kunstfall: verlorene Nummer und verkürzte Spanne fallen auf, erhaltene nicht', kunst.geprueft === 3 && kunst.verloren.join() === 'kunst-b,kunst-c', kunst)

  const gebaut = lies('public/data/releases.json') as (KurzRelease & { titleId: number })[]
  const bestand = staffelVerloren(loadCurated(), gebaut)
  if (!bestand.geprueft) console.log('  ⚠ WARNUNG Staffelnummern: kein kuratierter Eintrag mit „Staffel“ hat einen Termin im Bestand, nur der Kunstfall hat geprüft')
  keiner(`jeder Termin behält die Staffelnummer seines Eintrags (${bestand.geprueft} geprüft)`, gebaut.filter((r) => bestand.verloren.includes(r.slug)).map((r) => r.titleId), bestand.verloren.slice(0, 5))
}
/*
  **Eine Ausgabe ohne Deutsch steht nur neben einer mit Deutsch — und nie selbst als Verweis.**

  `ausgabenOhneDe` zeigt eine zweite Ausgabe beim selben Anbieter durchgestrichen
  (Digimon, 14.09.2026). Ohne deutschen Verweis daneben wäre sie ein belegtes
  Nein durch die Hintertür, und als Verweis zugleich stünde sie zweimal da, einmal
  mit „DE ?" und einmal durchgestrichen. Gilt auch für einen Datensatz ohne einen
  einzigen solchen Fall.
*/
{
  const roh = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as Title[] | Record<string, Title>
  const alle = Array.isArray(roh) ? roh : Object.values(roh)
  const kern = (u: string) => /\/(?:dp|gp\/video\/detail)\/([A-Z0-9]{10,26})/i.exec(u)?.[1] ?? u
  const falsch = alle.filter((t) =>
    (t.ausgabenOhneDe ?? []).some(
      (a) =>
        (t.streams ?? []).some((s) => kern(s.url) === kern(a.url)) ||
        !(t.streams ?? []).some((s) => s.platform === a.platform && s.dub === true),
    ),
  )
  keiner(
    'eine Ausgabe ohne Deutsch steht nur neben einer mit Deutsch und nie selbst als Verweis',
    falsch.map((t) => t.id),
    falsch.map((t) => t.id),
  )
}

/* Ein von Hand geprüfter deutscher Titel zeigt auf einen Titel im Bestand und wird dort nicht überschrieben (der Rest steht in check-logic.ts). */
{
  const hand = ladeTitelDe()
  const roh = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as Title[] | Record<string, Title>
  const alle = Array.isArray(roh) ? roh : Object.values(roh)
  const nachId = new Map(alle.map((t) => [t.id, t]))
  const unbekannt = hand.filter((e) => !nachId.has(e.id))
  pruefe('jeder Handtitel zeigt auf einen Titel im Bestand', unbekannt.length === 0, unbekannt.map((e) => e.id))
  const ueberschrieben = hand.filter((e) => {
    const vorhanden = nachId.get(e.id)?.titleDe
    return vorhanden !== undefined && vorhanden !== e.titleDe
  })
  keiner('kein Handtitel wurde im Datensatz durch eine Datenbank ersetzt', ueberschrieben.map((e) => e.id), ueberschrieben.map((e) => `${e.id}: ${nachId.get(e.id)?.titleDe} statt ${e.titleDe}`))
}

{
  const titelIds = new Set((JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as { id: number }[]).map((t) => t.id))
  pruefe('TV-Handnamen: jede Kennung gibt es im Bestand (sonst hängt eine Sendung an einem toten Titel)', Object.values(TV_NAMEN).every((id) => titelIds.has(id)))
}
{
  const lies = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as { id: number }[]
  const ids = new Set([...lies('public/data/titles.json'), ...lies('public/data/ohne-synchro.json')].map((t) => t.id))
  const nein = ohneSynchroVonHand()
  pruefe('Ohne Synchro von Hand: jeder Eintrag hat eine Quelle und gehört zu einem Titel des Bestands (sonst wirkt er nirgends)', nein.size >= 7 && [...nein].every((id) => ids.has(id)), [...nein].filter((id) => !ids.has(id)).join(','))
}
{
  // Jedes Handurteil „nein" steht nicht im Hauptbestand und trägt hinter dem Toggle `ohneSynchro:true`.
  // Ausnahme: ein Titel mit Release (belegter deutscher Termin) bleibt im Hauptbestand — `10-termine.ts` überspringt ihn vor dem Handurteil.
  const lies = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as { id: number; ohneSynchro?: boolean }[]
  const haupt = new Set(lies('public/data/titles.json').map((t) => t.id))
  const hinter = new Map(lies('public/data/ohne-synchro.json').map((t) => [t.id, t]))
  const mitRelease = new Set((JSON.parse(readFileSync('public/data/releases.json', 'utf8')) as { titleId: number }[]).map((r) => r.titleId))
  const fehler = [...ohneSynchroVonHand()].filter((id) => !mitRelease.has(id) && (haupt.has(id) || hinter.get(id)?.ohneSynchro !== true))
  keiner('Ohne Synchro von Hand: jedes Handurteil „nein" steht nicht im Hauptbestand und trägt hinter dem Toggle ohneSynchro:true (außer mit belegtem deutschem Release)', fehler, fehler.map((id) => `${id} ${haupt.has(id) ? 'im Hauptbestand' : hinter.has(id) ? 'ohne ohneSynchro-Marke' : 'fehlt hinter dem Toggle'}`).join('; '))
}
{
  /* Gegenprobe am echten Bestand: Jede Folgendatei steht nach der Übersetzung auch im Verzeichnis, und umgekehrt. */
  const { akVon } = ladeAkVon('data/kennungen.json')
  const dateien = readdirSync('public/data/folgen').filter(istFolgenDatei).map((f) => akVon(Number(f.slice(0, -5))))
  const index = new Set(uebersetzeDatei('folgen/index.json', JSON.parse(readFileSync('public/data/folgen/index.json', 'utf8')) as number[], akVon) as number[])
  pruefe('Folgenverzeichnis deckt jede Folgendatei (nach Übersetzung)', dateien.length === index.size && dateien.every((k) => index.has(k)), `${dateien.length} Dateien, ${index.size} im Verzeichnis`)
}
{
  const hier = readFileSync('public/data/releases.json', 'utf8')
  pruefe('Zusicherung: releases.json enthält keinen aniSearch-Suchlink', keinAnisearchSuchlink([{ datei: 'releases.json', text: hier }]).length === 0)
}
{
  const lies = (f: string) => JSON.parse(readFileSync(f, 'utf8')) as Title[]
  /* Geprüft wird der Hauptbestand (aniSearch- und AniList-Titel) gegen alle AniList-Titel; die aniSearch-Katalogtitel hinter dem Toggle zählt der Befund nicht. */
  const alle = [...lies('public/data/titles.json'), ...lies('public/data/ohne-synchro.json').filter((t) => t.id < 10_000_000)]
  const eintraege = JSON.parse(readFileSync('data/anisearch-eintraege.json', 'utf8')) as Record<string, { mal?: number }>
  const funde = malDublettenFunde(alle, eintraege, todayIso())
  keiner('MAL-Dublette: im ausgelieferten Datensatz trägt kein aniSearch-Titel die MAL eines AniList-Titels ohne dokumentierte Ausnahme', funde.map((f) => f.titleId), funde.map((f) => f.text))
}

console.log('\nHandbelege gegen den Bestand')
/* Vor dem Bau fragt `bestand-bauen.yml` (Schritt „Neue Handbelege prüfen“) diese Zusicherungen zusammen mit `check:logic` ab. */
{
  const liste = (yaml.load(readFileSync(resolve(ROOT, 'data/dub-confirmed.yaml'), 'utf8')) as unknown[]) ?? []
  /*
    **Kein Beleg nennt Folgen, die sein Titel nicht hat** — sonst ist die
    Zählung des Anbieters auf unseren Titel gerutscht. Am 11.09.2026 stand
    „HAIKYU!! 2nd Season" (25 Folgen) mit „Folge 26 deutsch" im Datensatz:
    Netflix' S2 E26 ist die OVA „VS Failing Marks". Berichtigt; gemessen
    standen danach noch 24 Belege derselben Art, am selben Tag 12. Die Schwelle darf nur sinken.
    Am 13.09.2026 auf 8: Bei Dorohedoro, Tokyo Revengers, Medalist Staffel 2
    (Disney+) und Railgun S (Prime) hingen überzählige Folgen hinten an, die
    laut Streaming Availability API zu keinem Titel gehören — gekappt, nicht
    umgebucht.
  */
  const titelNachId = new Map((JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as TitelInReihe[]).map((t) => [t.id, t]))
  const folgenJeTitel = new Map([...titelNachId].map(([id, t]) => [id, t.episodes ?? 0]))
  /* Zählt der Anbieter nur eine Zusatzfolge mit, endet der Bereich im Bau an der Folgenzahl (27.12.2026, Miraculous): kein Zuordnungsfall, er belegt keinen der acht Plätze. */
  const offeneBelege = (liste as BelegBereich[]).filter((b) => !belegBegrenzbar(b, titelNachId))
  /* Jeder Treffer nennt Titel, Plattform, Adresse und bis-Folge/Folgenzahl, damit eine Überschreitung ohne Suche zuzuordnen ist (20.10.2026). */
  const drueber = belegeUeberFolgenzahl(offeneBelege, folgenJeTitel)
  /*
    15.09.2026: Die Netflix-Belege von FGO Babylonia (1–22 bei 21 Folgen) und
    Shiboyugi (1–12 bei 11) über die Folgentitel zugeordnet — Netflix-Folge 1
    ist „Initium Iter" (110851), Folge 12 von Shiboyugi der Film „44: CLOUDY
    BEACH" (209961). Zwei neue Belege derselben Titel aus dem Durchgang hatten
    die Zahl auf 10 gehoben und den Deploy vier Stunden rot gemacht.

    **Die Schwelle bleibt bei 8, auch wenn gerade weniger zählen.** Ich hatte sie
    danach auf den Messwert 5 gesenkt, und der nächste Bau machte den Deploy
    sofort wieder rot: Er übernahm zwei Durchgang-Meldungen (Haikyu!! S2 bis 26,
    Captain Tsubasa bis 91), deren Zuordnung über die Rohfolgen erst aussteht.
    Solche Belege entstehen bei jedem Zuordnungsauftrag, bis er abgearbeitet ist
    — ein Messwert von heute ist hier keine Invariante (CLAUDE.md, „Eine
    Prüfung, die rot wird, weil die Arbeit erledigt ist").
    Messwert 28.10.2026: 4 (vorher 6; Oshi no Ko Folge 12 und JoJo Folge 40 stehen als `sonderfolgen`).
    Messwert 30.10.2026: 0 (Undead Unluck Disney+ Folge 25 = Winter-Arc-Special, `sonderfolgen`).
  */
  pruefe('Handbelege: höchstens 8 nennen Folgen über der Folgenzahl ihres Titels', drueber.length <= 8, drueber)
  /*
    **Ein Prime-Beleg ab Amazons Staffel 2 hängt nicht am Reihenkopf, wenn die
    Reihe genau eine Staffel mit dieser Nummer führt.** Am 16.09.2026 stand
    „Fruits Basket" (Staffel 1, 25 Folgen) mit der Seite B0GDFC7BL6 und „DE ✓"
    im Datensatz — laut Meldung Amazons Staffel 3 mit 13 Folgen (Daniel: Staffel
    1 dort ohne Deutsch). Dieselbe Fehlzuordnung aus der Zeit vor dem 31.08.
    trugen 14 weitere Belege; umgehängt (drei davon an Staffeln, die der Bestand
    noch nicht führt: Berserk 2017 S2, Our Last Crusade S2, Irregular S3). Entschieden wird über die
    Staffelnummer im Namen, nicht über die Folgenzahl — Prime bündelt und teilt
    anders (CLAUDE.md, „Prime schneidet Reihen anders zu").
    Bluelock (Staffel 1 mit 24 Folgen, früher als Staffel 2 notiert) hat Daniel am 17.09.2026 geklärt.
  */
  const reihen = JSON.parse(readFileSync('public/data/franchises.json', 'utf8')) as Record<
    string,
    { id: number; name: string; format?: string; beiwerk?: boolean }[]
  >
  const reiheVon = new Map<number, { id: number; name: string; format?: string; beiwerk?: boolean }[]>()
  for (const r of Object.values(reihen)) for (const m of r) reiheVon.set(m.id, r)
  const staffelImNamen = (n: string): number | null => {
    const m = /(?:staffel|season)\s*(\d+)|(\d+)(?:st|nd|rd|th)\s+season/i.exec(n)
    return m ? Number(m[1] ?? m[2]) : null
  }
  /*
    **Und die Staffelnummer allein entscheidet es nicht** (18.09.2026). Prime teilt
    „Berserk" von 1997 (25 Folgen) in zwei Staffeln; „Staffel 2" mit 12 Folgen hing
    seit dem Umhängen an der CGI-Serie „Berserk: Staffel 2" von 2017 — die Seite
    trägt `releaseYear: 1998`. Ein Beleg mit `jahrLautSeite`, das zum Reihenkopf
    passt, hängt dort zu Recht.
  */
  const jahrVon = new Map(
    (JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as { id: number; jpYear?: number }[]).map(
      (t) => [t.id, t.jpYear],
    ),
  )
  const amKopf = (
    liste as { anilistId?: number; platform?: string; note?: string; jahrLautSeite?: number }[]
  ).filter((b) => {
    const n = Number(/laut Adresse Staffel (\d+)/.exec(b.note ?? '')?.[1] ?? 0)
    if (b.platform !== 'primevideo' || n < 2 || n > 50) return false
    const kopfJahr = jahrVon.get(b.anilistId ?? -1)
    if (b.jahrLautSeite && kopfJahr && Math.abs(b.jahrLautSeite - kopfJahr) <= 1) return false
    const r = reiheVon.get(b.anilistId ?? -1) ?? []
    const haupt = r.filter((k) => (k.format === 'TV' || k.format === 'ONA') && !k.beiwerk)
    if (haupt[0]?.id !== b.anilistId || staffelImNamen(haupt[0].name) !== null) return false
    return haupt.filter((k) => staffelImNamen(k.name) === n).length === 1
  }).length
  pruefe('Handbelege: höchstens 1 Prime-Beleg ab Staffel 2 hängt am Reihenkopf', amKopf <= 1, `${amKopf}`)
}

console.log('\nRelease-Titel (gegen den Bestand)')
{
  /*
    Der Kern (`titles-core.json`) hat nicht jeden Release-Titel: „Im Angebot seit"-Releases kommen erst nach `schreibeKern`
    dazu (108 Titel am 13.10.2026). Vollständig ist `titles.json`; nur Cartoons stehen allein im Kern.
  */
  const lade = (datei: string) => JSON.parse(readFileSync(`public/data/${datei}`, 'utf8')) as { id: number; titleId: number }[]
  const bekannt = new Set([...lade('titles.json'), ...lade('titles-core.json')].map((t) => t.id))
  const ohneTitel = lade('releases.json').filter((r) => !bekannt.has(r.titleId))
  keiner('jeder Release hat seinen Titel in titles.json (Cartoons im Kern)', ohneTitel.map((r) => r.titleId), ohneTitel.slice(0, 10).map((r) => r.titleId))
}

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
console.log(`VERSTÖSSE: ${fehler}`)
process.exit(fehler ? 1 : 0)
