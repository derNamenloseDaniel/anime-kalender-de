/**
 * Urteil der Lighthouse-Messung als reine Funktionen (`lighthouse-messen.mjs`): Median je Seite und Kennzahl, Vergleich mit
 * `tools/lighthouse-grenzen.mjs` und die Ratschen-Prüfung (eine Grenze darf nur strenger werden als auf main).
 */

/** Kennzahlen mit Obergrenze (kleiner ist besser) und Kategorien mit Untergrenze (Punkte 0–100, größer ist besser). */
export const HOECHSTENS = ['lcp', 'cls', 'tbt', 'bytes']
export const MINDESTENS = ['performance', 'accessibility', 'best-practices', 'seo']

/**
 * TBT und Performance hängen am Runner (benchmarkIndex, Median der Läufe; Herleitung: docs/wissen/betrieb/tbt-auf-den-runner-normiert-21-11-2026-nachlauf-datenbank.md, „TBT auf den Runner normiert“).
 * Die Grundgrenze (`tbt`) gilt für schnelle Runner (≥ 3250), `tbt-mittel` ab 2750, `tbt-langsam` darunter; fehlt eine Bandgrenze, gilt die Grundgrenze.
 */
export const NORMIERT = ['tbt', 'performance']
const BAENDER = [{ ab: 3250, suffix: '' }, { ab: 2750, suffix: '-mittel' }, { ab: 0, suffix: '-langsam' }]
const bandSuffix = (benchmark) => BAENDER.find((b) => benchmark >= b.ab)?.suffix ?? '-langsam'
const grundname = (k) => k.replace(/-(mittel|langsam)$/, '')

/** Die Grenze einer Kennzahl für einen Runner dieser Geschwindigkeit. */
export function grenzeFuer(k, grenze, benchmark) {
  return NORMIERT.includes(k) ? (grenze[k + bandSuffix(benchmark)] ?? grenze[k]) : grenze[k]
}

/** Die Kennzahlen eines Lighthouse-Berichts (JSON der CLI). */
export function kennzahlen(bericht) {
  const a = (id) => bericht.audits?.[id]?.numericValue
  const k = (id) => (bericht.categories?.[id]?.score == null ? undefined : Math.round(bericht.categories[id].score * 100))
  return {
    lcp: Math.round(a('largest-contentful-paint')),
    cls: Math.round(a('cumulative-layout-shift') * 1000) / 1000,
    tbt: Math.round(a('total-blocking-time')),
    bytes: Math.round(a('total-byte-weight')),
    ...Object.fromEntries(MINDESTENS.map((id) => [id, k(id)])),
    // Rechnergeschwindigkeit laut Lighthouse: TBT skaliert mit ihr (gleicher Code, zwei Runner: TBT 228 und 591 ms, 18.11.2026); wählt das Grenzband.
    benchmark: Math.round(bericht.environment?.benchmarkIndex ?? 0),
  }
}

/** Die größten Anfragen eines Berichts (URL, übertragene Bytes), absteigend; so lassen sich die Byte-Stufen eines Ausreißers benennen. */
export function groessteAnfragen(bericht, anzahl = 20) {
  const items = bericht.audits?.['network-requests']?.details?.items ?? []
  return items
    .filter((i) => typeof i.transferSize === 'number')
    .map((i) => ({ url: i.url, bytes: i.transferSize }))
    .sort((x, y) => y.bytes - x.bytes)
    .slice(0, anzahl)
}

/** Datendatei im Sinn des Cache-Gipfels: JSON-Adresse (ohne Abfrageteil) mit unkomprimierter Größe ab dieser Grenze. */
export const GROSSE_DATEI_BYTES = 100000

/**
 * Gemessener LCP und die Bytes der Anfragen davor (Lauf-Auswertung, kein Urteil: `GRENZEN` bleiben am simulierten `kennzahlen().lcp`).
 * `lcp` ist `observedLargestContentfulPaint` (ms nach Navigationsbeginn); „davor“ heißt `networkRequestTime` ≤ `lcp`. Fehlt der gemessene
 * Wert, bleiben `lcp` und `bytesDavor` leer (nie 0) und der Cache-Gipfel wird über alle Anfragen gesucht.
 * `cacheGipfel`: eine große JSON-Datei kam mit `transferSize` 0 (Befund Q9k, `#/datenbank`: simulierter LCP dann ≈ 5 s, sonst ≈ 11,8 s; der gemessene LCP bleibt bei beiden unter 1,2 s).
 */
export function gemessenerLcp(bericht) {
  const roh = bericht.audits?.metrics?.details?.items?.[0]?.observedLargestContentfulPaint
  const lcp = typeof roh === 'number' ? Math.round(roh) : undefined
  const items = (bericht.audits?.['network-requests']?.details?.items ?? []).filter((i) => typeof i.transferSize === 'number')
  const davor = lcp === undefined ? items : items.filter((i) => i.networkRequestTime <= lcp)
  const cacheGipfel = davor.some((i) => i.transferSize === 0 && i.resourceSize >= GROSSE_DATEI_BYTES && /\.json(\?|$)/.test(i.url))
  return { lcp, bytesDavor: lcp === undefined ? undefined : davor.reduce((s, i) => s + i.transferSize, 0), cacheGipfel }
}

/** Eine Zeile je Lauf für das Protokoll: gemessener LCP, Bytes davor, Cache-Gipfel gekennzeichnet. */
export function gemessenZeile(g) {
  const lcp = g.lcp === undefined ? 'nicht gemessen' : `${g.lcp} ms`
  const bytes = g.bytesDavor === undefined ? '–' : `${Math.round(g.bytesDavor / 1024)} KB`
  return `gemessener LCP ${lcp}, davor angefragt ${bytes}${g.cacheGipfel ? ' [Cache-Gipfel: große JSON-Datei mit transferSize 0]' : ''}`
}

/** Höchstzahl der Zeilen je Seite und Lauf im Protokoll der angeforderten Datendateien. */
export const DATEN_ZEILEN = 15

/**
 * Die Anfragen eines Berichts an `data/` (Pfad ab `data/` ohne Abfrageteil, übertragene Bytes), absteigend, höchstens `anzahl`.
 * Ohne Größe (nie fertig) weggelassen; `transferSize` 0 (aus dem Cache) bleibt drin. So steht im Protokoll, ob eine Datei überhaupt angefordert wurde
 * (Befund N-12: `ohne-synchro.json` wurde in der Datenbank-Ansicht gar nicht angefordert, die Summen allein ließen das offen).
 */
export function datenAnfragen(bericht, anzahl = DATEN_ZEILEN) {
  const items = bericht.audits?.['network-requests']?.details?.items ?? []
  return items
    .filter((i) => typeof i.transferSize === 'number')
    .map((i) => ({ pfad: /\/(data\/[^?#]*)/.exec(i.url ?? '')?.[1], bytes: i.transferSize }))
    .filter((i) => i.pfad)
    .sort((x, y) => y.bytes - x.bytes)
    .slice(0, anzahl)
}

/** Protokollzeilen eines Laufs: Kopf mit Seite, Lauf und Anzahl, je Datei eine Zeile; ohne Anfrage unter `data/` sagt der Kopf es. */
export function datenZeilen(seite, lauf, daten) {
  const kopf = daten.length ? `${seite} Lauf ${lauf} data/: ${daten.length} Anfragen` : `${seite} Lauf ${lauf} data/: keine Anfrage`
  return [kopf, ...daten.map((d) => `  ${d.pfad}: ${d.bytes} B`)].join('\n')
}

const median = (zahlen) => [...zahlen].sort((x, y) => x - y)[Math.floor(zahlen.length / 2)]

/** Median je Kennzahl über die Läufe einer Seite; Bytes: Minimum, denn Nachlader kommen je nach Messende als feste Stufen obendrauf (Bericht 19.11.2026). */
export function mediane(laeufe) {
  return Object.fromEntries([...HOECHSTENS, ...MINDESTENS, 'benchmark'].map((k) => [k, k === 'bytes' ? Math.min(...laeufe.map((l) => l[k])) : median(laeufe.map((l) => l[k]))]))
}

/** Verstöße einer Seite gegen ihre Grenzen; fehlt eine Grenze oder ein Messwert, ist das selbst ein Verstoß (nie still grün). */
export function verstoesse(seite, wert, grenze) {
  if (!grenze) return [`${seite}: keine Grenzen`]
  const aus = []
  const normiert = Object.keys(grenze).some((k) => k !== grundname(k))
  if (normiert && !(wert.benchmark > 0)) aus.push(`${seite}: benchmark nicht gemessen`)
  for (const k of [...HOECHSTENS, ...MINDESTENS]) {
    const w = wert[k]
    const g = grenzeFuer(k, grenze, wert.benchmark)
    const band = normiert && NORMIERT.includes(k) ? ` [benchmark ${wert.benchmark}]` : ''
    if (typeof w !== 'number' || Number.isNaN(w)) aus.push(`${seite}: ${k} nicht gemessen`)
    else if (typeof g !== 'number') aus.push(`${seite}: ${k} ohne Grenze`)
    else if (HOECHSTENS.includes(k) ? w > g : w < g) aus.push(`${seite}: ${k} ${w} ${HOECHSTENS.includes(k) ? '>' : '<'} ${g}${band}`)
  }
  return aus
}

/**
 * Ratsche: Grenzen, die gegenüber dem Stand auf main gelockert wurden (Obergrenze höher, Untergrenze tiefer). Ohne Basis keine Prüfung.
 * Durch kommt nur ein Schritt, der genau so in `erlaubt` steht (`LOCKERUNGEN` aus `lighthouse-grenzen.mjs`) und dessen `datum` höchstens
 * `LOCKERUNG_TAGE` vor `heute` liegt — ein alter Eintrag ließe sonst einen späteren Rückschritt auf denselben Wert still durch.
 */
export const LOCKERUNG_TAGE = 14

export function gelockert(neu, alt, erlaubt = [], heute = new Date()) {
  if (!alt) return []
  const ab = heute.getTime() - LOCKERUNG_TAGE * 86400000
  erlaubt = erlaubt.filter((e) => Date.parse(e.datum) >= ab)
  const aus = []
  for (const [profil, seiten] of Object.entries(alt)) {
    if (typeof seiten !== 'object' || !seiten) continue
    for (const [seite, grenzen] of Object.entries(seiten)) {
      for (const [k, g] of Object.entries(grenzen)) {
        const n = neu?.[profil]?.[seite]?.[k]
        if (n === undefined) aus.push(`${profil}/${seite}/${k}: entfernt (main ${g})`)
        else if ((HOECHSTENS.includes(grundname(k)) ? n > g : n < g) && !erlaubt.some((e) => e.profil === profil && e.seite === seite && e.grenze === k && e.von === g && e.auf === n)) aus.push(`${profil}/${seite}/${k}: ${g} → ${n}`)
      }
    }
  }
  return aus
}

const zelle = (k, w) => (w === undefined ? '–' : k === 'bytes' ? `${Math.round(w / 1024)} KB` : String(w))

/** Markdown-Tabelle: je Seite Median und Grenze (für den Runner dieses Laufs), zuletzt dessen benchmark. */
export function tabelle(ergebnis, grenzen) {
  const kopf = ['Seite', ...HOECHSTENS, ...MINDESTENS, 'benchmark']
  const zeilen = [`| ${kopf.join(' | ')} |`, `|${kopf.map(() => '---').join('|')}|`]
  for (const [seite, wert] of Object.entries(ergebnis)) {
    const g = grenzen?.[seite] ?? {}
    const zellen = [...HOECHSTENS, ...MINDESTENS].map((k) => `${zelle(k, wert[k])} (${HOECHSTENS.includes(k) ? '≤' : '≥'} ${zelle(k, grenzeFuer(k, g, wert.benchmark))})`)
    zeilen.push(`| ${seite} | ${[...zellen, zelle('benchmark', wert.benchmark)].join(' | ')} |`)
  }
  return zeilen.join('\n')
}

/** Höchstzahl der Abrufe bis zum LCP im Protokoll je Seite und Lauf. */
export const FRUEH_ZEILEN = 5

/** Audits, die den LCP-Knoten tragen: ab Lighthouse 13 `lcp-breakdown-insight` (ersetzt das ältere Audit), davor `largest-contentful-paint-element`. */
const LCP_ELEMENT_AUDITS = ['lcp-breakdown-insight', 'largest-contentful-paint-element']

/** Text eines Knotens: Selektor, sonst Knotenbeschreibung, sonst `undefined`. */
const knotenText = (knoten) => {
  const text = knoten?.selector || knoten?.nodeLabel
  return typeof text === 'string' && text ? text : undefined
}

/**
 * Das LCP-Element laut Bericht (N-236, N-247): Selektor, sonst Knotenbeschreibung, sonst `undefined` (nie erfunden).
 * Lighthouse 13.6 legt es in `lcp-breakdown-insight` als Listeneintrag `{ type: 'node', selector, nodeLabel, … }` neben die Tabelle der Teilzeiten;
 * Lighthouse ≤ 12 hatte `largest-contentful-paint-element` mit Tabelle in Tabelle (`items[0].items[0].node`), noch ältere Berichte flach (`items[0].node`).
 */
export function lcpElement(bericht) {
  const eintraege = LCP_ELEMENT_AUDITS.flatMap((id) => bericht.audits?.[id]?.details?.items ?? [])
  return eintraege.map((e) => knotenText(e?.type === 'node' ? e : (e?.items?.[0]?.node ?? e?.node))).find((text) => text !== undefined)
}

/**
 * Die größten Netzabrufe bis zum gemessenen LCP (N-236): URL ohne Abfrage- und Fragmentteil, übertragene Bytes, Ende (`networkEndTime`, ms, gerundet),
 * absteigend nach Bytes, höchstens `anzahl`. „Bis zum LCP“ heißt `networkRequestTime` ≤ `observedLargestContentfulPaint` (wie `gemessenerLcp`);
 * fehlt der gemessene Wert, zählen alle Abrufe. Abrufe ohne Größe (nie fertig) fehlen; fehlt nur das Ende, bleibt `endeMs` leer.
 */
export function fruehAnfragen(bericht, anzahl = FRUEH_ZEILEN) {
  const roh = bericht.audits?.metrics?.details?.items?.[0]?.observedLargestContentfulPaint
  const items = (bericht.audits?.['network-requests']?.details?.items ?? []).filter((i) => typeof i.transferSize === 'number')
  return items
    .filter((i) => typeof roh !== 'number' || i.networkRequestTime <= Math.round(roh))
    .map((i) => ({ url: String(i.url ?? '').replace(/[?#].*$/, ''), bytes: i.transferSize, endeMs: typeof i.networkEndTime === 'number' ? Math.round(i.networkEndTime) : undefined }))
    .sort((x, y) => y.bytes - x.bytes)
    .slice(0, anzahl)
}

/** Ursache des LCP eines Berichts: Element und frühe Abrufe (reine Ausgabe, kein Urteil). */
export const lcpUrsache = (bericht) => ({ element: lcpElement(bericht), abrufe: fruehAnfragen(bericht) })

/** Protokollzeilen eines Laufs: LCP-Element (oder „nicht im Bericht“), dann je Abruf eine Zeile mit Bytes und Ende. */
export function ursacheZeilen(seite, lauf, ursache) {
  const kopf = `${seite} Lauf ${lauf} LCP-Element: ${ursache.element ?? 'nicht im Bericht'}`
  const abrufe = ursache.abrufe.length ? `${seite} Lauf ${lauf} größte Abrufe bis LCP: ${ursache.abrufe.length}` : `${seite} Lauf ${lauf} größte Abrufe bis LCP: keine`
  return [kopf, abrufe, ...ursache.abrufe.map((a) => `  ${a.url}: ${a.bytes} B, Ende ${a.endeMs === undefined ? '–' : `${a.endeMs} ms`}`)].join('\n')
}

/** Höchstzahl der Glieder der kritischen Kette je Seite und Lauf in der Zeitleiste. */
export const KETTE_ZEILEN = 8

/** Teilzeiten des LCP in Berichtsreihenfolge: Schlüssel im Audit, Beschriftung im Protokoll. */
const LCP_PHASEN = [['timeToFirstByte', 'TTFB'], ['resourceLoadDelay', 'Ladeverzug'], ['resourceLoadDuration', 'Ladedauer'], ['elementRenderDelay', 'Renderverzug']]

/**
 * Teilzeiten des LCP (ms, gerundet) aus der Tabelle des Audits `lcp-breakdown-insight`; `undefined`, wenn der Bericht die Tabelle nicht trägt (nie 0).
 * Ein Teil, den Lighthouse weglässt (Text-LCP ohne Abruf: kein Ladeverzug, keine Ladedauer), fehlt auch hier als Schlüssel.
 */
export function lcpPhasen(bericht) {
  const tab = (bericht.audits?.['lcp-breakdown-insight']?.details?.items ?? []).find((e) => e?.type === 'table')
  if (!tab?.items?.length) return undefined
  const phasen = {}
  for (const [id] of LCP_PHASEN) {
    const zeile = tab.items.find((i) => i.subpart === id)
    if (typeof zeile?.duration === 'number') phasen[id] = Math.round(zeile.duration)
  }
  return Object.keys(phasen).length ? phasen : undefined
}

/** Adresse für das Protokoll: ohne Abfrage- und Fragmentteil, ohne Ursprung (Pfad), über 80 Zeichen in der Mitte gekürzt. */
export function kurzeUrl(url) {
  const pfad = String(url ?? '').replace(/[?#].*$/, '').replace(/^[a-z]+:\/\/[^/]+/i, '') || '/'
  return pfad.length > 80 ? `${pfad.slice(0, 40)}…${pfad.slice(-39)}` : pfad
}

/** Die längste Kette des Abhängigkeitsbaums: je Ebene das Kind mit `isLongest`, sonst das mit dem spätesten Ende. */
function laengsteKette(knoten) {
  const aus = []
  let ebene = Object.values(knoten ?? {})
  while (ebene.length) {
    const naechster = ebene.find((k) => k.isLongest) ?? [...ebene].sort((x, y) => (y.navStartToEndTime ?? 0) - (x.navStartToEndTime ?? 0))[0]
    aus.push(naechster)
    ebene = Object.values(naechster.children ?? {})
  }
  return aus
}

/**
 * Die längste kritische Kette (Audit `network-dependency-tree-insight`, beobachtet) mit Start, Ende und Vorrang je Glied aus `network-requests`
 * (Zuordnung über die volle Adresse; ohne Treffer bleiben die drei leer, nie 0). `navEndeMs` ist das Ende laut Baum (ab Navigationsbeginn).
 * Höchstens `anzahl` Glieder; `undefined`, wenn der Bericht keinen Baum trägt. Die simulierten Lantern-Zeiten stehen nicht im JSON-Bericht.
 */
export function kritischeKette(bericht, anzahl = KETTE_ZEILEN) {
  const baum = (bericht.audits?.['network-dependency-tree-insight']?.details?.items ?? []).map((e) => e?.value).find((v) => v?.type === 'network-tree')
  if (!baum) return undefined
  const abrufe = new Map((bericht.audits?.['network-requests']?.details?.items ?? []).map((i) => [i.url, i]))
  const zahl = (w) => (typeof w === 'number' ? Math.round(w) : undefined)
  return laengsteKette(baum.chains).slice(0, anzahl).map((k) => {
    const a = abrufe.get(k.url)
    return { url: kurzeUrl(k.url), bytes: k.transferSize, startMs: zahl(a?.networkRequestTime), endeMs: zahl(a?.networkEndTime), vorrang: a?.priority, navEndeMs: zahl(k.navStartToEndTime) }
  })
}

/** Zeitleiste eines Berichts (nur mit `--zeitleiste`): LCP-Teilzeiten und längste kritische Kette; fehlende Angaben bleiben `undefined`. */
export const zeitleiste = (bericht) => ({ phasen: lcpPhasen(bericht), kette: kritischeKette(bericht) })

/** Protokollzeilen eines Laufs: Kopf (beobachtet, nicht simuliert), Teilzeiten, Kette; fehlt eine Angabe, steht dort „Zeitleiste nicht im Bericht“. */
export function zeitleisteZeilen(seite, lauf, z) {
  const praefix = `${seite} Lauf ${lauf} Zeitleiste`
  const ms = (w) => (w === undefined ? '–' : `${w} ms`)
  const phasen = z.phasen ? LCP_PHASEN.map(([id, name]) => `${name} ${ms(z.phasen[id])}`).join(', ') : 'Zeitleiste nicht im Bericht'
  const kette = z.kette
    ? [`${praefix} kritische Kette: ${z.kette.length} Glieder`, ...z.kette.map((k) => `  ${k.url}: Start ${ms(k.startMs)}, Ende ${ms(k.endeMs)}, Vorrang ${k.vorrang ?? '–'}, ${k.bytes ?? '–'} B, Kettenende ${ms(k.navEndeMs)}`)]
    : [`${praefix} kritische Kette: Zeitleiste nicht im Bericht`]
  return [`${praefix} (beobachtet; die simulierte Lantern-Zeitleiste steht nicht im JSON-Bericht)`, `${praefix} LCP-Phasen: ${phasen}`, ...kette].join('\n')
}
