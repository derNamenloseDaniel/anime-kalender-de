/**
 * Direkte Tests für Funktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil AF, Meldungen ohne Release):
 * `istStreamingMeldung`, `belegtDurchTermin` (meldungen-ohne-release).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Reine Funktionen: kein Netz, keine Dateien, keine Uhr.
 */
import type { NichtZugeordnet } from './lib/sammel-unzugeordnet.ts'
import { belegtDurchTermin, istStreamingMeldung, type KalenderTermin } from './lib/meldungen-ohne-release.ts'

const fehler: string[] = []
const gleich = (name: string, ist: unknown, soll: unknown) => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name} (ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)})`)
}

const meldung = (titel: string, anbieter: string[], extra: Partial<NichtZugeordnet> = {}): NichtZugeordnet => ({
  titel,
  artikel: 'https://example.test/artikel-1',
  tag: '2026-11-03',
  anbieter,
  quelle: 'Anime2You',
  ...extra,
})
const termin = (extra: Partial<KalenderTermin> = {}): KalenderTermin => ({ namen: ['Bass X Machina'], platform: 'netflix', tag: '2026-11-03', sources: [], ...extra })

// ---------- istStreamingMeldung ----------
gleich('streaming: ohne Anbieter zählt (fail closed)', istStreamingMeldung(meldung('A', [])), true)
gleich('streaming: netflix zählt', istStreamingMeldung(meldung('A', ['netflix'])), true)
gleich('streaming: disc ist kein Streaming', istStreamingMeldung(meldung('A', ['disc'])), false)
gleich('streaming: tv ist kein Streaming', istStreamingMeldung(meldung('A', ['tv'])), false)
gleich('streaming: kino ist kein Streaming', istStreamingMeldung(meldung('A', ['kino'])), false)
gleich('streaming: disc und tv zusammen sind kein Streaming', istStreamingMeldung(meldung('A', ['disc', 'tv'])), false)
gleich('streaming: disc plus prime zählt', istStreamingMeldung(meldung('A', ['disc', 'prime'])), true)
gleich('streaming: prime plus kino zählt (ein Streaming-Anbieter genügt)', istStreamingMeldung(meldung('A', ['prime', 'kino'])), true)
gleich('streaming: Großschreibung „Disc“ steht nicht in der Menge', istStreamingMeldung(meldung('A', ['Disc'])), true)

// ---------- belegtDurchTermin ----------
const stamm = meldung('Berserk – Part 2', ['crunchyroll'], { artikel: 'https://example.test/berserk', tag: '2026-12-01' })

gleich('belegt: keine Termine', belegtDurchTermin(stamm, []), false)
gleich(
  'belegt: Name passt, Artikel als Beleg',
  belegtDurchTermin(stamm, [termin({ namen: ['Berserk of Gold'], platform: 'prime', tag: '2025-01-01', sources: ['https://example.test/berserk'] })]),
  true,
)
gleich(
  'belegt: Name passt, anderer Artikel, anderer Tag, anderer Anbieter',
  belegtDurchTermin(stamm, [termin({ namen: ['Berserk of Gold'], platform: 'prime', tag: '2025-01-01', sources: ['https://example.test/anderer'] })]),
  false,
)
gleich(
  'belegt: Name passt, gleicher Tag und gleicher Anbieter ohne Beleg',
  belegtDurchTermin(stamm, [termin({ namen: ['Berserk Part 2'], platform: 'crunchyroll', tag: '2026-12-01' })]),
  true,
)
gleich(
  'belegt: gleicher Tag, aber anderer Anbieter',
  belegtDurchTermin(stamm, [termin({ namen: ['Berserk Part 2'], platform: 'netflix', tag: '2026-12-01' })]),
  false,
)
gleich(
  'belegt: gleicher Anbieter, aber Tag einen Tag früher',
  belegtDurchTermin(stamm, [termin({ namen: ['Berserk Part 2'], platform: 'crunchyroll', tag: '2026-11-30' })]),
  false,
)
gleich(
  'belegt: gleicher Anbieter, Termin ohne Starttag',
  belegtDurchTermin(stamm, [termin({ namen: ['Berserk Part 2'], platform: 'crunchyroll', tag: undefined })]),
  false,
)
gleich(
  'belegt: Anbieter nur in der Mitte der Meldungsliste',
  belegtDurchTermin(meldung('Berserk – Part 2', ['prime', 'crunchyroll', 'netflix'], { tag: '2026-12-01' }), [
    termin({ namen: ['Berserk Part 2'], platform: 'crunchyroll', tag: '2026-12-01' }),
  ]),
  true,
)
gleich(
  'belegt: Namen passt nicht, aber Beleg und Tag/Anbieter stimmen',
  belegtDurchTermin(stamm, [termin({ namen: ['Vinland Saga'], platform: 'crunchyroll', tag: '2026-12-01', sources: ['https://example.test/berserk'] })]),
  false,
)
gleich(
  'belegt: Name enthält den Kern nur in der Mitte (startsWith, nicht includes)',
  belegtDurchTermin(stamm, [termin({ namen: ['Der Berserk'], platform: 'crunchyroll', tag: '2026-12-01' })]),
  false,
)
gleich(
  'belegt: zweiter Name des Titels passt',
  belegtDurchTermin(stamm, [termin({ namen: ['Ganz anders', 'Berserk (2016)'], platform: 'crunchyroll', tag: '2026-12-01' })]),
  true,
)
gleich(
  'belegt: zweiter Termin der Liste passt',
  belegtDurchTermin(stamm, [
    termin({ namen: ['Vinland Saga'], platform: 'crunchyroll', tag: '2026-12-01' }),
    termin({ namen: ['Berserk Eclipse'], platform: 'crunchyroll', tag: '2026-12-01' }),
  ]),
  true,
)
gleich(
  'belegt: Schreibweise (Großschreibung, Satzzeichen) wird geglättet',
  belegtDurchTermin(meldung('Re:Zero - Staffel 3', ['crunchyroll'], { tag: '2026-12-01' }), [
    termin({ namen: ['RE-ZERO kara Hajimeru'], platform: 'crunchyroll', tag: '2026-12-01' }),
  ]),
  true,
)
gleich(
  'belegt: Umlaute und Sonderbuchstaben bleiben erhalten',
  belegtDurchTermin(meldung('Ōkami – Teil 2', ['netflix'], { tag: '2026-12-01' }), [termin({ namen: ['Ōkami-san'], platform: 'netflix', tag: '2026-12-01' })]),
  true,
)
gleich(
  'belegt: Umlaut ist ein eigener Buchstabe, kein Wegwerfzeichen',
  belegtDurchTermin(meldung('Über alles', ['netflix'], { tag: '2026-12-01' }), [termin({ namen: ['Uber alles'], platform: 'netflix', tag: '2026-12-01' })]),
  false,
)
gleich(
  'belegt: Gedankenstrich ohne Leerzeichen trennt nicht (Kern bleibt ganzer Titel)',
  belegtDurchTermin(meldung('Berserk–Part 2', ['crunchyroll'], { tag: '2026-12-01' }), [termin({ namen: ['Berserk'], platform: 'crunchyroll', tag: '2026-12-01' })]),
  false,
)
gleich(
  'belegt: Bindestrich mit Leerzeichen trennt',
  belegtDurchTermin(meldung('Berserk - Part 2', ['crunchyroll'], { tag: '2026-12-01' }), [termin({ namen: ['Berserk'], platform: 'crunchyroll', tag: '2026-12-01' })]),
  true,
)
gleich(
  'belegt: nur der erste Abschnitt zählt als Kern (zweiter Gedankenstrich ignoriert)',
  belegtDurchTermin(meldung('Berserk – Part 2 – Finale', ['crunchyroll'], { tag: '2026-12-01' }), [termin({ namen: ['Berserk Part 2'], platform: 'crunchyroll', tag: '2026-12-01' })]),
  true,
)

gleich(
  'belegt: Sonderbuchstabe vorn gehört zum Kern (kein ASCII-Filter)',
  belegtDurchTermin(meldung('Ōkami – Teil 2', ['netflix'], { tag: '2026-12-01' }), [termin({ namen: ['Kami Sama'], platform: 'netflix', tag: '2026-12-01' })]),
  false,
)
gleich(
  'belegt: Ziffern gehören zum Kern',
  belegtDurchTermin(meldung('Mob 100', ['netflix'], { tag: '2026-12-01' }), [termin({ namen: ['Mob Psycho'], platform: 'netflix', tag: '2026-12-01' })]),
  false,
)
gleich(
  'belegt: Ziffern im Kern stimmen überein',
  belegtDurchTermin(meldung('Mob 100', ['netflix'], { tag: '2026-12-01' }), [termin({ namen: ['Mob-100 Staffel'], platform: 'netflix', tag: '2026-12-01' })]),
  true,
)

// Kernlänge: 2 Zeichen zu kurz, 3 Zeichen genügen.
gleich(
  'kern: zwei Zeichen sind zu kurz, selbst mit Beleg',
  belegtDurchTermin(meldung('Ab', ['netflix']), [termin({ namen: ['Ab Sinn'], sources: ['https://example.test/artikel-1'] })]),
  false,
)
gleich(
  'kern: drei Zeichen genügen',
  belegtDurchTermin(meldung('Abc', ['netflix']), [termin({ namen: ['Abc Sinn'], sources: ['https://example.test/artikel-1'] })]),
  true,
)
gleich(
  'kern: Satzzeichen zählen nicht mit (zwei Buchstaben plus Punkt)',
  belegtDurchTermin(meldung('A.B.', ['netflix']), [termin({ namen: ['AB Sinn'], sources: ['https://example.test/artikel-1'] })]),
  false,
)

// Einzelartikel: jeder Termin mit dem Artikel als Beleg belegt, auch ohne Namensübereinstimmung.
const einzel = meldung('RTL+ nimmt drei beliebte Anime-Klassiker ins Programm', ['rtlplus'], { quelle: 'Einzelartikel', artikel: 'https://example.test/rtl', tag: '2026-12-02' })
gleich(
  'einzelartikel: Termin mit Artikel als Beleg, Name egal',
  belegtDurchTermin(einzel, [termin({ namen: ['Die Biene Maja'], platform: 'netflix', tag: '2020-01-01', sources: ['https://example.test/rtl'] })]),
  true,
)
gleich(
  'einzelartikel: Beleg bei zweitem Termin',
  belegtDurchTermin(einzel, [termin({ namen: ['X'], sources: [] }), termin({ namen: ['Y'], sources: ['https://example.test/a', 'https://example.test/rtl'] })]),
  true,
)
gleich(
  'einzelartikel: kein Termin mit dem Artikel, Name passt nicht',
  belegtDurchTermin(einzel, [termin({ namen: ['Die Biene Maja'], platform: 'rtlplus', tag: '2026-12-02', sources: ['https://example.test/anderer'] })]),
  false,
)
gleich(
  'einzelartikel: Name der Überschrift trifft, Tag und Anbieter stimmen, der Weg über den Namen bleibt offen',
  belegtDurchTermin(einzel, [termin({ namen: ['RTL+ nimmt drei beliebte Anime-Klassiker ins Programm Extra'], platform: 'rtlplus', tag: '2026-12-02' })]),
  true,
)
gleich(
  'einzelartikel: andere Quelle hat keine Abkürzung (Beleg ohne Namenstreffer genügt nicht)',
  belegtDurchTermin(meldung('Zzz Titel', ['netflix'], { quelle: 'Anime2You', artikel: 'https://example.test/rtl' }), [
    termin({ namen: ['Die Biene Maja'], sources: ['https://example.test/rtl'] }),
  ]),
  false,
)
gleich(
  'einzelartikel: Einzelartikel ohne Termine',
  belegtDurchTermin(einzel, []),
  false,
)

if (fehler.length) {
  console.error(`check-lib-direkt-af: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-af: alle Prüfungen bestanden')
