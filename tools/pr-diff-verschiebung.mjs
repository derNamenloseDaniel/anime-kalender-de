/**
 * Reine Verschiebung in Doku-Dateien erkennen und im PR-Diff durch eine Stub-Zeile ersetzen (18.12.2026, PR 7072: 297 Teile aus
 * `docs/wissen/betrieb.md`, rund 711 KB „neue“ Zeilen, die alle aus entfernten Zeilen derselben Datei stammen; der Prüfer konnte den
 * PR wegen GRENZE_GESAMT nie abnehmen). Wird von `tools/pr-diff-bauen.mjs` nur gerufen, wenn der Diff nach allen anderen Schritten
 * noch über der Grenze ist; ein kleiner PR zeigt jede Zeile weiter.
 *
 * Regel (Multiset, Zeilen exakt gleich, nur das Zeilenende `\n` fällt weg; kein Trim, `\r` gehört zur Zeile):
 *  - Ziel: Eine Datei ohne entfernte Zeilen (neu oder reine Ergänzung; sonst verschwände ihr Entfernt-Teil im Stub) gilt als verschoben,
 *    wenn jede ihrer hinzugefügten Nicht-Leerzeilen als entfernte
 *    Zeile in einer ANDEREN Datei desselben PR steht; jede entfernte Zeile wird höchstens einmal verbraucht. Bis zu MAX_REST Zeilen
 *    (je höchstens MAX_REST_BYTE Byte) dürfen ohne Gegenstück bleiben (Kopf-/Verzeichnis-/Navigationszeilen, die `tools/wissen-aufteilen.mjs`
 *    ergänzt oder umschreibt, z. B. Titel, Rück-Link, einen um eine Ebene tiefer gerechneten Link): sie bleiben SICHTBAR in der Stub-Zeile.
 *    Ein Rest darüber, eine zu lange Restzeile oder gar keine verbrauchte Zeile heißt: Datei bleibt voll im Diff.
 *  - Quelle: Die entfernten Zeilen einer Datei dürfen gestubbt werden, soweit sie von einem gestubbten Ziel verbraucht wurden. Alles andere
 *    (nur entfernte, nur hinzugefügte, nicht verbrauchte Zeilen) steht vollständig in der Stub-Zeile; der Wegfall eines Satzes, der nirgends
 *    wiederkehrt, bleibt also sichtbar.
 *  - Ein Stub entsteht nur, wenn er kürzer ist als der Abschnitt, den er ersetzt.
 *
 * Bedrohungsmodell (Skill `pruef-technik`, Wächter): Der Prüfer ist ein Sicherheitstor, der Diff unvertrauenswürdig. In Scope: Versehen
 * von Mensch oder Agent und der naive Versuch, neue Zeilen als „Verschiebung“ zu tarnen (Prompt-Injektion in einem Doku-Teil, eine
 * zweimal hinzugefügte, nur einmal entfernte Zeile, eine Zeile mit anderem Leerraum). Ein Stub verbirgt darum nie eine Zeile, die an der
 * Basis nicht stand. Nicht in Scope: Reihenfolge und Zusammenhang. Eine Zeile kann in einen anderen Abschnitt wandern, ein Zaun
 * (```) kann umspringen; das Multiset sieht das nicht. Darum die enge Positivliste: nur Doku-Text, den kein Hook und kein Agent beim Start
 * automatisch lädt. `.claude/rules/` (immer geladen), `.claude/agents/`, `.claude/commands/`, Settings, Hooks, CLAUDE.md, Code,
 * Workflows und Daten werden nie gestubbt; wandert eine Zeile aus so einer Datei, bleibt der Ziel-Teil sichtbar (Quelle nicht in der Liste).
 * Fail closed: Der Diff-Text einer Datei muss sich Zeile für Zeile nach den Hunk-Köpfen lesen lassen und genau `additions`/`deletions` der
 * API ergeben (ein abgeschnittener oder fremder Diff ergibt null, die Datei bleibt voll); Pfade mit Steuerzeichen oder `..` nie.
 * Zeilen in Code-Blöcken zählen wie jede andere (gleicher Inhalt, gleiche Regel); Leerzeilen (nur Leerraum) zählen nicht und fallen weg.
 */

/** Zeilen ohne Gegenstück, die ein Ziel noch haben darf; sie bleiben sichtbar. Begründung: Titel- und Rück-Link-Zeile eines Teils, ein umgerechneter Link. */
export const MAX_REST = 4
/** Eine Restzeile darüber ist kein Kopf mehr, sondern Inhalt, den ein Mensch lesen soll. */
export const MAX_REST_BYTE = 400
// docs/ komplett; unter .claude/ nur Blätter, Skills und Handgriffe (nachgeladen, nicht beim Start), nie rules/, agents/, commands/.
const POSITIV = /^(?:docs\/|\.claude\/(?:baum|skills|handgriffe)\/)[^\n\r]*\.md$/
const STEUERZEICHEN = /[\x00-\x1f\x7f]/
const HUNK = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/

export const verschiebbar = (pfad) => typeof pfad === 'string' && POSITIV.test(pfad) && !STEUERZEICHEN.test(pfad) && !pfad.split('/').includes('..')

const leer = (z) => z.trim() === ''

/** Hinzugefügte und entfernte Zeilen (ohne Vorzeichen, `\r` bleibt) aus einem Diff-Text; null, wenn ein Hunk nicht aufgeht. */
export function zeilenAusDiff(text) {
  if (typeof text !== 'string') return null
  const zeilen = text.split('\n')
  if (zeilen.at(-1) === '') zeilen.pop()
  let i = 0
  while (i < zeilen.length && !zeilen[i].startsWith('@@')) i++
  const plus = []
  const minus = []
  while (i < zeilen.length) {
    const m = HUNK.exec(zeilen[i++])
    if (!m) return null
    let alt = m[1] === undefined ? 1 : Number(m[1])
    let neu = m[2] === undefined ? 1 : Number(m[2])
    while (alt > 0 || neu > 0) {
      const z = zeilen[i++]
      if (z === undefined) return null
      const c = z[0]
      if (c === '\\') continue
      if (c === '+') (neu--, plus.push(z.slice(1)))
      else if (c === '-') (alt--, minus.push(z.slice(1)))
      else if (c === ' ') (alt--, neu--)
      else return null
      if (alt < 0 || neu < 0) return null
    }
    while (zeilen[i]?.startsWith('\\')) i++
  }
  return { plus, minus }
}

const zaehle = (liste) => {
  const m = new Map()
  for (const z of liste) m.set(z, (m.get(z) ?? 0) + 1)
  return m
}

/** Zeilen eines Ziels mit Quellen belegen (ein Ziel hat keine entfernten Zeilen, kann sich also nie selbst belegen; Rückgabe: verbraucht[] als [zeile, quelle] oder null, wenn der Rest nicht tragbar ist). */
function belege(plus, pool) {
  const verbraucht = []
  const rest = []
  for (const z of plus) {
    const quellen = pool.get(z)
    let quelle = -1
    if (quellen) for (const [q, n] of quellen) if (n > 0) { quelle = q; break }
    if (quelle < 0) rest.push(z)
    else {
      quellen.set(quelle, quellen.get(quelle) - 1)
      verbraucht.push([z, quelle])
    }
  }
  const tragbar = rest.length <= MAX_REST && rest.every((z) => Buffer.byteLength(z) <= MAX_REST_BYTE)
  if (!tragbar) for (const [z, q] of verbraucht) pool.get(z).set(q, pool.get(z).get(q) + 1)
  return tragbar ? { verbraucht, rest } : null
}

const liste = (pfade) => (pfade.length > 3 ? `${pfade.slice(0, 3).join(', ')} und ${pfade.length - 3} weitere` : pfade.join(', '))

/**
 * Ersetzt Abschnitte verschobener Doku-Dateien in `teile` (je Datei { text, … } wie in pr-diff-bauen.mjs) durch eine Stub-Zeile.
 * `sicher`: Dateiobjekte mit maskierten Pfaden und `steuer`; `kopf(d)`: der Diff-Kopf der Datei. Gibt die Pfade der ersetzten Dateien zurück.
 */
export function stubbeVerschiebung(sicher, teile, kopf) {
  const dateien = []
  sicher.forEach((d, i) => {
    if (d.steuer || !verschiebbar(d.filename)) return
    if (d.previous_filename && !verschiebbar(d.previous_filename)) return
    const z = zeilenAusDiff(teile[i].text)
    if (!z || z.plus.length !== (d.additions ?? 0) || z.minus.length !== (d.deletions ?? 0)) return
    dateien.push({ i, d, plus: z.plus.filter((x) => !leer(x)), minus: z.minus, text: teile[i].text })
  })
  // Entfernte Zeilen je Datei: Zeile → (Datei → Rest). Ein Ziel fragt nie nach Leerzeilen, deren Einträge bleiben unbenutzt.
  const pool = new Map()
  for (const f of dateien) for (const z of f.minus) {
    if (!pool.has(z)) pool.set(z, new Map())
    pool.get(z).set(f.i, (pool.get(z).get(f.i) ?? 0) + 1)
  }
  const ziele = new Map()
  const verbrauchtVon = new Map()
  const zieleVon = new Map()
  for (const f of dateien) {
    // Ein Ziel mit entfernten Zeilen würde sie im Stub verbergen; nur reine Ergänzungen werden Ziel.
    if (f.plus.length === 0 || f.minus.length > 0) continue
    const b = belege(f.plus, pool)
    if (!b) continue
    const quellen = [...new Set(b.verbraucht.map(([, q]) => q))].map((q) => sicher[q].filename)
    const text = `${kopf(f.d)}\nVerschobene Datei ${f.d.filename}: +${b.verbraucht.length} Zeilen aus ${liste(quellen)} verschoben, jede Zeile exakt gegen entfernte Zeilen gegengeprüft`
      + (b.rest.length ? `; ${b.rest.length} nicht verschobene Zeilen:\n${b.rest.map((z) => '+' + z).join('\n')}` : '.')
    // Ohne verbrauchte Zeile ist nichts verschoben (der Text wäre bei sehr langem Pfad sonst gar kürzer); sonst nur, wenn der Stub spart.
    if (b.verbraucht.length === 0 || Buffer.byteLength(text) >= Buffer.byteLength(f.text)) {
      for (const [z, q] of b.verbraucht) pool.get(z).set(q, pool.get(z).get(q) + 1)
      continue
    }
    ziele.set(f.i, text)
    for (const [z, q] of b.verbraucht) {
      if (!verbrauchtVon.has(q)) verbrauchtVon.set(q, new Map())
      verbrauchtVon.get(q).set(z, (verbrauchtVon.get(q).get(z) ?? 0) + 1)
      if (!zieleVon.has(q)) zieleVon.set(q, new Set())
      zieleVon.get(q).add(f.i)
    }
  }
  // Quellen: nur die von gestubbten Zielen verbrauchten Zeilen (und Leerzeilen) fallen weg, der Rest steht in der Stub-Zeile.
  const quellen = new Map()
  for (const f of dateien) {
    const v = verbrauchtVon.get(f.i)
    if (!v) continue
    const frei = new Map(v)
    const uebrig = f.minus.filter((z) => {
      if (leer(z)) return false
      const n = frei.get(z) ?? 0
      if (n > 0) frei.set(z, n - 1)
      return n === 0
    })
    const verborgen = f.minus.length - uebrig.length
    const zeilen = [...uebrig.map((z) => '-' + z), ...f.plus.map((z) => '+' + z)]
    const text = `${kopf(f.d)}\nVerschobene Zeilen ${f.d.filename}: -${verborgen} Zeilen in ${zieleVon.get(f.i).size} Zieldateien wiedergefunden, jede exakt gegengeprüft`
      + (zeilen.length ? `; Rest (${uebrig.length} entfernt, ${f.plus.length} hinzugefügt):\n${zeilen.join('\n')}` : '.')
    if (Buffer.byteLength(text) < Buffer.byteLength(f.text)) quellen.set(f.i, text)
  }
  const ersetzt = []
  for (const [i, text] of [...ziele, ...quellen]) {
    teile[i] = { text, gestubbt: false, fehlt: false }
    ersetzt.push(sicher[i].filename)
  }
  return ersetzt
}
