/**
 * Quell-Einträge eines Titels auf den Stand von main zurücksetzen (22.12.2026, für `tools/sammel-zurueckhalten.mjs`).
 *
 * Welche Datei ihre Einträge wonach führt, steht hier fest; eine Datei, die fehlt, wird nie angefasst: Trägt sie die Schuld, bleibt der Probebau rot
 * und der PR liegen. Nach Titelkennung gilt `HERKUNFT` (`tools/sammler-herkunft.mjs`) plus `NACH_KENNUNG`, nach Adresse `NACH_ADRESSE` — dort zählt nur die
 * ganze Adresse. Eine Adresse kann mehreren Titeln gehören (Serienseite, Sammelartikel); wie vielen, steht am Ergebnis (`weitere`).
 * Nach aniSearch-Seite (`NACH_SEITE`) und nach den Titeln, die sie tragen (`NACH_TRAEGER`): Dieselbe Marke „Deutsch“ steht in drei Dateien, teils unter der Seite,
 * teils unter dem AniList-Titel; zurück geht sie nur überall zugleich, sonst stünde der Titel halb im alten Stand.
 *
 * Ein Sammelartikel nennt viele Titel (`teile`): Zurückgesetzt werden nur die Teile mit dem Namen des Titels, der übrige Artikel geht durch. Trägt kein Teil
 * seinen Namen, bleibt der ganze Artikel draußen, und `weitere` zählt seine anderen Teile.
 */
import { HERKUNFT } from './sammler-herkunft.mjs'

/* Gemessen 22.12.2026 gegen titles.json, ohne-synchro.json und cartoons.json: 100 % der Schlüssel sind Titelkennungen. Die Cartoon-Dateien (24.12.2026, 987 und 368 Schlüssel) führen nur Cartoons. */
const NACH_KENNUNG = [
  { datei: 'data/cartoons.json', schluessel: true },
  { datei: 'data/animationsfilme.json', schluessel: true },
  { datei: 'data/cartoon-folgen.json', schluessel: true },
  { datei: 'data/tmdb-poster.json', schluessel: true },
  { datei: 'data/tmdb-poster-grund.json', schluessel: true },
  { datei: 'data/tmdb-folgen-404.json', schluessel: true },
  { datei: 'data/motn-tonspur.json', feld: 'titleId' },
  { datei: 'data/proposals/aussagen.json', unter: 'aussagen', feld: 'ergebnis.zuordnung.anilistId' },
]
const NACH_ADRESSE = [
  { datei: 'data/crunchyroll-offene.json', schluessel: true },
  { datei: 'data/crunchyroll-dub.json', unter: 'serien', feld: 'url' },
  { datei: 'data/akibapass-sprache.json', unter: 'seiten', schluessel: true },
  { datei: 'data/youtube-befunde.json', schluessel: true },
  { datei: 'data/youtube-check.json', schluessel: true },
  { datei: 'data/beleg-lesungen.json', schluessel: true },
  { datei: 'data/proposals/anime2you.json', unter: 'proposals', feld: 'articleUrl', teile: 'sammel' },
  { datei: 'data/proposals/anime2you-extraktion.json', unter: 'vorschlaege', feld: 'quelle' },
]
/* 25.12.2026, PR 8107: Der Tagesfund blieb an einem Titel liegen, dessen einzige Änderung in diesen Dateien stand. */
const NACH_SEITE = [
  { datei: 'data/anisearch-dub-ids.json', schluessel: true },
  { datei: 'data/anisearch-eintraege.json', schluessel: true },
]
const NACH_TRAEGER = [
  { datei: 'data/anisearch-dubs.json', schluessel: true },
  { datei: 'data/anisearch.json', schluessel: true },
]
const mitNach = (formen, nach) => formen.map((f) => ({ ...f, nach }))
export const FORMEN = [...mitNach([...HERKUNFT, ...NACH_KENNUNG], 'kennung'), ...mitNach(NACH_ADRESSE, 'adresse'), ...mitNach(NACH_SEITE, 'seite'), ...mitNach(NACH_TRAEGER, 'traeger')]

const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const feldwert = (eintrag, pfad) => pfad.split('.').reduce((w, teil) => w?.[teil], eintrag)

/** Je Art der Zuordnung: Gehört der Wert `w` (Schlüssel oder Feld) zum Titel? */
const PASST = {
  kennung: ({ titleId }) => (w) => String(w) === String(titleId),
  adresse: ({ adressen = {} }) => (w) => Object.hasOwn(adressen, String(w)),
  seite: ({ seite }) => (w) => String(w) === String(seite?.id),
  traeger: ({ titleId, seite }) => (w) => [titleId, ...(seite?.titel ?? [])].some((id) => String(w) === String(id)),
}

/** Prüft je Eintrag (Schlüssel, Wert), ob er dem Titel gehört. */
function gehoertZu(form, titel) {
  const passt = PASST[form.nach](titel)
  return (k, v) => passt(form.schluessel ? k : feldwert(v, form.feld))
}

const schlicht = (name) => String(name).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Sammelartikel ohne die neuen Teile des Titels (die alten, falls es sie gab, bleiben); ohne passenden Teil der alte Artikel als Ganzes. */
function artikelZurueck(alt, neu, form, { namen = [] }) {
  const teile = neu[form.teile]
  if (!teile?.length) return { artikel: alt, weitere: undefined }
  const gesucht = new Set(namen.map(schlicht))
  const mein = (t) => gesucht.has(schlicht(t.titel))
  const meine = teile.filter(mein)
  const alte = (alt?.[form.teile] ?? []).filter(mein)
  if (!meine.length) return { artikel: alt, weitere: teile.length - 1 }
  if (gleich(meine, alte)) return { artikel: neu }
  return { artikel: { ...neu, [form.teile]: [...teile.filter((t) => !mein(t)), ...alte] }, weitere: meine.length - 1 }
}

/** Meldungen: je geändertem Artikel des Titels die Teile oder den ganzen Artikel zurück. */
function artikelListeZurueck(alt, neu, form, titel, mein) {
  const alte = new Map(alt.map((a) => [a[form.feld], a]))
  const betroffen = []
  const inhalt = neu.flatMap((a) => {
    const vorher = alte.get(a[form.feld])
    if (!mein(undefined, a) || gleich(a, vorher)) return [a]
    const { artikel, weitere } = artikelZurueck(vorher, a, form, titel)
    if (artikel && gleich(artikel, a)) return [a]
    betroffen.push([undefined, a, weitere])
    return artikel ? [artikel] : []
  })
  return betroffen.length ? { inhalt, betroffen } : null
}

/** Liste: die eigenen neuen Einträge weichen den alten, an deren Stelle; alles andere bleibt in seiner Reihenfolge. */
function listeZurueck(alt, neu, mein) {
  const meineAlten = alt.filter((v) => mein(undefined, v))
  const meineNeuen = neu.filter((v) => mein(undefined, v))
  if (gleich(meineAlten, meineNeuen)) return null
  const erste = neu.findIndex((v) => mein(undefined, v))
  const vorher = erste < 0 ? neu : neu.slice(0, erste)
  const nachher = erste < 0 ? [] : neu.slice(erste).filter((v) => !mein(undefined, v))
  return { inhalt: [...vorher, ...meineAlten, ...nachher], betroffen: [...meineAlten, ...meineNeuen].map((v) => [undefined, v]) }
}

/** Objekt: geänderte eigene Schlüssel bekommen den alten Wert, neue verschwinden, gelöschte kommen (am Ende) wieder. */
function objektZurueck(alt, neu, mein) {
  const betroffen = [...new Set([...Object.keys(neu), ...Object.keys(alt)])].filter((k) => mein(k, neu[k] ?? alt[k]) && !gleich(alt[k], neu[k]))
  if (!betroffen.length) return null
  const inhalt = { ...neu }
  for (const k of betroffen) {
    if (Object.hasOwn(alt, k)) inhalt[k] = alt[k]
    else delete inhalt[k]
  }
  return { inhalt, betroffen: betroffen.map((k) => [k, neu[k] ?? alt[k]]) }
}

/** Setzt in einer geparsten Datei die Einträge des Titels zurück; `null`: der Fund hat an ihnen nichts geändert. */
export function dateiZurueck(alt, neu, form, titel) {
  const [a, n] = form.unter ? [alt?.[form.unter], neu[form.unter]] : [alt, neu]
  if (!n || typeof n !== 'object') return null
  const mein = gehoertZu(form, titel)
  const e = form.teile ? artikelListeZurueck(a ?? [], n, form, titel, mein) : Array.isArray(n) ? listeZurueck(a ?? [], n, mein) : objektZurueck(a ?? {}, n, mein)
  if (!e) return null
  const werte = new Map(e.betroffen.map(([k, v, weitere]) => [String(form.schluessel ? k : feldwert(v, form.feld)), weitere]))
  return {
    inhalt: form.unter ? { ...neu, [form.unter]: e.inhalt } : e.inhalt,
    eintraege: [...werte].map(([w, weitere]) => ({ eintrag: w, weitere: weitere ?? (form.nach === 'adresse' ? titel.adressen[w] : 0) })),
  }
}

/** Schreibweise einer JSON-Datei, mit der sie Zeichen für Zeichen wieder entsteht; `undefined`: keine bekannte, die Datei bleibt unberührt. */
export function schreibweise(text) {
  const wert = JSON.parse(text)
  const ende = text.endsWith('\n') ? '\n' : ''
  for (const einzug of [0, 2, 1, 4]) {
    const schreibe = (w) => JSON.stringify(w, null, einzug) + ende
    if (schreibe(wert) === text) return schreibe
  }
  return undefined
}

/**
 * Setzt alle Titel der Liste in allen geänderten Dateien zurück. `lies(datei)` liefert `{ alt, neu }` als Text (`alt` null: neue Datei).
 * `ohneBeleg`: Titel, an denen der Fund keinen Eintrag geändert hat; `unberuehrt`: Dateien, die sich nicht treu schreiben lassen. Beides heißt: nicht zurückhalten.
 */
export function setzeZurueck({ titel, geaendert, lies }) {
  const schreiben = new Map()
  const belegt = new Map(titel.map((t) => [t.titleId, []]))
  const unberuehrt = []
  for (const form of FORMEN.filter((f) => geaendert.includes(f.datei))) {
    const { alt, neu } = lies(form.datei)
    const text = schreiben.get(form.datei) ?? neu
    if (text === null) {
      unberuehrt.push(form.datei)
      continue
    }
    const altWert = alt === null ? undefined : JSON.parse(alt)
    let wert = JSON.parse(text)
    let anders = false
    for (const t of titel) {
      const e = dateiZurueck(altWert, wert, form, t)
      if (!e) continue
      wert = e.inhalt
      anders = true
      belegt.get(t.titleId).push(...e.eintraege.map((x) => ({ datei: form.datei, ...x })))
    }
    if (!anders) continue
    const schreibe = schreibweise(neu)
    if (schreibe) schreiben.set(form.datei, schreibe(wert))
    else unberuehrt.push(form.datei)
  }
  return { schreiben, belegt, unberuehrt, ohneBeleg: [...belegt].filter(([, l]) => !l.length).map(([id]) => id) }
}
