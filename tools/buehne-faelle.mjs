#!/usr/bin/env node
/**
 * Schneidet die Fälle der Bühne (`web/buehne/`) aus `public/data/` in eine kleine, eingefrorene Datei.
 *
 * Jeder Fall ist eine ganze Reihe samt Terminen, Meldungen, Handlung, Disc und Sprechern — in der Form, wie die
 * ausgelieferte Seite sie sieht (eigene Kennungen `ak`, über dieselbe Übersetzung wie der Bau). Bilder werden zu
 * Platzhaltern, damit die Bühne keine fremde Adresse abruft. Die Datei wird nur auf Aufruf neu geschrieben; „heute"
 * ist fest, so bleibt ein Fall dauerhaft derselbe, auch wenn der Bestand weiterläuft.
 *
 * Aufruf: node tools/buehne-faelle.mjs        (oder: npm run buehne:faelle)
 *         node tools/buehne-faelle.mjs --nur <slug>   rechnet nur diesen Fall neu, der Rest der Datei bleibt byteweise gleich
 *         (`--ziel <datei>` schreibt statt nach `web/buehne/faelle.json` in eine andere Datei, für Tests)
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ladeAkVon, uebersetzeDatei } from '../pipeline/lib/ausgabe-kennung.ts'
import { fuerAuslieferung } from '../pipeline/lib/handlung-ausliefern.ts'
import { namensIndex } from '../pipeline/bau/ohne-synchro-namen.ts'
import { markiereUnterreihen } from '../pipeline/bau/unterreihe.ts'
import yaml from 'js-yaml'
import { leseOptionen, uebernimmFall } from './buehne-faelle-nur.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const DATEN = resolve(WURZEL, 'public/data')
const ZIEL = resolve(WURZEL, 'web/buehne/faelle.json')

/** Fester Zeitpunkt der Bühne (UTC) — Sonntag, 11.10.2026: Tokyo Revengers Staffel 4 läuft, Folge 3 kommt am 16.10. */
const HEUTE = '2026-10-11T10:00:00Z'
const PLATZHALTER = 'https://platzhalter.invalid/cover/'
const PLATZHALTER_BILDER = 6

/**
 * AniList-Kennung des geöffneten Titels; die Reihe ergibt sich daraus (`franchiseId`). Die Reihen dürfen sich nicht
 * überschneiden: `kachel` und `ganz` zeigen alle Fälle zusammen als Bestand (`faelle.ts`).
 */
export const FAELLE = [
  { slug: 'tokyo-revengers', name: 'Tokyo Revengers (neue Staffel)', titel: 178083 },
  { slug: 'attack-on-titan', name: 'Attack on Titan (Staffeln, Filme, Specials)', titel: 110277 },
  { slug: 'one-piece', name: 'One Piece (lang laufend)', titel: 21 },
  { slug: '86', name: '86 (fertig)', titel: 131586 },
  { slug: 'hajime-no-ippo', name: 'Hajime no Ippo (ohne Synchro)', titel: 263 },
  { slug: 'cyberpunk-edgerunners', name: 'Cyberpunk: Edgerunners 2 (Netflix-Eigenproduktion)', titel: 195539 },
  { slug: 'chihiro', name: 'Chihiros Reise ins Zauberland (Film)', titel: 199 },
  { slug: 'golden-kamuy', name: 'Golden Kamuy (angekündigt, ohne Datum)', titel: 210073 },
  /* Disc-Fälle (Mockup `disc-bereich`, 27.10.2026): Termine samt aniSearch-Ausgaben, viele Editionen, genau eine Disc. */
  { slug: 'sakamoto-days', name: 'Sakamoto Days (Netflix, Disc-Termine seit und ab)', titel: 177709 },
  { slug: 'dan-da-dan', name: 'Dan Da Dan (Disc: Editionen, Gesamtausgabe kommend)', titel: 171018 },
  { slug: 'trigun-stampede', name: 'Trigun Stampede (genau eine Disc)', titel: 151040 },
  /* Synchro angekündigt, noch keine deutsche Folge (Streifen und Abzeichen auf der Kachel, F71). */
  { slug: 'black-clover-s2', name: 'Black Clover Staffel 2 (Synchro angekündigt)', titel: 195604 },
  /* Synchro angekündigt und ein Crunchyroll-Weg da: der Anbieter steht in der Nebenzeile und als Pille (Mockup synchro-angekuendigt-kasten). */
  { slug: 'vermilion-mask', name: 'The Vermilion Mask (Synchro angekündigt, Crunchyroll-Weg)', titel: 195571 },
  { slug: 'firefly-wedding', name: 'Firefly Wedding (Synchro angekündigt, Crunchyroll-Weg)', titel: 205909 },
  /* Synchro für die Serie belegt (MyDubList high), aber keine Folge geflaggt: Hinweis im Folgenbereich (Mockup panel-serienbeleg). */
  { slug: 'hamtaro', name: 'Hamtaro (Serienbeleg, keine Folgenflagge)', titel: 508 },
  /* TV-Termin auf ProSieben MAXX mit Joyn-Weg: die TV-Box und die Joyn-Pille nennen dieselbe Folge (Mockup `probe-tv-box`). */
  { slug: 'yaiba-joyn', name: 'YAIBA (ProSieben MAXX, danach auf Joyn)', titel: 177476 },
  /* Große Reihen (20.11.2026, für die echte Übersicht): Pokémon (66 gezeigte Teile; die Fälle pokemon-film, -concierge, -sammeltitel und detektiv-conan-film sind abgeleitet, `fall-optionen.ts`) und Gundam (52 Teile, nur 4 gezeigt: bleibt Spur). */
  { slug: 'pokemon-horizonte', name: 'Pokémon Horizonte (große Reihe)', titel: 158871 },
  /* Filmreihe mit Unterreihe (20.12.2026, Film-Reiter): Evangelion, die Rebuild-Filme zählen 1–4 für sich. */
  { slug: 'evangelion-filme', name: 'Evangelion (Filmreihe, Rebuild 1–4)', titel: 3785 },
  /* Serie und Filme gleichen Namens (Issue 7914): die Art muss im Panel sofort erkennbar sein. */
  { slug: 'irregular', name: 'The Irregular at Magic High School (Film, gleichnamige Serie)', titel: 21684 },
  { slug: 'gundam-hathaway', name: 'Mobile Suit Gundam Hathaway (52 Teile, 4 gezeigt)', titel: 105595 },
  /* Prime nur zum Kauf/zur Leihe neben Abo-Weg (Mockup `kalender-wuensche-bereiche`, 23.11.2026): Akira mit Joyn-Abo, Prime und YouTube zum Kauf. */
  { slug: 'akira', name: 'Akira (Film: Joyn im Abo, Prime und YouTube zum Kauf)', titel: 47 },
  /* Dieselbe Box einmal als aniSearch-Ausgabe, einmal als Termin ohne Artikelbezug (Mockup `disc-bereich-3`, 26.11.2026). */
  { slug: 'last-boss-queen', name: 'The Most Heretical Last Boss Queen (eine Box, zwei Quellen)', titel: 156040 },
  /* Disc-Varianten nur aus aniSearch (Steelcase, Platinum VIP), teils mit zwei Tagen je Format (Mockup `disc-kalender-anisearch`, 06.12.2026). */
  { slug: 'bocchi-the-rock', name: 'Bocchi the Rock! (Disc nur aus aniSearch, zwei Tage je Format)', titel: 130003 },
  /* Preisaktion des Akiba Pass Shops, 08.12.2026 bis 23:59 (Mockup `preisaktion`, 09.12.2026); die Aktion kommt aus `data/aktionen.yaml`, auch abgelaufen. */
  { slug: 'banana-fish', name: 'Banana Fish (Preisaktion Akiba Pass Shop)', titel: 100388 },
  /* „Demnächst“ nach Erscheinungsart (Mockup `demnaechst-lanes`, 23.12.2026): je Zeile ein Titel aus dem Bestand vom 23.12.2026. Diese Fälle stehen nicht in `alle`, sondern im eigenen Bestand `demnaechst-alle` (`EIGENE_BESTAENDE` in `web/buehne/faelle-bau.ts`). */
  { slug: 'bride-barrier-master', name: 'Bride of the Barrier Master (Demnächst: Stream, einzige Karte)', titel: 197619 },
  { slug: 'witch-holy-night', name: 'Witch on the Holy Night (Demnächst: Kino)', titel: 143103 },
  { slug: 'digimon-tri-tv', name: 'Digimon Adventure tri. Chapter 4 (Demnächst: Fernsehen)', titel: 97734 },
  { slug: 'inazuma-eleven-film', name: 'Inazuma Eleven: The Movie (Demnächst: Disc, langer Titel)', titel: 9032 },
  /* Zwei Erscheinungsarten an einem Titel: Kino am 15.10., Disc am 18.12.2026 (am selben Tag gibt es im Bestand keinen Fall unter „Demnächst“). */
  { slug: 'a-new-dawn', name: 'A New Dawn (Demnächst: erst Kino, dann Disc)', titel: 177132 },
]

/**
 * Fernsehtag, Freitag 16.10.2026: die Reihen, die an diesem Tag im Fernsehen und im Streaming stehen (Mockup
 * `relative-uhrzeit`). One Piece (18:25/18:50) und Tokyo Revengers (19:00, geschätzt) sind schon Fälle oben. Ein Fall ist genau
 * eine Reihe, daher einer je Reihe; zusammen mit den übrigen zeigt der Bestand (`alle`) die ganze Woche um den Tag.
 */
export const FERNSEHTAG = [
  { slug: 'fernsehtag-yashahime', name: 'Yashahime (TV 16:45)', titel: 118399 },
  { slug: 'fernsehtag-dragon-ball', name: 'Dragon Ball (TV 17:10 und 17:35)', titel: 223 },
  { slug: 'fernsehtag-detektiv-conan', name: 'Detektiv Conan (TV 17:55)', titel: 235 },
  { slug: 'fernsehtag-slime', name: 'Slime Staffel 4 (Crunchyroll 17:00)', titel: 182205 },
  { slug: 'fernsehtag-jojo', name: 'JoJo Steel Ball Run (Netflix, geschätzt)', titel: 190327 },
  { slug: 'fernsehtag-avatar', name: 'Avatar: Die sieben Häfen (Paramount+, ohne Uhrzeit)', titel: -284833 },
]

const lies = (name) => JSON.parse(readFileSync(resolve(DATEN, name), 'utf8'))
const liesWennDa = (name, rueckfall) => (existsSync(resolve(DATEN, name)) ? lies(name) : rueckfall)
const gruppe = (id) => id % 32
/** Alle Preisaktionen der Handdatei, auch abgelaufene (die Bühne stellt die Uhr zurück); geprüft wird die Datei im Bau (`aktionenLaden`). */
const AKTIONEN = resolve(WURZEL, 'data/aktionen.yaml')
const aktionenAusHanddatei = () => (existsSync(AKTIONEN) ? (yaml.load(readFileSync(AKTIONEN, 'utf8'))?.eintraege ?? []) : [])

/** Bilder werden zu einem von sechs Platzhaltern (Dateien in `web/buehne/public/cover/`), stabil je Kennung; der Trailer entfällt (die Einbettung wäre ein fremder Abruf). */
function ohneBilder(daten) {
  const platzhalter = (id) => `${PLATZHALTER}${Math.abs(id) % PLATZHALTER_BILDER}.svg`
  const eintrag = ({ trailer: _trailer, ...t }, id) => ({
    ...t,
    ...(t.coverImage && { coverImage: platzhalter(id) }),
    ...(t.bannerImage && { bannerImage: platzhalter(id) }),
    ...(t.cover && { cover: platzhalter(id) }),
  })
  return Array.isArray(daten) ? daten.map((t) => eintrag(t, t.id ?? t.titelId)) : daten
}

function reiheVon(titelId) {
  const eigener = [...lies('titles.json'), ...liesWennDa('ohne-synchro.json', [])].find((t) => t.id === titelId)
  /* Ein Termin ohne Titel im Katalog trägt eine negative Kennung (Avatar bei Paramount+): Er ist seine eigene Reihe. */
  if (!eigener && titelId >= 0) throw new Error(`Titel ${titelId} fehlt in titles.json und ohne-synchro.json`)
  const wurzel = eigener?.franchiseId ?? eigener?.id ?? titelId
  const gehoert = (t) => (t.franchiseId ?? t.id) === wurzel
  return { wurzel, gehoert }
}

function schneide(fall, ak) {
  const { wurzel, gehoert } = reiheVon(fall.titel)
  const kern = lies('titles-core.json').filter(gehoert)
  const alle = lies('titles.json').filter(gehoert)
  const ohneSynchro = liesWennDa('ohne-synchro.json', []).filter(gehoert)
  const ids = new Set([...kern, ...alle, ...ohneSynchro].map((t) => t.id))
  if (fall.titel < 0) ids.add(fall.titel)
  const roh = {
    'titles-core.json': ohneBilder(kern),
    'titles.json': ohneBilder(alle),
    'ohne-synchro.json': ohneBilder(ohneSynchro),
    'ohne-synchro-namen.json': namensIndex(ohneSynchro),
    'releases.json': lies('releases.json').filter((r) => ids.has(r.titleId)),
    'events.json': lies('events.json').filter((e) => ids.has(e.titleId)),
    'meldungen.json': liesWennDa('meldungen.json', []).filter((m) => ids.has(m.titleId)),
    /* Die Handliste der Unterreihen gilt auch vor dem nächsten Bau (Evangelion Rebuild = Film 1–4): derselbe Schritt wie im Bau. */
    'franchises.json': markiereUnterreihen({ [wurzel]: ohneBilder(lies('franchises.json')[wurzel] ?? []) }),
    'news.json': ohneBilder(lies('news.json').filter((n) => ids.has(n.titelId))),
    'synonyme.json': Object.fromEntries(Object.entries(lies('synonyme.json')).filter(([id]) => ids.has(Number(id)))),
    // Die App fragt cartoons.json ab; der Katalog hat noch keinen Cartoon-Fall.
    'cartoons.json': [],
  }
  /* Nur Fälle mit Aktion tragen die Datei (die übrigen bleiben byteweise gleich); die Seite fragt sie ab, ohne Datei gibt es keine Aktion. */
  const aktionen = aktionenAusHanddatei().filter((a) => a.titleIds.some((id) => ids.has(id)))
  if (aktionen.length) roh['aktionen.json'] = aktionen
  const fertig = Object.fromEntries(Object.entries(roh).map(([name, daten]) => [name, uebersetzeDatei(name, daten, ak)]))
  return { ...fertig, ...folgenVerzeichnis(ids, ak), ...teildateien(ids, ak) }
}

/** `folgen/index.json` (welche Titel eine Folgenliste haben) und `folgen/zaehlung.json`, auf die Titel des Falls verkleinert. */
function folgenVerzeichnis(ids, ak) {
  const mit = liesWennDa('folgen/index.json', []).filter((id) => ids.has(id))
  const zaehlung = liesWennDa('folgen/zaehlung.json', {})
  const eigene = Object.fromEntries(Object.entries(zaehlung).filter(([id]) => ids.has(Number(id))))
  return {
    'folgen/index.json': uebersetzeDatei('folgen/index.json', mit, ak),
    'folgen/zaehlung.json': uebersetzeDatei('folgen/zaehlung.json', eigene, ak),
  }
}

/** Das Großplakat `cg` (TMDB) fällt weg: Es würde beim Überfahren des Covers eine fremde Adresse laden. */
function ohneGrossbild({ cg: _cg, ...rest }) {
  return rest
}

/** Handlung, Disc, Sprecher und Folgenlisten nach `ak` — die Bühne setzt daraus `synopses/<n>.json` usw. wieder zusammen. */
function teildateien(ids, ak) {
  const synopsen = {}
  const disc = {}
  const sprecher = {}
  const folgen = {}
  for (const id of ids) {
    const s = liesWennDa(`synopses/${gruppe(id)}.json`, {})[id]
    if (s) synopsen[ak(id)] = ohneGrossbild(fuerAuslieferung(s))
    const d = liesWennDa(`disc/${gruppe(id)}.json`, {})[id]
    if (d) disc[ak(id)] = d
    const v = liesWennDa(`voices/${id}.json`, undefined)
    if (v) sprecher[ak(id)] = { ...v, ...(typeof v.titleId === 'number' && { titleId: ak(v.titleId) }) }
    const l = liesWennDa(`folgen/${id}.json`, undefined)
    if (l) folgen[ak(id)] = l
  }
  return { synopsen, disc, sprecher, folgen }
}

/** Zwei Fälle mit demselben Titel würden im Gesamtbestand doppelt stehen. */
function pruefeKeineUeberschneidung(faelle) {
  const gesehen = new Map()
  for (const [slug, f] of Object.entries(faelle)) {
    for (const t of [...f['titles.json'], ...f['ohne-synchro.json']]) {
      if (gesehen.has(t.id) && gesehen.get(t.id) !== slug) throw new Error(`Titel ${t.id} steht in ${gesehen.get(t.id)} und ${slug}`)
      gesehen.set(t.id, slug)
    }
  }
}

function schneideFall(fall, akVon) {
  return { name: fall.name, titleId: akVon(fall.titel), ...schneide(fall, akVon) }
}

/** Ohne Option: alles neu. Mit `--nur <slug>`: nur dieser Fall, der Rest der Datei bleibt, wie er ist. */
function baueAusgabe(nur, ziel, akVon) {
  const alleFaelle = [...FAELLE, ...FERNSEHTAG]
  if (!nur) {
    const faelle = Object.fromEntries(alleFaelle.map((fall) => [fall.slug, schneideFall(fall, akVon)]))
    return { heute: HEUTE, meta: lies('meta.json'), faelle }
  }
  const fall = alleFaelle.find((f) => f.slug === nur)
  if (!fall) throw new Error(`Unbekannter Fall ${nur}; bekannt: ${alleFaelle.map((f) => f.slug).join(', ')}`)
  if (!existsSync(ziel)) throw new Error(`--nur braucht eine vorhandene faelle.json, ${ziel} fehlt (erst ohne Option erzeugen)`)
  return uebernimmFall(JSON.parse(readFileSync(ziel, 'utf8')), nur, schneideFall(fall, akVon))
}

function main() {
  const { nur, ziel = ZIEL } = leseOptionen(process.argv.slice(2))
  const { akVon } = ladeAkVon(resolve(WURZEL, 'data/kennungen.json'))
  const ausgabe = baueAusgabe(nur, ziel, akVon)
  pruefeKeineUeberschneidung(ausgabe.faelle)
  writeFileSync(ziel, `${JSON.stringify(ausgabe)}\n`)
  for (const [slug, f] of Object.entries(ausgabe.faelle)) {
    if (!nur || slug === nur) console.log(`${slug}: ${f['titles.json'].length} Titel, ${f['releases.json'].length} Releases, ${f['events.json'].length} Termine`)
  }
  console.log(`${ziel}: ${Math.round(readFileSync(ziel).length / 1024)} KB`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main()
  } catch (fehler) {
    console.error(fehler.message)
    process.exitCode = 1
  }
}
