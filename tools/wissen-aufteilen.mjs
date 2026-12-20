/**
 * Wissensdatei aufteilen (Auftrag wissen-aufteilen-1612; Daniel 16.12.2026: „alles was ausgelagert werden kann sollte ausgelagert werden,
 * und nur bei bedarf gelesen werden, selbes gilt für alle .md files die größer sind als 5kb“).
 *
 *   node tools/wissen-aufteilen.mjs <name>               Trockenlauf: Teile, Größen und jede Umschreibung eines Verweises zeigen
 *   node tools/wissen-aufteilen.mjs <name> --schreiben   Teile schreiben, Einstiegsdatei ersetzen, Verweise im Repo umschreiben
 *
 * `<name>` = `docs/wissen/<name>.md`. Ergebnis:
 *   docs/wissen/<name>.md                      Einstieg (Zweck, Aufbau, je Verzeichnis eine Zeile), ≤ 5 KB
 *   docs/wissen/<name>/verzeichnis-<n>.md      je ≤ 5 KB: je Teil eine Zeile (Titel mit Datum/Thema, Link)
 *   docs/wissen/<name>/einleitung.md           Rest des alten Dateikopfs (nur wenn vorhanden)
 *   docs/wissen/<name>/<abschnitt-slug>.md     ein `## `-Abschnitt je Datei, wortgleich; größere an `### `, dann an Leerzeilen weiter
 *                                              geteilt (<slug>-teil-2.md …, erste Zeile ein Fortsetzungsvermerk)
 * Der erzeugte Block „inhalt-anfang … inhalt-ende“ (Zeilennummern-Verzeichnis von `tools/wissen-kopf.mjs`) entfällt: die
 * Verzeichnisdateien ersetzen ihn (echtes Doppel; Zeilennummern wären nach dem Teilen falsch).
 *
 * Verweise: jede Nennung von `<name>.md` im Repo (`git grep`) wird umgeschrieben: `<name>.md:<zeile>` (auch `a-b`, `a,b`) auf Teildatei und
 * neue Zeile; `<name>.md` mit einem zitierten Abschnittstitel („…“, "…", `…`) in derselben oder der Folgezeile auf die Teildatei des
 * Abschnitts; sonst bleibt der Verweis auf der Einstiegsdatei (die gibt es weiter) und steht im Bericht unter „ohne Abschnitt“.
 * Relative Links in Teilen werden um eine Ebene tiefer umgerechnet. Aufgeteilte Dateien fallen aus `tools/wissen-kopf.mjs` DATEIEN.
 *
 * Auch Dateien außerhalb von docs/wissen/ (Auftrag token-grosse-dateien-2012): `<name>` darf ein repo-relativer Pfad sein
 * (`status.md`, `.claude/skills/x/anlaesse.md`). Teile liegen dann in `<pfad ohne .md>/`; bei einer `SKILL.md` neben ihr im Skill-Ordner,
 * ihr Frontmatter bleibt oben im Einstieg. Gliederung: `##` (Standard); `--ebene=3` teilt auch an `###`; `--fett` gliedert eine Datei ohne
 * `##` an Absätzen, die mit `**…**` beginnen; `--packen` fasst aufeinanderfolgende kleine Abschnitte zu einem Teil (je ≤ 5 KB) zusammen.
 * Vor dem Schreiben prüft `inhaltsVerlust`, dass jeder nicht-leere Absatz der Quelle genau so oft in Einstieg und Teilen steht wie vorher.
 *
 * Reine Logik (für Tests): `zerlege`, `schreibeVerweise`, `relativeLinks`, `slug`, `ziel`, `inhaltsVerlust`.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { istAnweisung } from './md-groesse.mjs'

/** Obergrenze je Teil in Bytes (Puffer unter den 5120 Bytes von `tools/md-groesse.mjs`). */
export const GRENZE = 5000
const VERZEICHNIS_GRENZE = 4600
const KOPF_PLATZ = 220
const ERZEUGT_AB = '<!-- inhalt-anfang'
const ERZEUGT_BIS = '<!-- inhalt-ende -->'

const bytes = (z) => Buffer.byteLength(z) + 1
/** Zeilen über dieser Größe (Bytes) werden an Satzgrenzen in mehrere Zeilen desselben Absatzes geteilt (sonst passt ein Teil nicht unter 5 KB). */
const LANG_ANTEIL = 0.56 // nur für den Vorgabewert von teileLangeZeile

/** Eine überlange Zeile an `. `, `; `, `: `, `, ` oder Leerzeichen in Stücke ≤ LANG Bytes teilen (Markdown setzt sie als einen Absatz weiter). */
export function teileLangeZeile(z, max = Math.floor(GRENZE * LANG_ANTEIL) - 300) {
  const aus = []
  let rest = z
  while (bytes(rest) > max) {
    let n = Math.min(rest.length, max)
    while (bytes(rest.slice(0, n)) > max) n -= 20
    const kopf = rest.slice(0, n)
    let schnitt = -1
    for (const m of ['. ', '; ', ': ', ', ', ' ']) {
      const i = kopf.lastIndexOf(m)
      if (i > n * 0.4) { schnitt = i + m.length - 1; break }
    }
    if (schnitt < 0) break
    aus.push(rest.slice(0, schnitt))
    rest = rest.slice(schnitt + 1)
  }
  aus.push(rest)
  return aus
}

/** Dateiname aus einem Titel: ASCII, Kleinbuchstaben, Bindestriche, höchstens 60 Zeichen (an einer Wortgrenze). */
export function slug(titel) {
  const s = titel
    .toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (s.length <= 60) return s || 'abschnitt'
  const k = s.slice(0, 60)
  const i = k.lastIndexOf('-')
  return (i > 30 ? k.slice(0, i) : k).replace(/-+$/, '')
}

/** Titel zum Vergleich: ohne Markdown-Zeichen und Anführungen, kleingeschrieben, Leerraum eingedampft. */
export const norm = (t) => t.replace(/[`*„“"»«]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[.:,;]+$/, '')

/** Zeilen mit Zaun-Zustand: `imZaun[i]` = Zeile i liegt in einem Codezaun (die Zaunzeilen selbst zählen dazu). */
function zaunZustand(zeilen) {
  let offen = null
  return zeilen.map((z) => {
    const m = z.match(/^\s*(```+|~~~+)/)
    if (m && !offen) { offen = m[1][0]; return true }
    if (m && offen && m[1][0] === offen) { offen = null; return true }
    return offen !== null
  })
}

/**
 * Zeilen vorbereiten: Eine Zeile, die allein nicht in einen Teil passt, wird in möglichst wenige, gleich große Stücke geteilt (jeder Schnitt
 * trennt Vermerke wie „entfernt“ von ihrem Pfad, deshalb nur im Notfall). `neuVon[alt]` = erste neue Zeile (1-basiert) der alten Zeile `alt`.
 */
function bereiteVor(text, grenze) {
  const roh = text.split('\n')
  const rohZaun = zaunZustand(roh)
  const platz = grenze - KOPF_PLATZ
  const zeilen = []
  const neuVon = new Array(roh.length + 2).fill(0)
  roh.forEach((z, i) => {
    let stuecke = [z]
    if (!rohZaun[i] && bytes(z) > platz) { // auch eine Tabellenzeile: passt sie allein nicht in einen Teil, bleibt nur das Teilen
      const n = Math.ceil(bytes(z) / (platz * 0.9))
      stuecke = teileLangeZeile(z, Math.min(platz - 40, Math.ceil(bytes(z) / n) + 60))
    }
    neuVon[i + 1] = zeilen.length + 1
    zeilen.push(...stuecke)
  })
  return { zeilen, neuVon, zaun: zaunZustand(zeilen) }
}

/** Dateikopf: Titel, erster Absatz (bleibt im Einstieg), erzeugter Block (entfällt), Rest (wird die Einleitung). Indizes 0-basiert. */
function analysiereKopf({ zeilen, zaun }, ordnerName, { ebene3 = false, fett = false } = {}) {
  const istH = (i, p) => !zaun[i] && zeilen[i].startsWith(p)
  const erzeugtVon = zeilen.findIndex((z, i) => !zaun[i] && z.startsWith(ERZEUGT_AB))
  const erzeugtBis = erzeugtVon < 0 ? -1 : zeilen.findIndex((z, i) => i > erzeugtVon && z.trim() === ERZEUGT_BIS)
  const entfallen = erzeugtVon >= 0 && erzeugtBis >= 0 ? [{ von: erzeugtVon + 1, bis: erzeugtBis + 1 }] : []
  const imBlock = (i) => entfallen.some((e) => i + 1 >= e.von && i + 1 <= e.bis)
  const erster = zeilen.findIndex((z, i) => istH(i, '## ') || (ebene3 && istH(i, '### ')) || (fett && !zaun[i] && istFettAnfang(zeilen, i)))
  const kopfEnde = erster < 0 ? zeilen.length : erster
  const titelIdx = zeilen.findIndex((z, i) => i < kopfEnde && istH(i, '# '))
  let a = titelIdx + 1
  while (a < kopfEnde && (zeilen[a].trim() === '' || imBlock(a))) a++
  let b = a
  while (b < kopfEnde && zeilen[b].trim() !== '' && !imBlock(b)) b++
  const absatzIdx = a < b ? [a, b] : null // [von, bis) 0-basiert
  const restIdx = []
  for (let i = 0; i < kopfEnde; i++) {
    if (i === titelIdx || imBlock(i) || (absatzIdx && i >= absatzIdx[0] && i < absatzIdx[1])) continue
    restIdx.push(i)
  }
  // Der Rest des Kopfs liegt in Läufen (vor und nach dem erzeugten Block); je Lauf ohne Leerzeilen an den Rändern, 1-basiert.
  const laeufe = []
  let lauf = null
  for (const i of restIdx) {
    if (lauf && i === lauf.bis) lauf.bis = i + 1
    else { lauf = { von: i + 1, bis: i + 1 }; laeufe.push(lauf) }
  }
  for (const l of laeufe) {
    while (l.von <= l.bis && zeilen[l.von - 1].trim() === '') l.von++
    while (l.bis >= l.von && zeilen[l.bis - 1].trim() === '') l.bis--
  }
  return {
    titel: titelIdx >= 0 ? zeilen[titelIdx].replace(/^#\s+/, '') : ordnerName,
    absatz: absatzIdx ? zeilen.slice(absatzIdx[0], absatzIdx[1]) : [],
    kopfEnde,
    entfallen,
    einleitungen: laeufe.filter((l) => l.von <= l.bis),
  }
}

/** Erste Fettschrift `**…**` einer Zeile als Titel (ohne Satzzeichen am Ende); sonst der Zeilenanfang. */
const fettTitel = (z) => (z.match(/^\*\*(.+?)\*\*/)?.[1] ?? z.replace(/^\*+/, '').slice(0, 60)).replace(/[:.]+$/, '').trim()
const istFettAnfang = (zeilen, i) => zeilen[i].startsWith('**') && (i === 0 || zeilen[i - 1].trim() === '')

/**
 * Alle Abschnitte ab `kopfEnde`: [{ titel, von, bis, ebene }] (1-basiert); die Schlusszeile bleibt beim letzten Abschnitt.
 * Standard: `## `. `ebene3`: auch `### ` beginnt einen Abschnitt. `fett`: Absätze, die mit `**` beginnen (Datei ohne Überschriften).
 */
function findeAbschnitte({ zeilen, zaun }, kopfEnde, { ebene3 = false, fett = false } = {}) {
  const abschnitte = []
  for (let i = kopfEnde; i < zeilen.length; i++) {
    if (zaun[i]) continue
    const z = zeilen[i]
    if (z.startsWith('## ')) abschnitte.push({ titel: z.replace(/^##\s+/, ''), von: i + 1, ebene: 2 })
    else if (ebene3 && z.startsWith('### ')) abschnitte.push({ titel: z.replace(/^###\s+/, ''), von: i + 1, ebene: 3 })
    else if (fett && istFettAnfang(zeilen, i)) abschnitte.push({ titel: fettTitel(z), von: i + 1, ebene: 2 })
  }
  abschnitte.forEach((s, k) => { s.bis = k + 1 < abschnitte.length ? abschnitte[k + 1].von - 1 : zeilen.length })
  return abschnitte
}

/** Aufeinanderfolgende Abschnitte zu Paketen ≤ `platz` Bytes zusammenfassen; ein größerer bleibt allein. `enthaelt` führt die Abschnitte im Paket. */
function packe({ zeilen }, abschnitte, platz) {
  const groesse = (s) => zeilen.slice(s.von - 1, s.bis).reduce((n, z) => n + bytes(z), 0)
  const pakete = []
  let aktuell = null
  for (const s of abschnitte) {
    const g = groesse(s)
    if (aktuell && aktuell.groesse + g <= platz) { aktuell.bis = s.bis; aktuell.groesse += g; aktuell.enthaelt.push(s); continue }
    aktuell = { ...s, groesse: g, enthaelt: [s] }
    pakete.push(aktuell)
  }
  for (const p of pakete) if (p.enthaelt.length > 1) p.bisTitel = p.enthaelt[p.enthaelt.length - 1].titel
  return pakete
}

/**
 * Stücke [von, bis] (1-basiert) eines zu großen Abschnitts. Haltepunkte nach Güte: 1 vor `### `, 2 nach einer Leerzeile, 3 an einer Zeilengrenze
 * außerhalb des Zauns, 4 irgendwo (Notnagel). Je Stück wird die späteste Stelle der besten Güte gewählt, an der das Stück noch passt.
 */
function waehleStuecke({ zeilen, zaun }, s, platz) {
  const gueteVon = (l) => { // l = erste Zeile (1-basiert) eines neuen Stücks
    const i = l - 1
    if (!zaun[i] && zeilen[i].startsWith('### ')) return 1
    if (!zaun[i] && zeilen[i - 1] !== undefined && zeilen[i - 1].trim() === '' && zeilen[i].trim() !== '') return 2
    if (!zaun[i] && zeilen[i - 1] !== undefined && zaun[i - 1] === false) return 3
    return 4
  }
  const stuecke = []
  let start = s.von
  while (start <= s.bis) {
    let summe = 0
    let ende = start - 1 // letzte Zeile, die noch passt (mindestens eine)
    while (ende < s.bis && summe + bytes(zeilen[ende]) <= platz) { summe += bytes(zeilen[ende]); ende++ }
    if (ende < start) ende = start
    if (ende >= s.bis) { stuecke.push([start, s.bis]); break }
    let gewaehlt = -1
    for (const guete of [1, 2, 3, 4]) {
      for (let l = ende + 1; l > start && gewaehlt < 0; l--) if (gueteVon(l) === guete) gewaehlt = l
      if (gewaehlt > 0) break
    }
    if (gewaehlt < 0) gewaehlt = ende + 1
    stuecke.push([start, gewaehlt - 1])
    start = gewaehlt
  }
  return stuecke
}

/** Teil als Datensatz; `kopf` = optionale erste Zeile (Fortsetzungsvermerk). */
function baueTeil(zeilen, { datei, titel, art, nr, von, bis, kopf }) {
  const sichtbar = []
  for (let l = von; l <= bis; l++) sichtbar.push(zeilen[l - 1])
  const t = (kopf ? [kopf, ...sichtbar] : sichtbar).join('\n')
  return { datei, titel, art, nr, von, bis, kopf: kopf ? 1 : 0, text: t.endsWith('\n') ? t : `${t}\n` }
}

/** Teile eines Abschnitts (ein Teil, oder mehrere mit Fortsetzungsvermerk) samt Überschriften für die Titelsuche der Verweise. */
function teileAbschnitt(k, s, { grenze, eindeutig, art = 'abschnitt' }) {
  const basis = eindeutig(slug(s.titel))
  const groesse = k.zeilen.slice(s.von - 1, s.bis).reduce((n, z) => n + bytes(z), 0)
  const unter = []
  for (let l = s.von + 1; l <= s.bis; l++) if (!k.zaun[l - 1] && k.zeilen[l - 1].startsWith('### ')) unter.push({ titel: k.zeilen[l - 1].replace(/^###\s+/, ''), zeile: l })
  const stuecke = groesse <= grenze ? [[s.von, s.bis]] : waehleStuecke(k, s, grenze - KOPF_PLATZ)
  const teile = []
  const ueberschriften = []
  stuecke.forEach(([von, bis], idx) => {
    const nr = idx + 1
    const kopf = nr === 1 ? null : `<!-- Fortsetzung von „${s.titel.replace(/-->/g, '→').replace(/`/g, '')}“ (Teil ${nr} von ${stuecke.length}), Teil 1: ${basis}.md -->`
    const t = baueTeil(k.zeilen, { datei: nr === 1 ? basis : eindeutig(`${basis}-teil-${nr}`), titel: s.titel, art, nr, von, bis, kopf })
    // Schnitt mitten in einem Absatz (Zeile davor und erste Zeile nicht leer): für die Inhaltsprüfung gehört der Teil an den vorigen
    t.mitteAbsatz = nr > 1 && k.zeilen[von - 2]?.trim() !== '' && k.zeilen[von - 1].trim() !== ''
    teile.push(t)
    if (nr === 1) {
      t.anzeige = s.bisTitel ? `${s.titel} … ${s.bisTitel}` : s.titel
      for (const e of s.enthaelt ?? [s]) ueberschriften.push({ titel: e.titel, ebene: 2, teil: t })
    }
    for (const u of unter) if (u.zeile >= von && u.zeile <= bis) ueberschriften.push({ titel: u.titel, ebene: 3, teil: t })
  })
  return { teile, ueberschriften }
}

/**
 * Teilt den Text. Rückgabe:
 *  - kopf: { titel, absatz (erster Absatz nach der Titelzeile, Zeilenliste) }
 *  - teile: [{ datei (ohne .md), titel, art ('einleitung'|'abschnitt'), nr, von, bis (Zeilen nach dem Vorverarbeiten, 1-basiert), kopf (0|1 eingefügte Zeilen), text }]
 *  - entfallen: [{von, bis}] Zeilen, die keinen Teil bekommen (erzeugter Block)
 *  - ueberschriften: [{ titel, ebene, teil }] für die Titelsuche der Verweise
 *  - neuVon: alte Zeilennummer → erste Zeile nach dem Vorverarbeiten
 */
export function zerlege(text, { grenze = GRENZE, ordnerName = '', ebene3 = false, fett = false, packen = false } = {}) {
  const k = bereiteVor(text, grenze)
  const kopf = analysiereKopf(k, ordnerName, { ebene3, fett })
  const belegt = new Set()
  const eindeutig = (s) => {
    let n = s
    for (let i = 2; belegt.has(n) || /^verzeichnis-\d+$/.test(n); i++) n = `${s}-d${i}`
    belegt.add(n)
    return n
  }
  const teile = []
  const ueberschriften = []
  // Der Rest des Dateikopfs wird wie ein Abschnitt geteilt: große Köpfe tragen ###-Abschnitte vor dem ersten ##.
  kopf.einleitungen.forEach((e, i) => {
    const titel = i === 0 ? 'Einleitung' : 'Einleitung (Fortsetzung)'
    const r = teileAbschnitt(k, { titel, von: e.von, bis: e.bis }, { grenze, eindeutig, art: 'einleitung' })
    teile.push(...r.teile)
    ueberschriften.push(...r.ueberschriften)
  })
  const gefunden = findeAbschnitte(k, kopf.kopfEnde, { ebene3, fett })
  for (const s of packen ? packe(k, gefunden, grenze - KOPF_PLATZ) : gefunden) {
    const r = teileAbschnitt(k, s, { grenze, eindeutig })
    teile.push(...r.teile)
    ueberschriften.push(...r.ueberschriften)
  }
  return { kopf: { titel: kopf.titel, absatz: kopf.absatz }, teile, entfallen: kopf.entfallen, ueberschriften, zeilenAnzahl: k.zeilen.length, neuVon: k.neuVon }
}

/** Alte Zeile → { teil, zeile } (neue Zeile in der Teildatei) oder null (Zeile entfällt). */
export function zeilenAbbildung(zerlegt) {
  return (altZeile) => {
    const alt = zerlegt.neuVon[altZeile]
    if (!alt) return null
    for (const t of zerlegt.teile) {
      if (alt < t.von || alt > t.bis) continue
      return { teil: t, zeile: alt - t.von + t.kopf + 1 }
    }
    return null
  }
}

/** Relative Markdown-Links `](ziel)` aus einer Datei in `von` nach `nach` (Ordner, repo-relativ, posix) umrechnen. */
export function relativeLinks(text, von, nach) {
  return text.replace(/\]\(([^)\s]+)\)/g, (ganz, ziel) => {
    if (/^([a-z][a-z0-9+.-]*:|#|\/|`)/i.test(ziel)) return ganz
    const [pfad, rest] = ziel.split(/(?=#)/)
    const absolut = posix.normalize(posix.join(von, pfad))
    if (absolut.startsWith('..')) return ganz
    let neu = posix.relative(nach, absolut)
    if (!neu.startsWith('.')) neu = neu === '' ? posix.basename(absolut) : neu
    return `](${neu}${rest ?? ''})`
  })
}

const ALTER_LESEHINWEIS = /Nicht ganz lesen: Inhalt unten \(Zeile, Abschnitt\), dann `sed -n <von>,<bis>p`; Suche mit `grep -n`\./

/** Der alte Lesehinweis der großen Wissensdateien (Zeilenverzeichnis im Kopf) passt nach dem Aufteilen nicht mehr: durch den neuen ersetzen. */
export const lesehinweisNeu = (text, name) => text.replace(ALTER_LESEHINWEIS, () => `Nicht ganz lesen: erst den Einstieg [${name}.md](../${name}.md), dann das Verzeichnis, dann nur den Teil; Suche mit \`grep -rn "<Stichwort>" docs/wissen/${name}/\`.`)

const maskiere = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Muster für den Pfadanfang vor dem Dateinamen: `../` beliebig oft, dann (ein Endstück von) `dir`. In docs/wissen/ gilt die alte, großzügige Form.
 * `pflicht`: der Ordnerteil muss dastehen (bei `SKILL.md`: ein bloßes `SKILL.md` meint viele Dateien).
 */
export function praefixMuster(dir = 'docs/wissen', pflicht = false) {
  if (dir === 'docs/wissen') return '(?:\\.\\.?/)*(?:docs/)?(?:wissen/)?'
  if (!dir || dir === '.') return '(?:\\.\\.?/)*'
  const teile = dir.split('/')
  const alt = teile.map((_, i) => maskiere(`${teile.slice(i).join('/')}/`)).join('|')
  return `(?:\\.\\.?/)*(?:${alt})${pflicht ? '' : '?'}`
}

/** Zeilenangaben hinter `<name>.md:` weglassen (`docs/wissen/x.md:123` → `docs/wissen/x.md`). `ctx` (dir, pflichtDir) für Dateien außerhalb von docs/wissen. */
export function zeilenEntfernen(text, name, ctx = {}) {
  const spanne = '\\d+(?:[-–]\\d+)?'
  return text.replace(new RegExp(`((?<![\\w/-])(?:${praefixMuster(ctx.dir, ctx.pflichtDir)})${maskiere(name)}\\.md):${spanne}(?:,\\s*${spanne})*`, 'g'), '$1')
}

// „…“ (richtig geschlossen), „…" (öffnend deutsch, schließend gerade: so steht es oft in Kommentaren), "…", »…«, `…`
const ZITAT = /„([^“\n]{3,160})“|„([^"“\n]{3,160})"|"([^"\n]{3,160})"|»([^«\n]{3,160})«|`([^`\n]{3,160})`/g

/**
 * Verweise in einem Text umschreiben.
 * `ctx`: { name, abbildung (alt→{teil,zeile}|null), ueberschriften, ordner ('docs/wissen/<name>') }.
 * Rückgabe { text, aenderungen: [{ zeile, vorher, nachher, art }], offen: [{ zeile, grund, kontext }] }.
 */
export function schreibeVerweise(text, ctx) {
  const datei = ctx.datei ?? ctx.name
  const teilPraefix = ctx.teilPraefix ?? `${ctx.name}/`
  const spanne = '\\d+(?:[-–]\\d+)?'
  const token = new RegExp(`(?<![\\w/-])(${praefixMuster(ctx.dir, ctx.pflichtDir)})${maskiere(datei)}\\.md(?![\\w-])(:${spanne}(?:,\\s*${spanne})*)?`, 'g')
  const zeilen = text.split('\n')
  const aenderungen = []
  const offen = []
  const titelNorm = ctx.ueberschriften.map((u) => ({ ...u, n: norm(u.titel) }))
  const finde = (kontext) => {
    for (const m of kontext.matchAll(ZITAT)) {
      const q = norm(m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5])
      if (q.length < 4) continue
      const gleich = titelNorm.filter((u) => u.n === q)
      const treffer = gleich.length ? gleich : titelNorm.filter((u) => u.n.startsWith(q) || (q.length >= 12 && q.startsWith(u.n)))
      const zwei = treffer.filter((u) => u.ebene === 2)
      const wahl = zwei.length ? zwei : treffer
      if (new Set(wahl.map((u) => u.teil.datei)).size === 1) return wahl[0].teil
    }
    return null
  }
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i]
    if (!z.includes(`${datei}.md`)) continue
    const kontextZeile = z.trim().slice(0, 120)
    zeilen[i] = z.replace(token, (ganz, prefix, spec, pos) => {
      const rest = z.slice(pos + ganz.length)
      if (!spec && rest.startsWith('#')) { offen.push({ zeile: i + 1, grund: 'Anker', kontext: kontextZeile }); return ganz }
      let neuTeil = null
      let hinten = ''
      let art = 'abschnitt'
      if (spec) {
        art = 'zeile'
        const neue = []
        for (const sp of spec.slice(1).split(/,\s*/)) {
          const [a, b] = sp.split(/[-–]/).map(Number)
          const ma = ctx.abbildung(a)
          if (!ma) { offen.push({ zeile: i + 1, grund: `Zeile ${a} entfällt (Kopf oder erzeugter Block)`, kontext: kontextZeile }); neue.push(sp); continue }
          neuTeil ??= ma.teil
          if (ma.teil !== neuTeil) { offen.push({ zeile: i + 1, grund: `Zeile ${a} liegt in ${ma.teil.datei}.md, nicht in ${neuTeil.datei}.md`, kontext: kontextZeile }); continue }
          const mb = b === undefined ? null : ctx.abbildung(b)
          if (b === undefined) neue.push(String(ma.zeile))
          else if (mb && mb.teil === ma.teil) neue.push(`${ma.zeile}-${mb.zeile}`)
          else { neue.push(String(ma.zeile)); offen.push({ zeile: i + 1, grund: `Bereich ${sp} reicht über Teilgrenzen, nur der Anfang bleibt`, kontext: kontextZeile }) }
        }
        hinten = `:${neue.join(', ')}`
      } else {
        neuTeil = finde(rest.slice(0, 300))
        if (!neuTeil && !/[„"»`]/.test(rest.slice(0, 200))) {
          neuTeil = finde((zeilen[i + 1] ?? '').replace(/^\s*(?:\*|\/\/|#|-)\s*/, '').slice(0, 200))
        }
      }
      if (!neuTeil) { offen.push({ zeile: i + 1, grund: 'ohne Abschnitt', kontext: kontextZeile }); return ganz }
      const nachher = `${prefix}${teilPraefix}${neuTeil.datei}.md${hinten}`
      aenderungen.push({ zeile: i + 1, vorher: ganz, nachher, art })
      return nachher
    })
  }
  return { text: zeilen.join('\n'), aenderungen, offen }
}

const kurz = (t, n = 100) => {
  let k = t.length <= n ? t : `${t.slice(0, n).replace(/\s+\S*$/, '')}…`
  if ((k.match(/`/g) ?? []).length % 2) k = k.replace(/`/g, '')
  return k
}

/**
 * Ziel einer Aufteilung aus dem Kommandozeilenargument. `docs/wissen/<n>[.md]` und ein bloßer Name sind die alte Form; jeder andere Pfad
 * auf eine vorhandene .md (relativ zu `wurzel`) die allgemeine: Teile in `<pfad ohne .md>/`, bei `SKILL.md` im Ordner der Datei.
 */
export function ziel(arg, wurzel = process.cwd()) {
  const roh = arg.replace(/\\/g, '/').replace(/^\.\//, '')
  const alt = roh.replace(/^docs\/wissen\//, '').replace(/\.md$/, '')
  const mitEndung = roh.endsWith('.md') ? roh : `${roh}.md`
  const allgemein = !(/^docs\/wissen\//.test(roh) || !roh.includes('/') && !(roh.endsWith('.md') && existsSync(join(wurzel, mitEndung))))
  if (!allgemein) return { legacy: true, name: alt, pfad: `docs/wissen/${alt}.md`, dir: 'docs/wissen', ordner: `docs/wissen/${alt}`, teilPraefix: `${alt}/`, pflichtDir: false, skill: false }
  const pfad = mitEndung
  const dir = posix.dirname(pfad) === '.' ? '' : posix.dirname(pfad)
  const name = posix.basename(pfad, '.md')
  const skill = name === 'SKILL'
  return { legacy: false, name, pfad, dir, ordner: skill ? dir : pfad.slice(0, -3), teilPraefix: skill ? '' : `${name}/`, pflichtDir: skill, skill }
}

/** Verzeichnisdateien und Einstieg als Texte: { verzeichnisse: [{datei, text}], einstieg }. `z` = Ergebnis von `ziel` (Standard: docs/wissen/<name>). */
export function baueUebersicht(zerlegt, { name, absatz, z = ziel(name, '/nicht-vorhanden') }) {
  const zeilen = []
  const nachTitel = new Map()
  for (const t of zerlegt.teile) {
    if (t.nr === 1) { nachTitel.set(t.titel + '\u0000' + t.datei, { t, mehr: [] }); zeilen.push(nachTitel.get(t.titel + '\u0000' + t.datei)) } else {
      const e = [...nachTitel.values()].reverse().find((x) => x.t.titel === t.titel)
      e?.mehr.push(t)
    }
  }
  const zeile = ({ t, mehr }) => {
    const weitere = mehr.length ? ` (weiter: ${mehr.map((m) => `[${m.nr}](${m.datei}.md)`).join(', ')})` : ''
    return `- [${kurz(t.anzeige ?? t.titel)}](${t.datei}.md)${weitere}`
  }
  const gruppen = []
  let aktuell = []
  let groesse = 0
  for (const e of zeilen) {
    const zl = zeile(e)
    if (groesse + bytes(zl) > VERZEICHNIS_GRENZE && aktuell.length) { gruppen.push(aktuell); aktuell = []; groesse = 0 }
    aktuell.push(e)
    groesse += bytes(zl)
  }
  if (aktuell.length) gruppen.push(aktuell)
  const zurueck = posix.relative(z.ordner, z.pfad)
  const verzeichnisse = gruppen.map((g, n) => {
    const von = g[0].t.anzeige ?? g[0].t.titel
    const bis = g[g.length - 1].t.anzeige ?? g[g.length - 1].t.titel
    const kopf = [
      `# ${zerlegt.kopf.titel} — Verzeichnis ${n + 1} von ${gruppen.length}`,
      '',
      z.legacy
        ? `Teile von \`docs/wissen/${name}.md\` in der Reihenfolge der Quelle (ungefähr alt → neu). Einstieg: [${name}.md](../${name}.md). Ein Teil = ein \`##\`-Abschnitt, wortgleich.`
        : `Teile von \`${z.pfad}\` in der Reihenfolge der Quelle. Einstieg: [${posix.basename(z.pfad)}](${zurueck}). Ein Teil = ein oder mehrere aufeinanderfolgende Abschnitte, wortgleich.`,
      '',
      ...g.map(zeile),
      '',
    ]
    return { datei: `verzeichnis-${n + 1}`, text: kopf.join('\n'), von, bis, anzahl: g.length }
  })
  const einstieg = [
    `# ${zerlegt.kopf.titel}`,
    '',
    ...(absatz.length ? [...absatz, ''] : []),
    z.legacy
      ? `**Aufbau:** Diese Datei ist nur der Einstieg. Der Inhalt liegt in \`docs/wissen/${name}/\`, ein \`##\`-Abschnitt je Datei (je ≤ 5 KB). Erst das passende Verzeichnis lesen, dann nur den Teil. Suche: \`grep -rn "<Stichwort>" docs/wissen/${name}/\`. Neue Erkenntnis: neue Teildatei plus eine Zeile im jüngsten Verzeichnis.`
      : `**Aufbau:** Diese Datei ist nur der Einstieg. Der Inhalt liegt in \`${z.ordner}/\`${z.skill ? ' (neben dieser Datei)' : ''}, wortgleich aus der früheren Gesamtdatei, je Datei ≤ 5 KB. Erst das passende Verzeichnis lesen, dann nur den Teil. Suche: \`grep -rn "<Stichwort>" ${z.ordner}/\`. Neues: in den passenden Teil schreiben; nur wenn keiner passt, neue Teildatei plus eine Zeile im jüngsten Verzeichnis.`,
    '',
    ...(zerlegt.teile.some((t) => t.art === 'einleitung') ? [`Dateikopf (Zweck, Wann lesen, Kurzlage im Rest): [einleitung](${z.teilPraefix}einleitung.md).`, ''] : []),
    '## Verzeichnisse',
    '',
    ...verzeichnisse.map((v) => `- [${v.datei}](${z.teilPraefix}${v.datei}.md) — ${v.anzahl} ${z.legacy ? 'Abschnitte' : 'Teile'}: ${kurz(v.von, 55)} … ${kurz(v.bis, 55)}`),
    '',
  ].join('\n')
  return { verzeichnisse, einstieg }
}

const ohneFortsetzung = (t) => t.split('\n').filter((l) => !l.startsWith('<!-- Fortsetzung von')).join('\n')
/** Absatz zum Vergleich: Pfade, Links und Leerraum eingedampft (Verweise und Umbrüche dürfen sich ändern, Wörter nicht). */
const glatt = (t) => t.replace(/\]\([^)\s]*\)/g, '](§)').replace(/[\w./~-]*\.md(?::\d+(?:[-–,]\s*\d+)*)?/g, '§').replace(/\s+/g, ' ').trim()
const absaetze = (t) => ohneFortsetzung(t).split(/\n\s*\n/).map(glatt).filter(Boolean)

/**
 * Inhaltsprüfung: jeder nicht-leere Absatz der Quelle (`alt`, ohne die Zeilen `entfallen` [{von,bis}]) steht in den neuen Texten genau so oft
 * wie in der Quelle. Rückgabe: [{ absatz, soll, ist }] der Abweichungen; leer = kein Inhalt verloren oder verdoppelt.
 */
export function inhaltsVerlust(alt, neueTexte, entfallen = []) {
  const zeilen = alt.split('\n').filter((_, i) => !entfallen.some((e) => i + 1 >= e.von && i + 1 <= e.bis))
  const zaehle = (liste) => liste.reduce((m, a) => m.set(a, (m.get(a) ?? 0) + 1), new Map())
  const soll = zaehle(absaetze(zeilen.join('\n')))
  const ist = zaehle(neueTexte.flatMap(absaetze))
  return [...soll].filter(([a, n]) => (ist.get(a) ?? 0) !== n).map(([a, n]) => ({ absatz: a.slice(0, 120), soll: n, ist: ist.get(a) ?? 0 }))
}

// ---------------------------------------------------------------- Kommandozeile

const git = (wurzel, args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', maxBuffer: 1 << 28 })

/**
 * Plan für eine Datei unter `wurzel` (`arg`: Name unter docs/wissen/ oder repo-relativer Pfad, siehe `ziel`): alle Dateien, die geschrieben
 * werden, und jede Umschreibung. `optionen`: grenze, ebene3, fett, packen (siehe Kopf der Datei).
 */
export function plane(wurzel, arg, { grenze = GRENZE, ebene3 = false, fett = false, packen = false } = {}) {
  const z = ziel(arg, wurzel)
  const { name, pfad, ordner } = z
  const original = readFileSync(join(wurzel, pfad), 'utf8')
  if (!z.skill && existsSync(join(wurzel, ordner))) throw new Error(`${ordner}/ gibt es schon: nichts überschrieben`)
  // Frontmatter bleibt oben im Einstieg; im Text für die Zerlegung stehen an seiner Stelle Leerzeilen (Zeilennummern bleiben gleich).
  const fm = original.match(/^---\n[\s\S]*?\n---\n/)?.[0] ?? ''
  const text = fm ? fm.replace(/[^\n]/g, '') + original.slice(fm.length) : original
  const zerlegt = zerlege(text, { grenze, ordnerName: name, ebene3, fett, packen })
  const uebersicht = baueUebersicht(zerlegt, { name, absatz: zerlegt.kopf.absatz, z })
  const verzeichnisse = uebersicht.verzeichnisse
  const einstieg = fm ? `${fm}\n${uebersicht.einstieg}` : uebersicht.einstieg
  const abbildung = zeilenAbbildung(zerlegt)
  const ctx = { name, abbildung, ueberschriften: zerlegt.ueberschriften, ordner, datei: name, teilPraefix: z.teilPraefix, dir: z.dir, pflichtDir: z.pflichtDir }
  const dateien = new Map() // pfad → text
  const aenderungen = []
  const offen = []
  const warnungen = []
  const uebersprungen = []
  // Teile: Links relativ umrechnen, Verweise in den Teilen selbst umschreiben
  for (const t of zerlegt.teile) {
    let inhalt = relativeLinks(t.text, z.dir, ordner)
    if (t.art === 'einleitung' && z.legacy) inhalt = lesehinweisNeu(inhalt, name) // nach den Links: der neue Link ist schon vom Ordner aus geschrieben
    const r = schreibeVerweise(inhalt, ctx)
    inhalt = r.text
    for (const a of r.aenderungen) aenderungen.push({ datei: `${ordner}/${t.datei}.md`, ...a })
    for (const o of r.offen) offen.push({ datei: `${ordner}/${t.datei}.md`, ...o })
    dateien.set(`${ordner}/${t.datei}.md`, inhalt)
  }
  for (const v of verzeichnisse) dateien.set(`${ordner}/${v.datei}.md`, v.text)
  dateien.set(pfad, einstieg)
  // Verweise im übrigen Repo
  const fundlisten = git(wurzel, ['grep', '-lI', '-E', `${maskiere(name)}\\.md`, '--', '.', ':!tools/wissen-aufteilen*', ':!tools/md-groesse-bestand.json', ':!.claude/baum', ':!tools/mutationen', ':!tools/wissensbaum/*-vorher.txt', `:!${pfad}`])
  for (const datei of fundlisten.stdout.split('\n').filter(Boolean)) {
    const alt = readFileSync(join(wurzel, datei), 'utf8')
    const r = schreibeVerweise(alt, ctx)
    // Eine Anweisungs- oder Wissensdatei über 5 KB darf nicht wachsen (tools/md-groesse.mjs --pruefen): längere Teilpfade bleiben dort beim Einstieg.
    if (r.text !== alt && datei.endsWith('.md') && istAnweisung(datei) && Buffer.byteLength(r.text) > Buffer.byteLength(alt) && Buffer.byteLength(r.text) > 5120) {
      uebersprungen.push({ datei, vorher: Buffer.byteLength(alt), nachher: Buffer.byteLength(r.text), anzahl: r.aenderungen.length })
      // Zeilenbelege auf die alte Datei wären danach tot: dort die Zeile weglassen (der Verweis bleibt auf dem Einstieg, kürzer als vorher).
      const gekuerzt = zeilenEntfernen(alt, name, ctx)
      if (gekuerzt !== alt) { dateien.set(datei, gekuerzt); uebersprungen[uebersprungen.length - 1].zeilenEntfernt = true }
      continue
    }
    for (const a of r.aenderungen) aenderungen.push({ datei, ...a })
    for (const o of r.offen) offen.push({ datei, ...o })
    if (r.text !== alt) dateien.set(datei, r.text)
  }
  // Wächter-Liste: aufgeteilte Datei fällt aus den Dateien mit Kopfpflicht
  const kopfPfad = 'tools/wissen-kopf.mjs'
  if (existsSync(join(wurzel, kopfPfad))) {
    const k = readFileSync(join(wurzel, kopfPfad), 'utf8')
    const neu = k.replace(new RegExp(`'docs/wissen/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.md',? ?`), '')
    if (neu !== k) dateien.set(kopfPfad, neu)
  }
  const eigene = new Set([pfad, ...zerlegt.teile.map((t) => `${ordner}/${t.datei}.md`), ...verzeichnisse.map((v) => `${ordner}/${v.datei}.md`)])
  const belegt = z.skill ? [...eigene].filter((p) => p !== pfad && existsSync(join(wurzel, p))) : []
  if (belegt.length) throw new Error(`gibt es schon, nichts überschrieben: ${belegt.join(', ')}`)
  const neueTexte = [einstieg]
  for (const t of zerlegt.teile) {
    const inhalt = dateien.get(`${ordner}/${t.datei}.md`)
    if (t.mitteAbsatz) neueTexte[neueTexte.length - 1] = `${neueTexte[neueTexte.length - 1].replace(/\n+$/, "")}\n${inhalt}`
    else neueTexte.push(inhalt)
  }
  const verlust = inhaltsVerlust(text, neueTexte, zerlegt.entfallen)
  if (fm) verlust.push(...inhaltsVerlust(fm, [einstieg]))
  if (verlust.length) warnungen.push(`Inhalt weicht ab (${verlust.length} Absätze): ${verlust.slice(0, 5).map((v) => `„${v.absatz.slice(0, 70)}“ soll ${v.soll} ist ${v.ist}`).join('; ')}`)
  const zuGross = [...dateien].filter(([p, t]) => eigene.has(p) && Buffer.byteLength(t) > 5120).map(([p, t]) => `${p}: ${Buffer.byteLength(t)} Bytes`)
  if (zuGross.length) warnungen.push(`über 5120 Bytes: ${zuGross.join('; ')}`)
  return { zerlegt, dateien, aenderungen, offen, uebersprungen, warnungen, verlust, ziel: z, eigene, vorher: Buffer.byteLength(original), einstieg: Buffer.byteLength(einstieg) }
}

function main(argv) {
  const name = argv.find((a) => !a.startsWith('--'))
  if (!name) { console.error('Aufruf: node tools/wissen-aufteilen.mjs <name oder Pfad> [--ebene=3] [--fett] [--packen] [--schreiben]'); return 2 }
  const wurzel = process.cwd()
  let p
  try { p = plane(wurzel, name, { ebene3: argv.includes('--ebene=3'), fett: argv.includes('--fett'), packen: argv.includes('--packen') }) } catch (e) { console.error(`✖ ${e.message}`); return 1 }
  const teile = p.zerlegt.teile
  const gross = Math.max(...teile.map((t) => Buffer.byteLength(p.dateien.get(`${p.ziel.ordner}/${t.datei}.md`))))
  console.log(`${p.ziel.pfad}: ${p.vorher} Bytes → Einstieg ${p.einstieg} Bytes, ${teile.length} Teile (größter ${gross}), ${p.dateien.size} Dateien betroffen`)
  console.log(`Umschreibungen: ${p.aenderungen.length} (Zeile: ${p.aenderungen.filter((a) => a.art === 'zeile').length}, Abschnitt: ${p.aenderungen.filter((a) => a.art === 'abschnitt').length}); offen: ${p.offen.length}`)
  for (const a of p.aenderungen) console.log(`  ${a.datei}:${a.zeile}: ${a.vorher} → ${a.nachher}`)
  for (const u of p.uebersprungen) console.log(`  ${u.zeilenEntfernt ? 'NUR ZEILEN ENTFERNT' : 'UNVERÄNDERT'} ${u.datei}: ${u.anzahl} Umschreibungen würden die Datei von ${u.vorher} auf ${u.nachher} Bytes wachsen lassen (Bestand über 5 KB darf nicht wachsen)`)
  for (const o of p.offen) console.log(`  OFFEN ${o.datei}:${o.zeile}: ${o.grund} | ${o.kontext}`)
  for (const w of p.warnungen) console.log(`✖ ${w}`)
  if (p.warnungen.length) return 1
  if (!argv.includes('--schreiben')) { console.log('Trockenlauf: nichts geschrieben (--schreiben schreibt).'); return 0 }
  for (const [pfad, inhalt] of p.dateien) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), inhalt)
  }
  console.log(`geschrieben: ${p.dateien.size} Dateien`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
