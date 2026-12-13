/**
 * **Namensgleichheiten im Bestand** (N-334, 13.12.2026; Anlass: die Zahlen zu PR 6701 „findeTitel nimmt bei gleichem Namen nicht mehr still den
 * ersten Titel“ wurden mehrfach von Hand erhoben). Misst, wie viele Titel nach derselben Normalisierung wie `findeTitel` (`norm` aus
 * `pipeline/lib/titel-name-trifft.ts`: Kleinbuchstaben, nur a–z und 0–9) denselben Namen tragen, und wie oft ein Artikelname in den Vorschlägen
 * oder Meldungen auf so eine Gruppe trifft. Reines Lesewerkzeug, kein Abruf, schreibt nichts.
 *
 * Eine Gruppe = ein normalisierter Name (Deutsch, Englisch oder Romaji eines Titels) mit mindestens zwei verschiedenen Kennungen. Je Gruppe:
 * - `gleicheReihe`: alle Glieder haben dieselbe Reihe (`franchiseId`, sonst die eigene Kennung — wie `reihe` in 6701),
 * - `formatVerschieden`: mehr als ein `format` (fehlendes Format zählt als „?“),
 * - `jahrGleich`: alle Glieder haben dasselbe `jpYear` (fehlendes Jahr zählt als „?“).
 * Treffer: die Namen in »Guillemets« (`artikelNamen`) von `articleTitle` in `data/proposals/*.json` (alle Listen der Datei, jeder Eintrag mit
 * `articleTitle`) und von `titel` in `public/data/meldungen.json`; ein Artikel trifft „über den Namen“, wenn mindestens ein Name genau auf einen Gruppenschlüssel fällt, und „über die gesetzte Kennung“,
 * wenn sein `titleId` zu einem Glied einer Gruppe gehört (so zählten die Zahlen zu 6701 die Meldungen).
 *
 * Aufruf: `node tools/namensgleich-bestand.mjs [--json]`; Wurzel ist `AK_ROOT`, sonst das Arbeitsverzeichnis.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { artikelNamen, norm } from '../pipeline/lib/titel-name-trifft.ts'

const reiheVon = (t) => t.franchiseId ?? t.id
const einzigartig = (liste) => new Set(liste).size

/** Alle normalisierten Namen mit mindestens zwei verschiedenen Titelkennungen, sortiert nach Schlüssel (Reihenfolge der Eingabe egal). */
export function namensGruppen(titel) {
  const nachName = new Map()
  for (const t of titel) {
    for (const n of [t.titleDe, t.titleEn, t.titleRomaji]) {
      const k = n ? norm(n) : ''
      if (!k) continue
      if (!nachName.has(k)) nachName.set(k, new Map())
      nachName.get(k).set(t.id, t)
    }
  }
  const gruppen = []
  for (const [name, glieder] of nachName) {
    if (glieder.size < 2) continue
    const liste = [...glieder.values()].sort((a, b) => a.id - b.id)
    gruppen.push({
      name,
      ids: liste.map((t) => t.id),
      formate: liste.map((t) => t.format ?? '?'),
      jahre: liste.map((t) => t.jpYear ?? '?'),
      gleicheReihe: einzigartig(liste.map(reiheVon)) === 1,
      formatVerschieden: einzigartig(liste.map((t) => t.format ?? '?')) > 1,
      jahrGleich: einzigartig(liste.map((t) => t.jpYear ?? '?')) === 1,
    })
  }
  return gruppen.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

/** Welche Artikel (`{ quelle, text }`) treffen mit einem Namen in Guillemets eine Gruppe? Rückgabe je Quelle: gesamt, Treffer mit Namen und Schlüsseln. */
export function trefferJeQuelle(gruppen, artikel) {
  const schluessel = new Set(gruppen.map((g) => g.name))
  const kennungen = new Set(gruppen.flatMap((g) => g.ids))
  const je = new Map()
  for (const a of artikel) {
    if (!je.has(a.quelle)) je.set(a.quelle, { quelle: a.quelle, gesamt: 0, treffer: [], ueberKennung: [] })
    const eintrag = je.get(a.quelle)
    eintrag.gesamt++
    const namen = [...new Set(artikelNamen(a.text).map(norm))].filter((k) => schluessel.has(k))
    if (namen.length) eintrag.treffer.push({ text: a.text, gruppen: namen })
    if (kennungen.has(a.titleId)) eintrag.ueberKennung.push({ text: a.text, titleId: a.titleId })
  }
  return [...je.values()].sort((a, b) => (a.quelle < b.quelle ? -1 : 1))
}

/** Die Zähltafel der Gruppen: alle Titel in Gruppen, Gruppen gesamt, in einer Reihe, mit verschiedenem Format, ohne Jahresunterschied. */
export function zaehlen(gruppen) {
  return {
    gruppen: gruppen.length,
    titel: einzigartig(gruppen.flatMap((g) => g.ids)),
    gleicheReihe: gruppen.filter((g) => g.gleicheReihe).length,
    formatVerschieden: gruppen.filter((g) => g.formatVerschieden).length,
    jahrGleich: gruppen.filter((g) => g.jahrGleich).length,
  }
}

/** Alle Artikel einer Vorschlagsdatei: jeder Eintrag mit `articleTitle` in irgendeiner Liste der obersten Ebene. */
export function vorschlagsArtikel(inhalt, datei) {
  const listen = Array.isArray(inhalt) ? [inhalt] : Object.values(inhalt ?? {}).filter(Array.isArray)
  return listen.flat().filter((e) => typeof e?.articleTitle === 'string').map((e) => ({ quelle: datei, text: e.articleTitle, titleId: e.titleId }))
}

/** Liest Titel (Hauptbestand und Katalog ohne Synchro, wie `meldungenAus` sie bekommt), Vorschläge und Meldungen unter `wurzel` und misst alles. */
export function messen(wurzel) {
  const lies = (p) => JSON.parse(readFileSync(join(wurzel, p), 'utf8'))
  const gruppen = namensGruppen([...lies('public/data/titles.json'), ...lies('public/data/ohne-synchro.json')])
  const artikel = []
  for (const d of readdirSync(join(wurzel, 'data/proposals')).filter((f) => f.endsWith('.json')).sort()) {
    artikel.push(...vorschlagsArtikel(lies(`data/proposals/${d}`), `data/proposals/${d}`))
  }
  for (const m of lies('public/data/meldungen.json')) if (typeof m?.titel === 'string') artikel.push({ quelle: 'public/data/meldungen.json', text: m.titel, titleId: m.titleId })
  return { zaehlen: zaehlen(gruppen), gruppen, quellen: trefferJeQuelle(gruppen, artikel) }
}

/** Lesbare Fassung: Zähltafel, Treffer je Quelle (Datei: Treffer von gesamt). */
export function alsText(ergebnis) {
  const z = ergebnis.zaehlen
  const zeilen = [
    `${z.gruppen} normalisierte Namen mit mehreren Kennungen (${z.titel} Titel)`,
    `  davon innerhalb einer Reihe: ${z.gleicheReihe}`,
    `  davon mit verschiedenem Format: ${z.formatVerschieden}`,
    `  davon ohne Jahresunterschied: ${z.jahrGleich}`,
    'Treffer in Artikelnamen (Namen in Guillemets):',
  ]
  for (const q of ergebnis.quellen) zeilen.push(`  ${q.quelle}: ${q.treffer.length} von ${q.gesamt} über den Namen, ${q.ueberKennung.length} von ${q.gesamt} über die gesetzte Kennung`)
  return zeilen.join('\n')
}

if (process.argv[1]?.endsWith('namensgleich-bestand.mjs')) {
  const ergebnis = messen(process.env.AK_ROOT ?? process.cwd())
  console.log(process.argv.includes('--json') ? JSON.stringify(ergebnis, null, 2) : alsText(ergebnis))
}
