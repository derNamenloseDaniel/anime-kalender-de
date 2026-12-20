/** Test für tools/daten-detektiv/regeln-titel.ts, Regeln DD-05 (`coverFehltTrotzQuelle`), DD-18 (`wegFelder`), DD-22 (`folgenzahlGegenAnisearch`), Text von DD-24 (`ohneJedenBeleg`): Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { coverFehltTrotzQuelle, wegFelder, folgenzahlGegenAnisearch, ohneJedenBeleg } from './daten-detektiv/regeln-titel.ts'

const titel = (id, extra = {}) => ({ id, slug: `t${id}`, titleRomaji: `Name ${id}`, jpYear: 2020, episodes: 12, streams: [], ...extra })
const leer = { titles: [], belegeSonder: [], ohneSynchro: [], releases: [], anisearchCover: {}, tmdbPoster: {}, anisearchFolgen: {} }
const keys = (r) => r.treffer.map((t) => t.schluessel)

// ---- DD-05 ----
{
  const b = {
    ...leer,
    titles: [titel(1), titel(2), titel(3), titel(4, { coverImage: 'x.jpg' }), titel(5), titel(6), titel(7, { coverImage: 'y.jpg' })],
    anisearchCover: { 1: { cover: 'a.jpg' }, 4: { cover: 'b.jpg' }, 5: { cover: '' }, 6: { cover: 'c.jpg' } },
    tmdbPoster: { 2: { p: '/p.jpg' }, 5: { p: '/q.jpg' }, 6: { p: '/r.jpg' }, 7: { p: '/s.jpg' } },
  }
  const r = coverFehltTrotzQuelle(b)
  assert.equal(r.id, 'DD-05')
  assert.deepEqual(keys(r), ['1', '2', '5', '6'], 'nur Titel ohne Cover, bei denen eine Zweitquelle eines kennt')
  assert.match(r.treffer[0].text, /kein Cover, anisearch-cover\.json kennt eines/)
  assert.match(r.treffer[1].text, /kein Cover, tmdb-poster\.json kennt eines/)
  assert.match(r.treffer[2].text, /tmdb-poster\.json/, 'leeres aniSearch-Cover zählt nicht, TMDB-Poster schon')
  assert.match(r.treffer[3].text, /anisearch-cover\.json/, 'kennen beide eines, gewinnt aniSearch')
  assert.equal(r.treffer[0].ort, '/t/t1/')
  assert.equal(r.geprueft, 5, 'Nenner = Titel ohne Cover (1, 2, 3, 5, 6)')
  assert.match(r.name, /\(5 von 7 ohne Cover\)/)
  const kein = coverFehltTrotzQuelle({ ...b, anisearchCover: {}, tmdbPoster: {} })
  assert.deepEqual(kein.treffer, [], 'ohne Zweitquelle kein Treffer')
}

// ---- DD-18: je Teilbedingung ein eigener Fall ----
const weg = (url, extra = {}) => ({ platform: 'Prime', url, dub: true, ...extra })
const wege = (b) => wegFelder({ ...leer, ...b })
{
  // entferntAm
  const r = wege({ titles: [titel(1, { streams: [weg('u1', { entferntAm: '2026-10-01' })] }), titel(2, { streams: [weg('u2'), weg('u2b')] }), titel(3, { streams: [weg('u3', { entferntAm: '2026-09-01' })] })] })
  assert.equal(r.id, 'DD-18')
  assert.deepEqual(keys(r), ['1|u1|entfernt', '3|u3|entfernt'], 'nur Wege mit entferntAm')
  assert.match(r.treffer[0].text, /Weg Prime trägt entferntAm 2026-10-01, steht aber unter streams/)
  assert.equal(r.geprueft, 4, 'Nenner = Zahl der Wege (nicht der Titel) im Hauptbestand')
}
{
  // dubRanges jenseits der Folgenzahl
  const r = wege({
    titles: [
      titel(1, { streams: [weg('u1', { dubRanges: [{ from: 1, to: 13 }] })] }),
      titel(2, { streams: [weg('u2', { dubRanges: [{ from: 1, to: 6 }, { from: 7, to: 15 }] })] }),
      titel(3, { streams: [weg('u3', { dubRanges: [{ from: 1, to: 12 }] })] }),
      titel(4, { episodes: undefined, streams: [weg('u4', { dubRanges: [{ from: 1, to: 99 }] })] }),
      titel(5, { streams: [weg('u5')] }),
    ],
  })
  assert.deepEqual(keys(r), ['1|u1|bereich', '2|u2|bereich'], 'Bereich bis Folge 13 bei 12 Folgen; genau 12 ist erlaubt; ohne Folgenzahl kein Treffer')
  assert.match(r.treffer[0].text, /Prime-Bereich bis Folge 13 bei 12 Folgen/)
  assert.match(r.treffer[1].text, /bis Folge 15 bei 12 Folgen/, 'größtes Bereichsende wird genannt')
}
{
  // belegte `sonderfolgen` (Oshi no Ko, Prime Folge 12 = Bonus-Recap bei 11 Folgen) sind kein Treffer, N-46; Bereich über der Sonderfolge bleibt einer
  const r = wege({
    titles: [
      titel(1, { episodes: 11, streams: [weg('u1', { dubRanges: [{ from: 1, to: 11 }, { from: 12, to: 12 }] })] }),
      titel(2, { episodes: 11, streams: [weg('u2', { dubRanges: [{ from: 1, to: 12 }] })] }),
      titel(3, { episodes: 11, streams: [weg('u3', { dubRanges: [{ from: 1, to: 13 }] })] }),
      titel(4, { episodes: 11, streams: [weg('u4', { dubRanges: [{ from: 1, to: 12 }] })] }),
    ],
    belegeSonder: [
      { anilistId: 1, platform: 'Prime', url: 'u1', sonderfolgen: [12] },
      { anilistId: 2, platform: 'Prime', url: 'u2', sonderfolgen: [12] },
      { anilistId: 3, platform: 'Prime', url: 'u3', sonderfolgen: [12] },
      { anilistId: 4, platform: 'Prime', url: 'u4', sonderfolgen: [14] },
    ],
  })
  assert.deepEqual(keys(r), ['3|u3|bereich', '4|u4|bereich'], 'Folge 12 als Sonderfolge belegt = grün; Folge 13 darüber und eine andere Sonderfolge (14) bleiben rot')
  assert.match(r.treffer[0].text, /bis Folge 13 bei 11 Folgen/)
}
{
  // sharedWith gegen Zahl der Adressnutzer im Hauptbestand (wie `geteiltVermerkAbweichungen`): Titel hinter dem Toggle und Wege ohne Adresse zählen nicht mit
  const r = wege({
    titles: [
      titel(1, { streams: [weg('gemeinsam', { sharedWith: 2 })] }),
      titel(2, { streams: [weg('gemeinsam', { sharedWith: 2 })] }),
      titel(3, { streams: [weg('falsch', { sharedWith: 3 })] }),
      titel(4, { streams: [weg('falsch', { sharedWith: 3 })] }),
      titel(5, { streams: [weg('ohne-angabe')] }),
      titel(6, { streams: [weg('ohne-angabe')] }),
      titel(7, { streams: [weg('einzeln', { sharedWith: 5 })] }),
      titel(8, { streams: [weg('einzeln2')] }),
      titel(9, { streams: [weg('')] }),
      titel(10, { streams: [weg('')] }),
      titel(11, { streams: [weg('toggle', { sharedWith: 2 })] }),
      titel(12, { streams: [weg('toggle', { sharedWith: 2 })] }),
    ],
    ohneSynchro: [titel(90, { streams: [weg('gemeinsam'), weg('toggle')] }), titel(91, { streams: [weg('toggle')] })],
  })
  assert.deepEqual(keys(r), ['3|falsch|shared', '4|falsch|shared', '5|ohne-angabe|shared', '6|ohne-angabe|shared', '7|einzeln|shared'], 'gemeinsam und toggle: 2 im Hauptbestand, sharedWith 2 stimmt (Titel hinter dem Toggle zählen nicht); falsch: 2 Nutzer, sharedWith 3 weicht ab; fehlende Angabe bei 2 Nutzern weicht ab; Vermerk an Einzelnutzer weicht ab')
  assert.match(r.treffer[0].text, /Prime-Adresse bedient 2 Titel, sharedWith sagt 3/)
  assert.match(r.treffer[2].text, /sharedWith sagt nichts/)
  assert.equal(r.treffer.some((t) => t.schluessel.startsWith('90|') || t.schluessel.startsWith('91|')), false, 'Einträge hinter dem Toggle werden nicht selbst geprüft')
  assert.equal(r.treffer.some((t) => t.schluessel.startsWith('8|')), false, 'Einzelnutzer ohne Vermerk ist kein Treffer')
  assert.match(r.treffer[4].text, /bedient 1 Titel, sharedWith sagt 5/, 'ein übrig gebliebener Vermerk an einem Einzelnutzer ist ein Fund (wie die harte Prüfung)')
  assert.equal(r.treffer.some((t) => /^(9|10)\|/.test(t.schluessel)), false, 'Wege ohne Adresse teilen nichts, auch wenn zwei Titel eine leere Adresse tragen')
  assert.equal(r.geprueft, 12, 'Nenner nur Hauptbestand')
}
{
  // Negativfall: ein Titel hinter dem Toggle macht den falschen Vermerk nicht richtig (2 im Hauptbestand, sharedWith 3 = 2 + 1 dahinter bleibt ein Fund)
  const r = wege({
    titles: [titel(1, { streams: [weg('g', { sharedWith: 3 })] }), titel(2, { streams: [weg('g', { sharedWith: 3 })] })],
    ohneSynchro: [titel(90, { streams: [weg('g')] }), titel(91, { streams: [weg('g')] })],
  })
  assert.deepEqual(keys(r), ['1|g|shared', '2|g|shared'], 'sharedWith zählt nur den Hauptbestand')
  assert.match(r.treffer[0].text, /bedient 2 Titel, sharedWith sagt 3/)
}
{
  // gleiche Adresse, zwei Nutzer, sharedWith passt: kein Treffer
  const r = wege({ titles: [titel(1, { streams: [weg('g', { sharedWith: 2 })] }), titel(2, { streams: [weg('g', { sharedWith: 2 })] })] })
  assert.deepEqual(r.treffer, [])
}

// ---- DD-22 ----
{
  const af = (n) => ({ folgen: Array.from({ length: n }, (_, i) => ({ nr: i + 1 })) })
  const b = {
    ...leer,
    titles: [
      titel(1, { anisearchId: 101, episodes: 12 }), // 13 -> Abstand 1: kein Treffer
      titel(2, { anisearchId: 102, episodes: 12 }), // 14 -> Abstand 2: Treffer
      titel(3, { anisearchId: 103, episodes: 12 }), // 10 -> Abstand -2: Treffer
      titel(4, { anisearchId: 104, episodes: 12 }), // 11 -> Abstand -1: kein Treffer
      titel(5, { anisearchId: 105, episodes: 1, format: 'MOVIE' }), // Film: übersprungen
      titel(6, { anisearchId: 106, episodes: undefined }), // keine Folgenzahl: übersprungen
      titel(7, { anisearchId: 107, episodes: 12 }), // leere Liste: übersprungen
      titel(8, { episodes: 12 }), // keine aniSearch-Kennung: übersprungen
      titel(9, { anisearchId: 109, episodes: 24 }), // 50 -> Treffer
    ],
    anisearchFolgen: { 101: af(13), 102: af(14), 103: af(10), 104: af(11), 105: af(9), 106: af(30), 107: af(0), 8: af(40), 109: af(50) },
  }
  const r = folgenzahlGegenAnisearch(b)
  assert.equal(r.id, 'DD-22')
  assert.deepEqual(keys(r), ['2', '3', '9'], 'ab Abstand 2 in beide Richtungen')
  assert.match(r.treffer[0].text, /12 Folgen laut AniList, aniSearch-Folgenliste hat 14/)
  assert.equal(r.treffer[0].ort, '/t/t2/')
  assert.equal(r.geprueft, 5, 'Nenner = geprüfte Titel (1, 2, 3, 4, 9); Film, ohne Folgenzahl, leere Liste, ohne Kennung zählen nicht')
}

// ---- DD-24: Treffertext, Schlüssel, Ort und Nenner (die Auswahl prüft pipeline/check-ohne-jeden-beleg-regel.ts) ----
{
  const b = {
    ...leer,
    synchroVonHand: new Set(),
    anisearchDubs: { 2: 'p' },
    anisearchDubIds: {},
    titles: [titel(1, { dubConfidence: 'low' }), titel(2, { dubConfidence: 'medium' }), titel(3, { streams: [{ platform: 'prime', url: 'u', dub: true }] })],
  }
  const r = ohneJedenBeleg(b)
  assert.equal(r.id, 'DD-24')
  assert.deepEqual(keys(r), ['1', '2'], 'Titel 3 hat einen Stream mit dub: true')
  assert.equal(r.treffer[0].text, 'Name 1 (2020, 12 Fg.): dubConfidence low, kein Stream, Termin, Weg, aniSearch-Ausgabe')
  assert.equal(r.treffer[1].text, 'Name 2 (2020, 12 Fg.): dubConfidence medium, kein Stream, Termin, Weg, aniSearch-Ausgabe — aniSearch führt Deutsch nur als geplant')
  assert.equal(r.treffer[1].ort, '/t/t2/')
  assert.equal(r.geprueft, 3, 'Nenner = alle Titel des Bestands')
  assert.equal(r.name, 'Im Bestand ohne jeden Beleg')
  assert.equal(r.folge, 'Zählt als „belegte deutsche Synchro", ohne dass irgendetwas sie belegt')
}

console.log('daten-detektiv-regeln-titel.test: ok')
