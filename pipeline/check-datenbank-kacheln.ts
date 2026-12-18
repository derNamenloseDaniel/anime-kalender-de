/**
 * Zusicherungen zur Kachel-Datei der Datenbank (`shared/datenbank-kacheln.ts`, Datei `datenbank-kacheln.json`, Bau-Phase
 * `13-14-datenbank-kacheln.ts`): dieselben Titel in derselben Reihenfolge wie `titles.json`, nur die Felder weniger, die weder Liste noch Filter
 * noch Suche der Datenbank lesen; Übersetzung auf eigene Kennungen; Verdrahtung im Bau. Fixtures: gleiche Form wie eine Zeile aus `titles.json`
 * (Titel „MONSTER“, Kennung 19). Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-datenbank-kacheln.ts`.
 */
import { readFileSync } from 'node:fs'
import type { Title } from '../shared/types.ts'
import { DB_KACHEL_DATEI, DB_TITEL_OHNE, baueDatenbankKacheln, pruefeDatenbankKacheln } from '../shared/datenbank-kacheln.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const roh = (text: string) => JSON.parse(text) as Title
/* Eine Zeile aus titles.json (Kennung 19), um die Felder erweitert, die die Abzugsliste nennt. */
const monster = roh(`{
  "id": 19, "slug": "monster-19", "titleRomaji": "MONSTER", "titleEn": "Monster", "titleNative": "MONSTER", "titleDe": "Monster",
  "format": "TV", "episodes": 74, "jpYear": 2004, "jpSeason": "SPRING", "jpEnd": "2005-09-28", "genres": ["Drama", "Horror"],
  "keywords": ["Detektiv"], "coverImage": "https://image.tmdb.org/t/p/w500/x.jpg", "bannerImage": "https://example.invalid/banner.jpg",
  "bannerVon": 19, "trailer": {"site": "youtube", "id": "abc"}, "anisearchId": 1, "annId": 2, "malId": 3, "runtimeMin": 24,
  "scoreQuelle": "anilist", "genreQuelle": "anilist", "angebotSeit": "2026-01-01", "ausgabenOhneDe": [{"publisher": "x"}],
  "entfernteStreams": [{"platform": "netflix"}], "studios": ["MADHOUSE"], "dubConfidence": "very-high", "franchiseId": 19, "fsk": 16,
  "score": 83, "hasVoices": true, "tr": 12093,
  "streams": [
    {"platform": "netflix", "dub": true, "zugang": "abo", "url": "https://example.invalid/n", "dubBeleg": "hand@2026-08-26", "herkunft": "tmdb", "sharedWith": [1]},
    {"platform": "toggo", "dub": true, "zugang": "kostenlos", "url": "https://example.invalid/t", "fenster": {"von": "a"}, "toggo": {"x": 1}}
  ],
  "watchLinks": [{"name": "aniSearch", "kind": "buy", "zugang": "kauf", "url": "https://example.invalid/w", "ueberTmdb": true}],
  "deErstausgabe": {"von": "2023-01-01", "bis": "2023-02-01", "publisher": "KSM Anime", "synchro": true}
}`)
const ohneSynchro = roh('{"id": 7, "slug": "x-7", "titleRomaji": "X", "os": true, "genres": [], "streams": [], "trailer": {"site": "youtube", "id": "z"}}')
const neuesFeld = roh('{"id": 5, "slug": "y-5", "titleRomaji": "Y", "streams": [], "neuesFeld": {"a": 1}}')
const voll = [monster, ohneSynchro, neuesFeld]
const vorher = JSON.stringify(voll)
const kacheln = baueDatenbankKacheln(voll)
const k0 = kacheln[0] as unknown as Record<string, unknown>

console.log('\nKachel-Datei der Datenbank: Titel und Reihenfolge')
pruefe('derselbe Dateiname wie in der App', DB_KACHEL_DATEI === 'datenbank-kacheln')
pruefe('jeder Titel in derselben Reihenfolge, auch ohne Synchro', kacheln.map((t) => t.id).join() === '19,7,5', kacheln.map((t) => t.id))
pruefe('die Eingabe bleibt unverändert', JSON.stringify(voll) === vorher)
pruefe('ein leeres Ergebnis bleibt eine leere Liste', baueDatenbankKacheln([]).length === 0)

console.log('\nKachel-Datei der Datenbank: Felder')
pruefe('die Abzugsliste nennt genau die zwölf Felder, die Liste, Filter und Suche nie lesen', DB_TITEL_OHNE.length === 12, DB_TITEL_OHNE)
pruefe('jedes Feld der Abzugsliste fällt weg', DB_TITEL_OHNE.every((f) => !(f in k0)), Object.keys(k0))
const bleibt = ['id', 'slug', 'titleRomaji', 'titleEn', 'titleNative', 'titleDe', 'format', 'episodes', 'jpYear', 'jpSeason', 'jpEnd', 'genres', 'keywords', 'coverImage', 'studios', 'dubConfidence', 'franchiseId', 'fsk', 'score', 'hasVoices', 'tr', 'deErstausgabe']
pruefe('Namen, Cover, Jahr, Reihe, Rang, Genres, Schlagwörter, FSK und Erstausgabe bleiben gleich', bleibt.every((f) => JSON.stringify(k0[f]) === JSON.stringify((monster as unknown as Record<string, unknown>)[f])), bleibt.filter((f) => JSON.stringify(k0[f]) !== JSON.stringify((monster as unknown as Record<string, unknown>)[f])))
pruefe('ein neues Feld im Datensatz kommt von selbst mit (Abzugsliste, keine Positivliste)', JSON.stringify((kacheln[2] as unknown as Record<string, unknown>).neuesFeld) === '{"a":1}', kacheln[2])
const streams = k0.streams as Record<string, unknown>[]
pruefe('ein Stream behält Anbieter, Ton, Zugang und Beleg, verliert Adresse und Herkunft', streams[0]!.platform === 'netflix' && streams[0]!.dub === true && streams[0]!.zugang === 'abo' && streams[0]!.dubBeleg === 'hand@2026-08-26' && !('url' in streams[0]!) && !('herkunft' in streams[0]!) && !('sharedWith' in streams[0]!), streams[0])
pruefe('ein kostenloser Stream bleibt unverändert (der Filter „kostenlos“ liest Adresse und Toggo-Fenster)', JSON.stringify(streams[1]) === JSON.stringify((monster.streams as unknown[])[1]), streams[1])
const weg = (k0.watchLinks as Record<string, unknown>[])[0]!
pruefe('ein Kaufweg behält Namen, Art und Zugang, verliert Adresse', weg.name === 'aniSearch' && weg.kind === 'buy' && weg.zugang === 'kauf' && !('url' in weg) && !('ueberTmdb' in weg), weg)
pruefe('ein Titel ohne Wege bekommt keine erfundenen', !('watchLinks' in (kacheln[2] as unknown as Record<string, unknown>)) && (kacheln[2]!.streams ?? []).length === 0, kacheln[2])

console.log('\nKachel-Datei der Datenbank: Prüfung gegen titles.json')
pruefe('die echte Kachel-Datei besteht die Prüfung', pruefeDatenbankKacheln(kacheln, voll).length === 0, pruefeDatenbankKacheln(kacheln, voll))
pruefe('ein fehlender Titel fällt auf', pruefeDatenbankKacheln(kacheln.slice(0, 2), voll).length > 0)
pruefe('vertauschte Reihenfolge fällt auf', pruefeDatenbankKacheln([kacheln[1]!, kacheln[0]!, kacheln[2]!], voll).length > 0)
const ohneGenres = kacheln.map((t) => ({ ...t }))
delete (ohneGenres[0] as unknown as Record<string, unknown>).genres
pruefe('ein Feld, das nicht auf der Abzugsliste steht, darf nicht fehlen', pruefeDatenbankKacheln(ohneGenres, voll).some((f) => f.includes('genres')), pruefeDatenbankKacheln(ohneGenres, voll))
pruefe('ein geänderter Wert fällt auf', pruefeDatenbankKacheln(kacheln.map((t, i) => (i === 0 ? { ...t, score: 1 } : t)), voll).length > 0)
pruefe('ein Feld, das in titles.json nicht steht, fällt auf', pruefeDatenbankKacheln(kacheln.map((t, i) => (i === 0 ? ({ ...t, erfunden: 1 } as Title) : t)), voll).length > 0)
pruefe('ein verlorener Stream fällt auf', pruefeDatenbankKacheln(kacheln.map((t, i) => (i === 0 ? { ...t, streams: t.streams.slice(1) } : t)), voll).length > 0)

console.log('\nKachel-Datei der Datenbank: Kennungen der Ausgabe')
const ak = (n: number) => n + 1000
const aus = uebersetzeDatei('datenbank-kacheln.json', kacheln, ak) as { id: number; slug: string; franchiseId?: number; al: number }[]
pruefe('Kennung, Reihenkennung und Adresse auf ak, al bleibt die AniList-Kennung', aus[0]!.id === 1019 && aus[0]!.franchiseId === 1019 && aus[0]!.slug === '1019' && aus[0]!.al === 19, aus[0])

console.log('\nKachel-Datei der Datenbank: Verdrahtung im Bau')
{
  const quelltext = readFileSync(new URL('./build.ts', import.meta.url), 'utf8')
  const aufrufe = unbedingteAufrufe(quelltext, 'liefereAus').map((a) => a.name)
  const kachel = aufrufe.indexOf('schreibeDatenbankKacheln')
  pruefe('liefereAus() ruft schreibeDatenbankKacheln unbedingt auf', kachel >= 0, aufrufe)
  pruefe('und zwar nach den Schreibern von titles.json (Empfehlung, Mängel, ohne Weg)', kachel > aufrufe.indexOf('schreibeOhneWeg') && aufrufe.indexOf('schreibeOhneWeg') > aufrufe.indexOf('schreibeEmpfehlung'), aufrufe)
  const schritt = readFileSync(new URL('./bau/13-14-datenbank-kacheln.ts', import.meta.url), 'utf8')
  const aufrufeSchritt = unbedingteAufrufe(schritt, 'schreibeDatenbankKacheln')
  const inner = aufrufeSchritt.map((a) => a.name)
  const pruefAufruf = aufrufeSchritt.find((a) => a.name === 'brichAbBeiWiderspruch')
  const schreibAufruf = aufrufeSchritt.find((a) => a.name === 'writeJson')
  pruefe('der Schritt prüft vor dem Schreiben und bricht bei Widerspruch ab', inner.indexOf('brichAbBeiWiderspruch') >= 0 && inner.indexOf('brichAbBeiWiderspruch') < inner.indexOf('writeJson'), inner)
  pruefe('der Abbruch hängt an der Prüfung der Kacheln gegen titles.json', pruefAufruf?.args[0] === 'pruefeDatenbankKacheln(kacheln, titles)', pruefAufruf)
  pruefe('geschrieben werden die Kacheln, nicht titles.json', schreibAufruf?.args[1] === 'kacheln', schreibAufruf)
  pruefe('der Schritt liest titles.json und schreibt die Kachel-Datei', schritt.includes('${OUT}/titles.json') && schritt.includes('${OUT}/${DB_KACHEL_DATEI}.json'))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-datenbank-kacheln: ok (Reihenfolge, Felder, Prüfung, Kennungen, Verdrahtung)')
