/**
 * Regeln über Titel und Stammdaten: Dubletten, Lücken, Zahlen gegen Zweitquellen.
 */
import type { Bestand } from './laden.ts'
import { titelName } from './laden.ts'
import { ohneJedenBeleg as ohneJedenBelegMessen } from '../../pipeline/lib/ohne-jeden-beleg.ts'
import { bereicheUeberFolgenzahl } from '../../pipeline/lib/bereich-folgenzahl.ts'
import { geteiltVermerkAbweichungen } from '../../pipeline/lib/geteilt-vermerk.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { doppelteWerke } from '../../pipeline/lib/doppelte-werke.ts'
import { jwTonOhneWeg } from '../../pipeline/lib/jw-ton-ohne-weg.ts'
import { releaseFolgenUeberTitel as releaseFolgenMessen } from '../../pipeline/lib/release-folgen.ts'

/** DD-02: Ein Release behauptet mehr Folgen als der Titel hat (ohne erklärten Teilbereich). Die Regel selbst steht in `lib/release-folgen.ts` (die harte Bestandsprüfung liest dieselbe). */
export function releaseFolgenUeberTitel(b: Bestand): Regel {
  const { geprueft, treffer } = releaseFolgenMessen(b.titles, b.releases)
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const liste: Treffer[] = treffer.map((t) => ({ schluessel: t.slug, text: `${t.name} (${t.platform}, ${t.slug}): ${t.folgen} Folgen, Titel ${titelName(titel.get(t.titleId)!)}${t.angenommen ? ' (Folgenzahl angenommen)' : ''}${t.herkunft ? ` — ${t.herkunft.slice(0, 90)}` : ''}`, ort: `/r/${t.slug}/` }))
  return regel('DD-02', 'Release-Folgenzahl über der Titel-Folgenzahl', 'Panel verspricht Folgen, die das Werk nicht hat', geprueft, liste)
}

/** DD-05: Titel ohne Cover, obwohl eine Zweitquelle eines kennt. */
export function coverFehltTrotzQuelle(b: Bestand): Regel {
  const ohne = b.titles.filter((t) => !t.coverImage)
  const treffer: Treffer[] = []
  for (const t of ohne) {
    const quelle = b.anisearchCover[String(t.id)]?.cover ? 'anisearch-cover.json' : b.tmdbPoster[String(t.id)]?.p ? 'tmdb-poster.json' : undefined
    if (quelle) treffer.push({ schluessel: String(t.id), text: `${titelName(t)}: kein Cover, ${quelle} kennt eines`, ort: `/t/${t.slug}/` })
  }
  const r = regel('DD-05', 'Cover fehlt, Zweitquelle kennt eines', 'Karte ohne Bild, obwohl ein Bild da wäre', ohne.length, treffer)
  r.name += ` (${ohne.length} von ${b.titles.length} ohne Cover)`
  return r
}

/** DD-07: Dasselbe Werk zweimal — gleiche MAL-/aniSearch-Kennung oder gleicher Name und Jahr; oder gleichzeitig im Bestand und hinter dem Toggle. Die Regel selbst steht in `lib/doppelte-werke.ts` (die harte Bestandsprüfung liest dieselbe). */
export function dubletten(b: Bestand): Regel {
  const { geprueft, treffer } = doppelteWerke(b.titles, b.ohneSynchro)
  return regel('DD-07', 'Doppelte Werke', 'Zwei Karten für ein Werk, Termine auf der falschen', geprueft, treffer.map(({ schluessel, text }) => ({ schluessel, text })))
}

/** DD-08: Titel im Hauptbestand ohne jeden Weg und ohne Termin — obwohl JustWatch einen deutschen Ton nennt. */
export function ohneWegTrotzJustwatch(b: Bestand): Regel {
  const { geprueft, treffer: funde } = jwTonOhneWeg(b.titles, b.releases, b.justwatch)
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const treffer: Treffer[] = funde.map((f) => ({ schluessel: String(f.id), text: `${titelName(titel.get(f.id))}: kein Weg im Bestand, JustWatch nennt deutschen Ton bei ${f.anbieter.join(', ')}`, ort: `/t/${f.slug}/` }))
  const r = regel('DD-08', 'Titel ohne Weg, JustWatch kennt einen mit deutschem Ton', 'Besucher erfährt nicht, wo er den Titel sehen kann', geprueft, treffer)
  r.name += ` (${geprueft} ohne Weg und Termin)`
  return r
}

/** DD-15: Reihen-Verweise zeigen ins Leere. */
export function reihenVerweise(b: Bestand): Regel {
  const bekannt = new Set([...b.titles, ...b.ohneSynchro, ...b.cartoons, ...(b.filme ?? [])].map((t) => t.id))
  const treffer: Treffer[] = []
  /* franchises.json führt nur Reihen mit mehr als einem Glied — ein Einzeltitel ohne Eintrag ist normal. */
  const glieder = new Map<number, number>()
  for (const t of b.titles) if (t.franchiseId != null) glieder.set(t.franchiseId, (glieder.get(t.franchiseId) ?? 0) + 1)
  for (const t of b.titles) if (t.franchiseId != null && (glieder.get(t.franchiseId) ?? 0) > 1 && !b.franchises[t.franchiseId]) treffer.push({ schluessel: `titel:${t.id}`, text: `${titelName(t)}: franchiseId ${t.franchiseId} (${glieder.get(t.franchiseId)} Titel) fehlt in franchises.json` })
  for (const [fid, glieder] of Object.entries(b.franchises)) for (const g of glieder) if (!bekannt.has(g.id)) treffer.push({ schluessel: `reihe:${fid}:${g.id}`, text: `Reihe ${fid}: Glied „${g.name}" [${g.id}] ist kein bekannter Titel` })
  return regel('DD-15', 'Reihen-Verweis ins Leere', 'Karussell der Reihe zeigt ein Glied ohne Seite', b.titles.length, treffer)
}

/** DD-18: Felder am Weg widersprechen sich: entferntAm im Weg-Feld, dubRanges jenseits der Folgenzahl, sharedWith ≠ Zahl der Adressnutzer im Hauptbestand. */
export function wegFelder(b: Bestand): Regel {
  /* `sharedWith` zählt wie der Bau nur den Hauptbestand und nur Wege mit Adresse (`lib/geteilt-vermerk.ts`, dieselbe Messung wie die harte Bestandsprüfung);
     Titel hinter dem Toggle und Wege ohne Adresse zählen nicht (20.12.2026: 51 weiche Funde = 43 Toggle + 8 leere Adressen, 0 echte Abweichungen). */
  const abweichend = new Map(geteiltVermerkAbweichungen(b.titles).abweichungen.map((a) => [`${a.titleId}|${a.platform}|${a.url}`, a]))
  const treffer: Treffer[] = []
  for (const t of b.titles) for (const s of t.streams) {
    if (s.entferntAm) treffer.push({ schluessel: `${t.id}|${s.url}|entfernt`, text: `${titelName(t)}: Weg ${s.platform} trägt entferntAm ${s.entferntAm}, steht aber unter streams` })
    /* Bereiche über der Folgenzahl: gleiche Lesart wie `check-bereich-folgenzahl-bestand.ts`, belegte `sonderfolgen` (Oshi no Ko Folge 12) zählen nicht. */
    const ueber = bereicheUeberFolgenzahl([{ ...t, streams: [s] }], b.belegeSonder ?? []).treffer[0]
    if (ueber) treffer.push({ schluessel: `${t.id}|${s.url}|bereich`, text: `${titelName(t)}: ${s.platform}-Bereich bis Folge ${ueber.bis} bei ${t.episodes} Folgen` })
    const ab = abweichend.get(`${t.id}|${s.platform}|${s.url}`)
    if (ab) treffer.push({ schluessel: `${t.id}|${s.url}|shared`, text: `${titelName(t)}: ${s.platform}-Adresse bedient ${ab.ist} Titel, sharedWith sagt ${ab.steht ?? 'nichts'}` })
  }
  return regel('DD-18', 'Weg-Felder widersprechen sich', 'Folgenbereiche oder „geteilte Seite" werden falsch angezeigt', b.titles.reduce((n, t) => n + t.streams.length, 0), treffer)
}

/** DD-22: Folgenzahl des Titels weicht vom aniSearch-Eintrag ab (gleiches Werk über die aniSearch-Kennung). */
export function folgenzahlGegenAnisearch(b: Bestand): Regel {
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const liste = t.anisearchId ? b.anisearchFolgen[String(t.anisearchId)] : undefined
    if (!liste?.folgen?.length || !t.episodes || t.format === 'MOVIE') continue
    geprueft++
    const n = liste.folgen.length
    if (Math.abs(n - t.episodes) >= 2) treffer.push({ schluessel: String(t.id), text: `${titelName(t)}: ${t.episodes} Folgen laut AniList, aniSearch-Folgenliste hat ${n}`, ort: `/t/${t.slug}/` })
  }
  return regel('DD-22', 'Folgenzahl: AniList gegen aniSearch-Folgenliste', '„x von n Folgen" rechnet mit der falschen Gesamtzahl', geprueft, treffer)
}

/** DD-24: Im Hauptbestand, aber ohne jeden Beleg einer deutschen Synchro (B-01). Vertont (`d`) oder abgebrochen (`c`) bei aniSearch ist ein Beleg, wie im Bau (`deutschLautAnisearch`, 12.10.2026); ebenso ein Eintrag in `data/synchro-von-hand.yaml` (`Bestand.synchroVonHand`, 04.12.2026). */
export function ohneJedenBeleg(b: Bestand): Regel {
  const m = ohneJedenBelegMessen(b)
  const treffer = m.treffer.map(({ titel: t, marke }) => ({ schluessel: String(t.id), text: `${titelName(t)}: dubConfidence ${t.dubConfidence}, kein Stream, Termin, Weg, aniSearch-Ausgabe${marke === 'p' ? ' — aniSearch führt Deutsch nur als geplant' : ''}`, ort: `/t/${t.slug}/` }))
  return regel('DD-24', 'Im Bestand ohne jeden Beleg', 'Zählt als „belegte deutsche Synchro", ohne dass irgendetwas sie belegt', m.geprueft, treffer)
}

/** DD-25: Synopsis fehlt im ausgelieferten Satz. */
export function synopsisFehlt(b: Bestand): Regel {
  const ohne = b.titles.filter((t) => !b.synopsen.has(t.id))
  const treffer = ohne.filter((t) => b.anisearchBeschreibung.has(t.id)).map((t) => ({ schluessel: String(t.id), text: `${titelName(t)}: keine Handlung ausgeliefert, data/anisearch.json hat eine deutsche Beschreibung`, ort: `/t/${t.slug}/` }))
  const r = regel('DD-25', 'Handlung fehlt, aniSearch hat eine', 'Panel ohne Beschreibung, obwohl eine vorliegt', ohne.length, treffer)
  r.name += ` (${ohne.length} ohne Handlung)`
  return r
}

export const regelnTitel = (b: Bestand): Regel[] => [
  releaseFolgenUeberTitel(b), coverFehltTrotzQuelle(b), dubletten(b), ohneWegTrotzJustwatch(b), reihenVerweise(b),
  wegFelder(b), folgenzahlGegenAnisearch(b), ohneJedenBeleg(b), synopsisFehlt(b),
]
