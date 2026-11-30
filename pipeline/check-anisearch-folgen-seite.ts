/**
 * Zusicherungen zu `pipeline/lib/anisearch-folgen-seite.ts`: `ausSeite` liest das Kartenformat der Episodenseite
 * (seit 30.11.2026; die Tabelle davor lieferte dort 0 Folgen und der Abruf ersetzte nichts mehr). Fixtures sind die
 * Episodenteile dreier echter Seiten vom 30.11.2026: Cowboy Bebop (1572, Serie mit allen Titeln), Trigun (2295, Titel mit
 * Anführungszeichen) und Cowboy Bebop: Der Film (261, eine Karte ohne Angaben). Erwartet wird, was der Bestand der
 * Tabellen-Zeit je Folge hatte (Nummer, Datum, Minuten, Titel de/en/ja). Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import { ausSeite } from './lib/anisearch-folgen-seite.ts'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  const a = JSON.stringify(ist)
  const b = JSON.stringify(soll)
  if (a !== b) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${a}\n  soll ${b}`)
  }
}
const fixture = (id: number) => readFileSync(new URL(`./fixtures/anisearch-folgen-karten-${id}.html`, import.meta.url), 'utf8')

// Serie, abgeschlossen
const bebop = ausSeite(fixture(1572))
pruefe('Bebop: 26 Folgen', bebop.length, 26)
pruefe('Bebop: Nummern 1..26', bebop.map((f) => f.nr), Array.from({ length: 26 }, (_, i) => i + 1))
pruefe('Bebop: alle mit deutschem Titel, Datum und Minuten', [bebop.filter((f) => f.de).length, bebop.filter((f) => f.datum).length, bebop.filter((f) => f.minuten === 25).length], [26, 26, 26])
pruefe('Bebop: erste Folge', bebop[0], { nr: 1, datum: '1998-10-24', minuten: 25, de: 'Der tödliche Deal', en: 'Asteroid Blues', ja: 'Asteroid Blues (アステロイド・ブルース)' })
pruefe('Bebop: letzte Folge', bebop[25], { nr: 26, datum: '1999-04-24', minuten: 25, de: 'Die letzte Mission', en: 'The Real Folk Blues Part II', ja: 'The Real Folk Blues (Kouhen) (ザ・リアル・フォークブルース （後編）)' })

// Zweite Serie: Entitäten wie im Bestand (&amp; und &#039; werden aufgelöst, &quot; bleibt)
const trigun = ausSeite(fixture(2295))
pruefe('Trigun: 26 Folgen', trigun.length, 26)
pruefe('Trigun: erste Folge', trigun[0], { nr: 1, datum: '1998-04-01', minuten: 25, de: 'Der 60 Millionen $$ Dollar Mann', en: 'The $$60 Billion Man', ja: 'Roppyaku-oku Dabudoru no Otoko (600億$$の男)' })
pruefe('Trigun: Folge 7 behält &quot; im englischen Titel', trigun[6].en, 'B,D.N (&quot;Brilliant Dynamite Neon&quot;)')
pruefe('Trigun: Folge 18 deutscher Titel', trigun[17].de, 'Fürs erste sag ich &quot;Lebewohl&quot;')

// Film: eine Karte ohne Übersetzungsblöcke trägt nur die Nummer
pruefe('Film: eine Folge, nur Nummer', ausSeite(fixture(261)), [{ nr: 1 }])

// Randfälle mit selbst gebauten Karten
const karte = (nr: string, bloecke: string) =>
  `<article class="episode-card" itemprop="episode"><div class="episode-side"><span class="episode-index-number" itemprop="episodeNumber">${nr}</span></div><div class="episode-body">${bloecke}</div></article>`
const block = (sprache: string, titel: string, meta: string) =>
  `<div class="episode-translation" lang="${sprache}"><span class="episode-lang">${sprache}</span><div class="episode-translation-content"><span class="episode-title" itemprop="name">${titel}</span><div class="episode-meta">${meta}</div></div></div>`
const sep = '<span class="episode-meta-separator">·</span>'
pruefe('Teildatum („Jul 2016“) zählt nicht, Minuten aus einem anderen Block', ausSeite(karte('3', block('ja', 'A', `<span>Jul 2016</span>`) + block('en', 'B', '<span>24 min</span>'))), [{ nr: 3, minuten: 24, en: 'B', ja: 'A' }])
pruefe('Datum steht nach den Minuten im japanischen Block', ausSeite(karte('2', block('ja', 'A', `<span>24 min</span>${sep}<span>07. Dez 2021</span>`))), [{ nr: 2, datum: '2021-12-07', minuten: 24, ja: 'A' }])
pruefe('Datum eines nichtjapanischen Blocks zählt nicht', ausSeite(karte('2', block('de', 'D', `<span>24 min</span>${sep}<span>07. Dez 2021</span>`))), [{ nr: 2, minuten: 24, de: 'D' }])
pruefe('Sprache ohne Verwendung (es) liefert keinen Titel', ausSeite(karte('4', block('es', 'X', '<span>24 min</span>'))), [{ nr: 4, minuten: 24 }])
pruefe('Minuten des japanischen Blocks gehen vor', ausSeite(karte('1', block('en', 'E', '<span>25 min</span>') + block('ja', 'J', '<span>24 min</span>'))), [{ nr: 1, minuten: 24, en: 'E', ja: 'J' }])
pruefe('Angaben hinter der letzten Karte (Seitenrest) gehören nicht dazu', ausSeite(karte('1', block('de', 'Eins', '')) + '<span>77 min</span>'), [{ nr: 1, de: 'Eins' }])
pruefe('Titel: &amp; und &#039; aufgelöst, Ränder getrimmt', ausSeite(karte('1', block('de', '  Tom &amp; Jerry&#039;s Tag \n', ''))), [{ nr: 1, de: "Tom & Jerry's Tag" }])
pruefe('Karte ohne Nummer fällt weg, Reihenfolge der Seite bleibt', ausSeite(karte('x', '') + karte('5', block('de', 'Fünf', '')) + karte('2', '')).map((f) => f.nr), [5, 2])
pruefe('Seite ohne Karten (altes Tabellenformat): leer', ausSeite('<table><tr data-episode="true"><th itemprop="episodeNumber"><b>1</b></th></tr></table>'), [])

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-anisearch-folgen-seite: alle Zusicherungen erfüllt')
