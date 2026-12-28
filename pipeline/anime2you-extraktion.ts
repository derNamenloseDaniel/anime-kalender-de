/**
 * **Anime2You automatisch vollständig lesen, Stufe P2: Claude wertet neue Artikel aus** (Termine, Anbieter, Sprachfassung, Sender).
 *
 * Drei Aufrufe, alle aus `claude-anime2you-extraktion.yml`:
 *
 * - `--auswahl --verzeichnis <ordner>`: holt die Gesamt-Feeds, wählt die noch nicht gelesenen Artikel mit Deutschland-Bezug, legt je Artikel
 *   `artikel/<id>.txt` an (Claude legt `ergebnis/<id>.json` neu an) und meldet `anzahl=<n>`. Bei null startet kein Claude. Artikel nur aus Disc-Tabellen
 *   beantwortet der Leser selbst (`lib/anime2you-weiche.ts`) und meldet sie als `regel=<n>`.
 * - `--uebernehmen --verzeichnis <ordner>`: prüft jede Antwort gegen den Artikeltext (`lib/anime2you-vorschlag.ts`), hängt die bestandenen
 *   Vorschläge an `data/proposals/anime2you-extraktion.json` und schreibt `zusammenfassung.md` für den Pull Request.
 *
 * - `--belege --verzeichnis <ordner>`: trägt aus den Vorschlägen der letzten Tage die eindeutigen Synchro-Aussagen als Handbeleg in
 *   `data/dub-confirmed.yaml` ein (`lib/synchro-beleg-abgabe.ts`), jede deutsche Ankündigung ohne Tag in `data/synchro-ankuendigungen.yaml`
 *   (`lib/synchro-ankuendigung-abgabe.ts`), und meldet `anzahl=<n>`; läuft bei jedem Lauf, auch ohne neuen Artikel.
 *   `--heute JJJJ-MM-TT` setzt den Tag fest (nur für Tests).
 *
 * Claude darf nur Dateien in `ergebnis/` schreiben. Die Quelle eines Vorschlags setzt dieses Skript aus der Artikelkennung – nie das Modell.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseFeed } from './lib/feed.ts'
import { log, readJson, ROOT, sleep, warn, writeJson } from './lib/util.ts'
import { addDays, todayIso } from '../shared/time.ts'
import { artikelText, lohntLesung, neueKandidaten, rubrikenAusHtml, type Kandidat } from './lib/anime2you-artikel.ts'
import { mitPrimeKanal, offenePrimeKanaele, primeKanaeleImArtikel } from './lib/anime2you-prime-kanal.ts'
import { discLinksImArtikel, mitDiscKauf } from './lib/anime2you-disc-kauf.ts'
import { discVerlageImArtikel, merkeDiscVerlage } from './lib/anime2you-disc-verlag.ts'
import { beschreibe, pruefeVorschlag, sauber } from './lib/anime2you-vorschlag.ts'
import { aktionsSignal } from './lib/anime2you-aktion.ts'
import { ergaenzeBestand, mitWiderspruechen, type Bestand, type GelesenerArtikel, type GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { zusammenfassung, type OhneVorschlag, type Verworfen } from './lib/anime2you-bericht.ts'
import { belegBericht, gibSynchroBelegeAb, ladeKatalog, type AbgabeErgebnis } from './lib/synchro-beleg-abgabe.ts'
import { leserFuerAbgabe, leserScharf, type LeserEintrag } from './lib/anime2you-leser.ts'
import { leserAntwort } from './lib/anime2you-weiche.ts'
import { gibSynchroAnkuendigungenAb, ohneTagBericht } from './lib/synchro-ankuendigung-abgabe.ts'
import { belegFlaute } from './lib/synchro-beleg-flaute.ts'

const DATEI = 'data/proposals/anime2you-extraktion.json'
const UA = 'Mozilla/5.0 (compatible; anime-kalender.de/1.0; +https://anime-kalender.de)'
/** Der Gesamt-Feed führt rund zehn Artikel am Tag; zwei Seiten (50) fangen auch einen verpassten Lauf auf. */
const FEED_SEITEN = 2
/** Höchstens so viele Seiten holt ein Lauf, höchstens so viele gehen an Claude (Kosten, Züge im Abo). */
const HOECHSTENS_ABRUFE = 30
const HOECHSTENS_LESUNGEN = 20
const HOECHSTENS_JE_ARTIKEL = 15
/** So lange nach der Veröffentlichung wird ein Vorschlag noch auf einen Auto-Beleg geprüft: der Weg des Titels kommt oft erst mit dem nächsten Bestandsbau. */
const BELEG_FENSTER_TAGE = 7

interface Auswahl {
  kandidaten: Kandidat[]
  /** Der Regel überlassen (`leserAntwort`): ihre Antwortdatei liegt schon in `ergebnis/`, Claude liest sie nicht. */
  regel?: Kandidat[]
  uebersprungen: { id: string; titel: string; grund: string }[]
}

async function hole(url: string): Promise<string | undefined> {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA } })
    if (res.ok) return await res.text()
    warn(`${url}: HTTP ${res.status}`)
  } catch (err) {
    warn(`${url}: ${(err as Error).message}`)
  }
  return undefined
}

async function feedArtikel(): Promise<ReturnType<typeof parseFeed>> {
  const alle: ReturnType<typeof parseFeed> = []
  for (let seite = 1; seite <= FEED_SEITEN; seite++) {
    const xml = await hole(`https://www.anime2you.de/feed/${seite > 1 ? `?paged=${seite}` : ''}`)
    if (xml) alle.push(...parseFeed(xml))
    await sleep(1200)
  }
  return alle
}

async function auswahl(ordner: string): Promise<void> {
  const bestand = readJson<Bestand>(DATEI, { gelesen: {}, vorschlaege: [] })
  const feed = await feedArtikel()
  if (!feed.length) throw new Error('Kein Artikel im Feed – Aufbau geändert oder Seite nicht erreichbar')
  const kandidaten = neueKandidaten(feed, new Set(Object.keys(bestand.gelesen)), HOECHSTENS_ABRUFE)
  const regel: Kandidat[] = []
  const aus: Auswahl = { kandidaten: [], regel, uebersprungen: [] }
  mkdirSync(resolve(ordner, 'artikel'), { recursive: true })
  mkdirSync(resolve(ordner, 'ergebnis'), { recursive: true })
  for (const k of kandidaten) {
    if (aus.kandidaten.length >= HOECHSTENS_LESUNGEN) break
    const html = await hole(k.url)
    await sleep(1500)
    const text = html ? artikelText(html) : ''
    if (!text) {
      warn(`Artikel ${k.id}: kein Text gelesen – morgen erneut`)
      continue
    }
    if (!lohntLesung(k.titel, text)) {
      aus.uebersprungen.push({ id: k.id, titel: k.titel, grund: 'kein Deutschland-Bezug' })
      continue
    }
    writeFileSync(resolve(ordner, 'artikel', `${k.id}.txt`), `${k.titel}\nVeröffentlicht: ${k.veroeffentlicht}\n\n${text}\n`, 'utf8')
    const antwort = leserAntwort({ ...k, html: html! }, leserScharf())
    /* Die Links stehen nur im HTML, nicht im Artikeltext: hier gelesen, beim Übernehmen an die Prime-Vorschläge gehängt. */
    const primeKanaele = primeKanaeleImArtikel(html!)
    if (primeKanaele.length) k.primeKanaele = primeKanaele
    k.discLinks = discLinksImArtikel(html!)
    k.discVerlage = discVerlageImArtikel(html!)
    if ('grund' in antwort) {
      aus.kandidaten.push({ ...k, rubriken: rubrikenAusHtml(html!) })
      continue
    }
    writeFileSync(resolve(ordner, 'ergebnis', `${k.id}.json`), JSON.stringify({ gelesen: true, vorschlaege: antwort.vorschlaege }, null, 2), 'utf8')
    regel.push(k)
  }
  writeFileSync(resolve(ordner, 'auswahl.json'), JSON.stringify(aus, null, 2), 'utf8')
  log(`${aus.kandidaten.length} Artikel für Claude, ${regel.length} liest der Leser selbst, ${aus.uebersprungen.length} übersprungen (von ${kandidaten.length} neuen)`)
  for (const k of aus.kandidaten) log(`  · ${k.id} ${k.veroeffentlicht} ${k.titel}`)
  for (const k of regel) log(`  · Leser: ${k.id} ${k.veroeffentlicht} ${k.titel}`)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `anzahl=${aus.kandidaten.length}\nregel=${regel.length}\n`)
}

interface Antwort {
  gelesen?: unknown
  vorschlaege?: unknown
  grund?: unknown
}

/** Eine Antwortdatei lesen; undefined, wenn sie fehlt, kaputt ist oder Claude den Artikel nicht als gelesen gemeldet hat. `grund` nur bei 0 Vorschlägen. */
function leseAntwort(pfad: string, hoechstens = HOECHSTENS_JE_ARTIKEL): { vorschlaege: unknown[]; grund?: string } | undefined {
  if (!existsSync(pfad)) return undefined
  try {
    const a = JSON.parse(readFileSync(pfad, 'utf8')) as Antwort
    if (a.gelesen !== true || !Array.isArray(a.vorschlaege)) return undefined
    const grund = a.vorschlaege.length ? undefined : (sauber(a.grund, 80) ?? undefined)
    return { vorschlaege: a.vorschlaege.slice(0, hoechstens), ...(grund ? { grund } : {}) }
  } catch {
    return undefined
  }
}

function uebernehmen(ordner: string): void {
  const heute = todayIso()
  const bestand = readJson<Bestand>(DATEI, { gelesen: {}, vorschlaege: [] })
  const plan = JSON.parse(readFileSync(resolve(ordner, 'auswahl.json'), 'utf8')) as Auswahl
  const gelesen: Record<string, GelesenerArtikel> = {}
  const neu: GespeicherterVorschlag[] = []
  const verworfen: Verworfen[] = []
  const ungelesen: string[] = []
  const ohneVorschlag: OhneVorschlag[] = []
  for (const u of plan.uebersprungen) gelesen[u.id] = { am: heute, vorschlaege: 0, uebersprungen: u.grund }
  const regelIds = new Set((plan.regel ?? []).map((k) => k.id))
  for (const k of [...plan.kandidaten, ...(plan.regel ?? [])]) {
    const vomLeser = regelIds.has(k.id)
    /* Die Grenze je Artikel schützt vor einem entgleisten Modell; eine Tabelle darf länger sein. */
    const gelesenAntwort = leseAntwort(resolve(ordner, 'ergebnis', `${k.id}.json`), vomLeser ? Infinity : undefined)
    if (!gelesenAntwort) {
      ungelesen.push(k.id)
      continue
    }
    const { vorschlaege: antwort, grund } = gelesenAntwort
    const text = readFileSync(resolve(ordner, 'artikel', `${k.id}.txt`), 'utf8')
    if (!antwort.length) ohneVorschlag.push({ artikelId: k.id, titel: k.titel, grund, signal: aktionsSignal(text) })
    const abArtikel = neu.length
    for (const roh of antwort) {
      const geprueft = pruefeVorschlag(roh, { text, titel: k.titel, veroeffentlicht: k.veroeffentlicht })
      if ('grund' in geprueft) verworfen.push({ artikelId: k.id, titel: k.titel, vorschlag: beschreibe(roh), grund: geprueft.grund })
      else neu.push({ ...geprueft.ok, artikelId: k.id, artikel: k.titel, quelle: k.url, veroeffentlicht: k.veroeffentlicht, gelesenAm: heute, ...(vomLeser ? { leser: true as const } : {}) })
    }
    neu.push(...mitDiscKauf(neu.splice(abArtikel), k.discLinks).map((v) => mitPrimeKanal(v, k.primeKanaele ?? [])))
    for (const offen of offenePrimeKanaele(k.primeKanaele ?? [], neu.slice(abArtikel))) warn(`Artikel ${k.id}: Prime-Kanal-Link ohne Kanal am Termin – ${offen}`)
    gelesen[k.id] = { am: heute, vorschlaege: antwort.length, ...(vomLeser ? { durch: 'regel' as const } : {}), ...(grund ? { grund } : {}) }
  }
  merkeDiscVerlage([...plan.kandidaten, ...(plan.regel ?? [])], neu, heute)
  const neuer = ergaenzeBestand(bestand, neu, gelesen, heute)
  writeJson(DATEI, { ...neuer, vorschlaege: mitWiderspruechen(neuer.vorschlaege) }, true)
  const md = zusammenfassung({ neu, verworfen, ungelesen, ohneVorschlag, uebersprungen: plan.uebersprungen.length, regel: [...regelIds].filter((id) => !ungelesen.includes(id)) }, heute)
  writeFileSync(resolve(ordner, 'zusammenfassung.md'), md, 'utf8')
  log(md)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${md}\n`)
  if (plan.kandidaten.length && ungelesen.length === plan.kandidaten.length) throw new Error('Claude hat keinen einzigen Artikel als gelesen gemeldet')
}

/** Bei jedem Lauf, auch ohne neuen Artikel: Synchro-Aussagen der letzten Tage, deren Weg inzwischen im Katalog steht, werden Handbeleg (`lib/synchro-beleg-auswahl.ts`). */
function belegeAbgeben(ordner: string, heute: string): void {
  const bestand = readJson<Bestand>(DATEI, { gelesen: {}, vorschlaege: [] })
  const frisch = addDays(heute, -BELEG_FENSTER_TAGE)
  const katalogDateien = [resolve(ROOT, 'public/data/titles.json'), resolve(ROOT, 'public/data/ohne-synchro.json')]
  const erg = gibSynchroBelegeAb({
    vorschlaege: bestand.vorschlaege.filter((v) => v.veroeffentlicht >= frisch),
    belegDatei: resolve(ROOT, 'data/dub-confirmed.yaml'),
    katalogDateien,
    heute,
    log,
    warn,
    leser: leserFuerAbgabe(readJson<{ aussagen?: LeserEintrag[] }>('data/proposals/aussagen.json', {}), frisch),
  })
  /* Alle Vorschläge, nicht nur die frischen: die Datei merkt sich jeden schon geführten, ein später Lauf holt nichts doppelt. */
  const ohneTag = gibSynchroAnkuendigungenAb({ vorschlaege: bestand.vorschlaege, wurzel: ROOT, katalog: ladeKatalog(katalogDateien) })
  mkdirSync(ordner, { recursive: true })
  writeFileSync(resolve(ordner, 'belege.md'), belegBericht(erg, heute) + ohneTagBericht(ohneTag), 'utf8')
  const anzahl = erg.belege.length + ohneTag.neu.length + ohneTag.verworfen.length
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `anzahl=${anzahl}\n`)
  meldeFlaute(erg, ordner)
}

/** Warnung im Lauf-Log; `flaute.txt` und Ausgabe `flaute=1` haben noch keinen Leser (Workflow-Schritt als Vorschlag im PR). Ohne Flaute geschieht nichts. */
function meldeFlaute(erg: AbgabeErgebnis, ordner: string): void {
  const text = belegFlaute(erg)
  if (!text) return
  console.log(`::warning::${text}`)
  writeFileSync(resolve(ordner, 'flaute.txt'), text, 'utf8')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'flaute=1\n')
}

const args = process.argv.slice(2)
const ordner = /--verzeichnis[= ](\S+)/.exec(args.join(' '))?.[1]
if (!ordner || !(args.includes('--auswahl') || args.includes('--uebernehmen') || args.includes('--belege'))) {
  console.error('Aufruf: anime2you-extraktion.ts --auswahl|--uebernehmen|--belege --verzeichnis <ordner>')
  process.exit(1)
}
try {
  if (args.includes('--auswahl')) await auswahl(ordner)
  else if (args.includes('--belege')) belegeAbgeben(ordner, /--heute[= ](\d{4}-\d{2}-\d{2})/.exec(args.join(' '))?.[1] ?? todayIso())
  else uebernehmen(ordner)
} catch (err) {
  console.error(err)
  process.exit(1)
}
