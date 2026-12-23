/**
 * Seiten-Detektiv (Daniel, 21.12.2026: „alle fehler der webseite müssen in zukunft selbst gefunden werden“): Regeln, die jede abgeleitete Anzeige
 * der Seite mit denselben Funktionen rechnen wie die Oberfläche (`berechneAntwort`, `neuesteErschienen`, `reiterVon`, `istSuchadresse`) und
 * dann zwei Anzeigen derselben Tatsache gegeneinander halten. Keine Nachbauten: ändert die Oberfläche ihre Rechnung, ändert sich der Fund mit.
 * Die Reiter-Gegenprobe (DD-28) steht in `regeln-seite-reiter.ts`. Neue Invariante: `docs/wissen/daten-detektiv/seiten-detektiv.md`.
 */
import { berechneAntwort } from '../../web/src/components/detail/antwort-berechnen.ts'
import { neuesteErschienen } from '../../web/src/lib/gesehen.ts'
import { istSuchadresse } from '../../shared/pillen-ziel.ts'
import { istNurImAngebot } from '../../shared/katalog-release.ts'
import { istAusgeblieben } from '../../shared/termin-zustand.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { jeTitel, jetztVon, tagUndUhr } from './seite-hilfen.ts'

/** Kein Fernsehen, keine Disc, kein Kino: Termine, die „gesehen bis“ zählen kann (`NICHT_GEZAEHLT` in `web/src/lib/gesehen.ts`). */
const OHNE_STREAM = new Set(['tv', 'disc', 'kino', 'unbekannt'])

/** Sagt der Antwortkasten „Alle N Folgen“ (N ≥ 2)? Fertig oder Komplettabwurf, wie `antwort-kopf.tsx` es liest. */
function sagtAlleFolgen(antwort: ReturnType<typeof berechneAntwort>): number | undefined {
  if (antwort?.art === 'fertig' || (antwort?.art === 'laeuft' && antwort.komplett)) return (antwort.gesamt ?? 0) > 1 ? antwort.gesamt : undefined
  return undefined
}

/** Erschienene Streaming-Termine mit Erscheinungsdatum (nicht „im Angebot seit“), die der Zähler von „gesehen bis“ nicht kennt. */
function ungezaehlteTermine(termine: ReleaseEvent[], heute: string, uhr: string): ReleaseEvent[] {
  return termine.filter((e) => !OHNE_STREAM.has(e.platform) && !e.sichtung && !e.imAngebot && !istAusgeblieben(e) && (e.date < heute || (e.date === heute && (!e.time || e.time <= uhr))))
}

/**
 * DD-27: Der Kasten sagt „Alle N Folgen“, ein Streaming-Termin mit Erscheinungsdatum liegt in der Vergangenheit, aber „gesehen bis“ kennt keine erschienene
 * Folge (`neuesteErschienen` = 0): der Favorit bekommt weder Zähler noch „N neu“. Fool Night (Netflix, 12 Folgen, 26.11.2026): Batch-Release mit
 * `available-from` zählt nicht in `gezaehlteFolgen`. Ältere Serien ohne dieses Datum (nur „im Angebot seit“) sind kein Fund.
 */
export function alleFolgenOhneGesehenBis(b: Bestand): Regel {
  const jetzt = jetztVon(b)
  const { heute, uhr } = tagUndUhr(jetzt)
  const releases = jeTitel(b.releases)
  const termine = jeTitel(b.events)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) {
    const rel = releases.get(t.id) ?? []
    const gesamt = sagtAlleFolgen(berechneAntwort({ title: t, releases: rel, today: heute, jetzt }))
    if (gesamt === undefined) continue
    geprueft++
    const ungezaehlt = ungezaehlteTermine(termine.get(t.id) ?? [], heute, uhr)
    if (!ungezaehlt.length || neuesteErschienen(b.events, t.id, heute, uhr) > 0) continue
    const e = ungezaehlt[0]!
    treffer.push({ schluessel: String(t.id), text: `${titelName(t)}: Kasten sagt „Alle ${gesamt} Folgen“, ${e.platform}-Termin vom ${e.date} (${e.releaseType}${e.erstausgabe ? ', Erstausgabe' : ''}) zählt nicht für „gesehen bis“`, ort: `/t/${t.slug}/` })
  }
  return regel('DD-27', 'Kasten sagt „Alle N Folgen“, „gesehen bis“ zählt keine', 'Favorit zeigt kein „gesehen bis“ und kein „N neu“, obwohl die Folgen da sind', geprueft, treffer)
}

/** Alle Adressen, die eine Pille oder ein Knopf ansteuern kann: Weg-Adressen der Titel, Anbieter- und Kaufadresse der Releases. */
function wegAdressen(titles: Title[], releases: Release[]): { schluessel: string; wo: string; url: string; ort?: string }[] {
  const liste: { schluessel: string; wo: string; url: string; ort?: string }[] = []
  for (const t of titles) for (const s of t.streams ?? []) liste.push({ schluessel: `${t.id}|${s.platform}|${s.url}`, wo: `${titelName(t)}, Weg ${s.platform}`, url: s.url, ort: `/t/${t.slug}/` })
  for (const r of releases) {
    if (r.platformUrl) liste.push({ schluessel: `${r.slug}|platformUrl`, wo: `Release ${r.slug}, Anbieteradresse`, url: r.platformUrl })
    if (r.buyUrl) liste.push({ schluessel: `${r.slug}|buyUrl`, wo: `Release ${r.slug}, Kaufadresse`, url: r.buyUrl })
  }
  return liste
}

/** DD-29: Ein Weg führt in die Suche eines Anbieters oder einer Suchmaschine statt auf die Seite des Titels (`istSuchadresse`, dieselbe Messung wie `pillenZiel`). */
export function wegIstSuchadresse(b: Bestand): Regel {
  const adressen = wegAdressen(b.titles, b.releases)
  const treffer = adressen.filter((a) => istSuchadresse(a.url)).map((a): Treffer => ({ schluessel: a.schluessel, text: `${a.wo}: ${a.url.slice(0, 110)}`, ort: a.ort }))
  return regel('DD-29', 'Weg führt in eine Suche', 'Pille öffnet die Suche eines Anbieters statt des Titels', adressen.length, treffer)
}

/** DD-30 (nur Messung, Bestandsliste): Abo-Weg mit „deutsch“, aber ohne Beleg (`dubBeleg`) und ohne ausgewiesene Ableitung (`dubAbgeleitet`). Beleg aus deutscher Quelle: Hand, Meldung, Katalog, Tonspur; die Kennzeichen „an dieser Seite nicht geprüft“ (`anderswo`, `netflix-eigen`) zählen als ausgewiesen. */
export function aboWegOhneBeleg(b: Bestand): Regel {
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const t of b.titles) for (const s of t.streams ?? []) {
    if (s.dub !== true || s.zugang !== 'abo') continue
    geprueft++
    if (!s.dubBeleg && !s.dubAbgeleitet) treffer.push({ schluessel: `${t.id}|${s.platform}`, text: `${titelName(t)}: ${s.platform}-Abo mit deutschem Ton, aber ohne Beleg und ohne Ableitung`, ort: `/t/${t.slug}/` })
  }
  return regel('DD-30', 'Abo-Weg mit „deutsch“ ohne Beleg', 'Seite behauptet deutschen Ton ohne Quelle (Messung, kein Urteil)', geprueft, treffer)
}

/**
 * DD-31: Ein Katalog-Beleg von Hand (`data/katalog-release-von-hand.yaml`, Art komplett oder beobachtet) steht für ein Release, das als `available-from`
 * („im Angebot seit“) geführt wird: `mitErscheinungsdatum` in `shared/katalog-release.ts` schließt es aus, der Beleg wirkt nie, die Kachel sagt „Vermutlich“ oder nichts.
 * Slugs ohne Release (Quarantäne) prüft `check:katalog-release-bestand`.
 */
export function katalogBelegWirktNicht(b: Bestand): Regel {
  const rel = new Map(b.releases.map((r) => [r.slug, r]))
  const treffer: Treffer[] = []
  const belege = (b.katalogBelege ?? []).filter((e) => e.art !== 'teil' && rel.has(e.slug))
  for (const e of belege) {
    const r = rel.get(e.slug)!
    if (istNurImAngebot(r)) treffer.push({ schluessel: e.slug, text: `${r.name} (${e.slug}): Katalog-Beleg „${e.art}“ steht in der Handdatei, das Release ist „im Angebot seit“ (available-from), der Beleg wirkt nicht`, ort: `/r/${e.slug}/` })
  }
  return regel('DD-31', 'Katalog-Beleg wirkt nicht', 'Kachel sagt nicht „Alle N Folgen auf einmal“, obwohl es belegt ist', belege.length, treffer)
}

/**
 * DD-32: Ein `batch`-Release steht als „im Angebot seit“ (`available-from`), und die deutsche Erstausgabe des Titels (`deErstausgabe.von`) fällt auf denselben Tag:
 * der Tag ist dann der Start der deutschen Fassung, nicht nur ein Katalogstempel. Folge: die Folgen zählen weder als erschienen noch als Katalog-Release.
 * Kein Fund: Der Bau hat den Tag schon als Erstausgabe erkannt (`erstausgabe`), oder die Erstausgabe nennt einen Zeitraum (`bis` nach `von`): dann kamen die
 * Folgen über Wochen, und der erste Tag ist nicht der Tag aller Folgen.
 * Jeder Fund ist an seiner Quelle zu prüfen (Skill `synchro-belegen`): Starttermin → `dateMeaning` richtigstellen; „ab sofort im Angebot“ → belassen und vermerken.
 */
export function erstausgabeAmSelbenTag(b: Bestand): Regel {
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const batch = b.releases.filter((r) => r.releaseType === 'batch' && r.dateMeaning === 'available-from')
  const treffer: Treffer[] = []
  for (const r of batch) {
    const t = titel.get(r.titleId)
    const tag = r.schedule?.firstEpisodeDate
    const erst = t?.deErstausgabe
    if (!t || !erst?.von || r.erstausgabe || (erst.bis && erst.bis > erst.von)) continue
    if (erst.von === tag) treffer.push({ schluessel: r.slug, text: `${r.name} (${r.slug}): „im Angebot seit“ ${tag}, deutsche Erstausgabe am selben Tag${erst.publisher ? ` (${erst.publisher})` : ''}`, ort: `/r/${r.slug}/` })
  }
  return regel('DD-32', 'Im Angebot seit = Tag der deutschen Erstausgabe', 'Folgen zählen nicht als erschienen, obwohl der Tag der Start der deutschen Fassung ist', batch.length, treffer)
}
