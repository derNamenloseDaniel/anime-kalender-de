// Test für tools/wissensbaum-erhalt.mjs: Inventur, Satzabgleich je Datei samt Ausnahmen, Verweisgrammatik und
// Erreichbarkeit, Prozessfälle; dazu die echten Paare (alte bauer.md bzw. pruefer.md gegen Kern plus Blätter) in einer
// Wegwerf-Kopie mit den Mutanten des Prüfers aus Runde 1 (PR 5721). Größen prüft `tools/wissensbaum-pruefen.mjs`.
// Das Soll der echten Paare sind Mengen aus den Vorher-Zeilen, keine gepflegten Zahlen (Issue 5773).
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { erreichbarkeit, inventur, normalisiere, saetze, vergleiche, verweise } from './wissensbaum-erhalt.mjs'

const WERKZEUG = join(import.meta.dirname, 'wissensbaum-erhalt.mjs')
const REPO = join(import.meta.dirname, '..')
const lauf = (cwd, ...a) => spawnSync(process.execPath, [WERKZEUG, ...a], { cwd, encoding: 'utf8', timeout: 30000 })

function inventurFaelle() {
  const inv = inventur('K47–K49 und K16b, K1. Lehre 214 und Lehre 29.11.2026. `tools/a.mjs` und tools/b.mjs ohne Backticks, `C:/x/y.md`')
  assert.deepEqual([...inv.k].sort(), ['K1', 'K16b', 'K47', 'K48', 'K49'], 'Spanne aufgelöst, Buchstabe bleibt')
  assert.deepEqual([...inv.lehre], ['Lehre 214'], 'Lehre mit Datum ist keine Nummer')
  assert.deepEqual([...inv.pfade], ['tools/a.mjs'], 'nur Repo-Pfade in Backticks')
  assert.equal(inventur('RK5 K5x0 K12-K13').k.has('K5'), false, 'K nach Buchstabe zählt nicht')
  assert.deepEqual([...inventur('K12-K13').k].sort(), ['K12', 'K13'], 'Spanne mit Bindestrich')
}

function satzFaelle() {
  const s = saetze('- **Erster Satz** mit genug Zeichen für die Grenze. Zweiter Satz, ebenfalls lang genug dafür; kurz: x\n## Kopf')
  assert.deepEqual(s.liste, ['- Erster Satz mit genug Zeichen für die Grenze.', 'Zweiter Satz, ebenfalls lang genug dafür;'])
  assert.equal(s.kurz, 3, '„kurz:“, „x“ und „## Kopf“ liegen unter der Grenze')
  assert.deepEqual(saetze('a'.repeat(30)).liste, ['a'.repeat(30)], '30 Zeichen zählen')
  assert.deepEqual(saetze('a'.repeat(29)), { liste: [], kurz: 1 }, '29 Zeichen sind kurz')
  const VORHER = 'Regel K4 gilt immer und überall, Lehre 256. Werkzeug `tools/bau-vergleich.mjs` vor dem Push fahren.'
  const S1 = 'Regel K4 gilt immer und überall, Lehre 256.'
  const S2 = 'Werkzeug `tools/bau-vergleich.mjs` vor dem Push fahren.'
  const voll = vergleiche(VORHER, [`Kern: ${S1}`, `Blatt: **${S2}**`])
  assert.deepEqual(voll.fehlt, [], 'auf zwei Dateien verteilt, Fett-Marken stören nicht')
  assert.deepEqual(voll.zaehler, { saetze: '2/2', kurz: 0, k: '1/1', lehre: '1/1', pfade: '1/1' })
  assert.equal(voll.gesamt, 2)
  assert.deepEqual(vergleiche(S1, ['Regel K4 gilt immer und\nüberall, Lehre 256.']).fehlt, [], 'Zeilenumbruch im Blatt stört nicht')
  assert.deepEqual(vergleiche(S1, ['Regel K4 gilt  immer und überall, Lehre 256.']).fehlt, [], 'doppeltes Leerzeichen stört nicht')
  assert.deepEqual(vergleiche(VORHER, [S1, S2.replace('Push', 'Merge')]).fehlt, [`fehlt Satz: ${S2}`], 'geänderter Satz fehlt')
  const geteilt = vergleiche(VORHER, [S1 + ' Werkzeug `tools/bau-vergleich.mjs`', 'vor dem Push fahren.'])
  assert.deepEqual(geteilt.fehlt, [`fehlt Satz: ${S2}`], 'Satzhälften in zwei Dateien gelten nicht')
  const gruende = [{ satz: S2, grund: 'A4' }]
  assert.deepEqual(vergleiche(VORHER, [S1, 'K4 `tools/bau-vergleich.mjs`'], gruende).fehlt, [], 'Ausnahme mit Grund')
  const leererGrund = vergleiche(VORHER, [S1, '`tools/bau-vergleich.mjs`'], [{ satz: S2, grund: ' ' }])
  assert.deepEqual(leererGrund.fehlt, [`fehlt Satz: ${S2}`, `Ausnahme ohne Grund: ${S2}`], 'Ausnahme ohne Grund deckt nichts')
  assert.deepEqual(vergleiche(VORHER, [S1, S2], gruende).fehlt, [`Ausnahme greift nicht: ${S2}`], 'Satz steht doch noch da')
  const fremd = [{ satz: 'Diesen Satz gab es vorher gar nicht, nie.', grund: 'x' }]
  assert.deepEqual(vergleiche(VORHER, [S1, S2], fremd).fehlt, ['Ausnahme greift nicht: Diesen Satz gab es vorher gar nicht, nie.'])
  assert.deepEqual(vergleiche(VORHER, [S1, S2.replace('`tools/bau-vergleich.mjs`', 'X'), 'K4 Lehre 256']).fehlt.slice(-1), ['fehlt: tools/bau-vergleich.mjs'])
  assert.deepEqual(vergleiche('`tools/a.mjs`', ['ende `tools/a.mjs', 'b` anfang']).fehlt, ['fehlt: tools/a.mjs'], 'offener Backtick paart sich nicht über die Dateigrenze')
  assert.equal(vergleiche('kurz', ['x']).gesamt, 0)
}

function verweisFaelle() {
  const KERN = 'Ordner `b/` (B) und `t/x/` (T).\nBlätter: B eins (vor dem Bau), T zwei (vor dem Test).\nText\nBlatt: B drei (am Ende).\n'
  assert.deepEqual(verweise(KERN), { ziele: ['b/eins.md', 't/x/zwei.md', 'b/drei.md'], fehler: [] })
  assert.deepEqual(verweise(KERN.replace(' (vor dem Test)', '')).fehler, ['Verweis ohne Auslöser: T zwei'])
  assert.deepEqual(verweise(KERN.replace(' (am Ende)', ' ()')).fehler, ['Verweis ohne Auslöser: B drei'])
  assert.deepEqual(verweise(KERN.replace('T zwei', 'Q zwei')).fehler, ['Verweis mit unbekanntem Kürzel: Q zwei'])
  assert.deepEqual(verweise(KERN.replace('(am Ende).', '(am Ende)')).fehler, ['Verweiszeile nicht lesbar: Blatt: B drei (am Ende)'])
  assert.deepEqual(verweise('Blätter siehe unten.\n- Blätter: B eins (x).').ziele, [], 'nur Zeilen, die mit „Blätter:“/„Blatt:“ beginnen')
  const w = join(tmpdir(), 'wurzel')
  const blaetter = ['b/eins.md', 't/x/zwei.md', 'b/drei.md'].map((p) => join(w, p))
  assert.deepEqual(erreichbarkeit(KERN, blaetter, w), { fehler: [], zaehler: '3/3' })
  const ohne = erreichbarkeit(KERN, blaetter.slice(1), w)
  assert.deepEqual(ohne, { fehler: ['Verweis ohne Blatt: b/eins.md'], zaehler: '2/2' })
  const extra = erreichbarkeit(KERN, [...blaetter, join(w, 'b/vier.md')], w)
  assert.deepEqual(extra, { fehler: ['Blatt ohne Verweis: b/vier.md'], zaehler: '3/4' })
}

/** Index (Regel wie `wissensbaum-pruefen.mjs`): je Rolle zwei Glieder; ein Index ist eigene Wurzel, kein Blatt. */
function indexFaelle() {
  const w = join(tmpdir(), 'wurzel')
  const B = '.claude/baum'
  const KERN = `Ordner \`${B}/b/\` (B).\nBlätter: B eins (vor dem Bau), B zwei (vor dem Test).\n`
  const kernBlaetter = ['eins', 'zwei'].map((n) => join(w, B, 'b', `${n}.md`))
  const indexBlaetter = ['a', 'b'].map((n) => join(w, B, 'x', `${n}.md`))
  const INDEX = `# Index\n\n- \`${B}/x/a.md\`: vor dem Push, wenn A berührt ist.\n- [b](x/b.md) — wenn B berührt ist.\n- \`docs/wissen/karte.md\`: Fachnachschlag außerhalb zählt nicht.\n`
  const indizes = [[`${B}/INDEX.md`, INDEX]]
  const alle = [...kernBlaetter, ...indexBlaetter]
  assert.deepEqual(erreichbarkeit(KERN, alle, w, indizes), { fehler: [], zaehler: '4/4' }, 'zwei Blätter über den Index, ohne Kette zum Kern')
  assert.deepEqual(erreichbarkeit(KERN, alle, w), { fehler: ['Blatt ohne Verweis: .claude/baum/x/a.md', 'Blatt ohne Verweis: .claude/baum/x/b.md'], zaehler: '2/4' }, 'ohne Index sind beide Waisen')
  const ohneAusloeser = `- \`${B}/x/a.md\`\n- \`${B}/x/b.md\`\n`
  assert.deepEqual(
    erreichbarkeit(KERN, alle, w, [[`${B}/INDEX.md`, ohneAusloeser]]).fehler,
    [`${B}/INDEX.md: Indexzeile ohne Auslöser: ${B}/x/a.md`, `${B}/INDEX.md: Indexzeile ohne Auslöser: ${B}/x/b.md`],
    'Indexzeile ohne Auslöser',
  )
  const gemischt = `- \`${B}/x/a.md\`: wenn A berührt ist.\n- \`${B}/x/b.md\`\n`
  assert.deepEqual(erreichbarkeit(KERN, alle, w, [[`${B}/INDEX.md`, gemischt]]).fehler, [`${B}/INDEX.md: Indexzeile ohne Auslöser: ${B}/x/b.md`], 'Auslöser zählt je Zeile, nicht je Index')
  const gemischt2 = `- \`${B}/x/a.md\`\n- \`${B}/x/b.md\`: wenn B berührt ist.\n`
  assert.deepEqual(erreichbarkeit(KERN, alle, w, [[`${B}/INDEX.md`, gemischt2]]).fehler, [`${B}/INDEX.md: Indexzeile ohne Auslöser: ${B}/x/a.md`], 'ebenso mit dem Auslöser in der zweiten Zeile')
  const tot = erreichbarkeit(KERN, kernBlaetter, w, indizes)
  assert.deepEqual(tot.fehler, ['Verweis ohne Blatt: .claude/baum/x/a.md', 'Verweis ohne Blatt: .claude/baum/x/b.md'], 'Index nennt Blätter, die es nicht gibt')
  assert.equal(tot.zaehler, '2/2')
  const lose = erreichbarkeit(KERN, [...alle, join(w, B, 'x', 'c.md'), join(w, B, 'x', 'd.md')], w, indizes)
  assert.deepEqual(lose.fehler, ['Blatt ohne Verweis: .claude/baum/x/c.md', 'Blatt ohne Verweis: .claude/baum/x/d.md'], 'Blätter ohne Zeile in Kern und Index')
  assert.equal(lose.zaehler, '4/6')
}

/** Index als Prozess: INDEX.md in einem Unterordner des Baums, Markdown-Link relativ zu ihr, Blatt nur dort verwiesen. */
function indexProzess() {
  const wurzel = mkdtempSync(join(tmpdir(), 'wb-index-'))
  try {
    const satz = 'Dieser Satz steht vorher und nachher wörtlich da.'
    mkdirSync(join(wurzel, '.claude/baum/b/tief'), { recursive: true })
    writeFileSync(join(wurzel, 'vorher.md'), `${satz}\n`)
    writeFileSync(join(wurzel, 'kern.md'), 'Ordner `.claude/baum/b/` (B).\nBlätter: B eins (immer).\n')
    writeFileSync(join(wurzel, '.claude/baum/b/eins.md'), satz)
    writeFileSync(join(wurzel, '.claude/baum/b/tief/zwei.md'), 'x')
    writeFileSync(join(wurzel, '.claude/baum/b/tief/drei.md'), 'y')
    const index = join(wurzel, '.claude/baum/b/INDEX.md')
    writeFileSync(index, '- [zwei](tief/zwei.md): wenn Z berührt ist.\n- [drei](tief/drei.md): wenn D berührt ist.\n')
    const args = ['--vorher', 'vorher.md', '--kern', 'kern.md', '--baum', '.claude/baum']
    const gruen = lauf(wurzel, ...args)
    assert.equal(gruen.status, 0, gruen.stdout + gruen.stderr)
    assert.match(gruen.stdout, /; Blätter 3\/3 verwiesen;/, 'Links relativ zur Index-Datei, Index selbst kein Blatt')
    writeFileSync(index, '- [zwei](tief/zwei.md): wenn Z berührt ist.\n- [drei](drei.md): wenn D berührt ist.\n')
    const falsch = lauf(wurzel, ...args)
    assert.equal(falsch.status, 1, 'Link zeigt neben die Index-Datei')
    assert.match(falsch.stdout, /^Verweis ohne Blatt: \.claude\/baum\/b\/drei\.md$/m)
    assert.match(falsch.stdout, /^Blatt ohne Verweis: \.claude\/baum\/b\/tief\/drei\.md$/m)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

/** Wurzel-Scheibe (S4): mehrere Vorher-Dateien, ein Kern, kein Baum. */
function wurzelFaelle(wurzel, satz) {
  const zwei = 'Der zweite Satz kommt aus einer anderen Vorher-Datei.'
  writeFileSync(join(wurzel, 'v1.md'), `${satz} K4\n`)
  writeFileSync(join(wurzel, 'v2.md'), `${zwei} Lehre 12\n`)
  writeFileSync(join(wurzel, 'wurzel.md'), `${satz} K4\n${zwei} Lehre 12\n`)
  const args = ['--vorher', 'v1.md', '--vorher', 'v2.md', '--kern', 'wurzel.md']
  const gruen = lauf(wurzel, ...args)
  assert.equal(gruen.status, 0, gruen.stdout + gruen.stderr)
  assert.match(gruen.stdout, /^Erhalt: Sätze 2\/2 .*Lehre 1\/1.*; Blätter 0\/0 verwiesen/m, 'beide Vorher-Dateien zählen, kein Baum')
  const ohneWert = lauf(wurzel, ...args, '--vorher')
  assert.equal(ohneWert.status, 0, `--vorher am Ende ohne Wert wird ignoriert: ${ohneWert.stdout}${ohneWert.stderr}`)
  const nurLeer = lauf(wurzel, '--kern', 'wurzel.md', '--vorher')
  assert.equal(nurLeer.status, 2, '--vorher ohne Datei → Aufruffehler')
  writeFileSync(join(wurzel, 'leer.md'), 'kurz')
  const zweiKern = lauf(wurzel, ...args, '--kern', 'leer.md')
  assert.equal(zweiKern.status, 0, 'bei zwei --kern gilt der erste')
  writeFileSync(join(wurzel, 'verweis.md'), `Ordner \`gibtsnicht/\` (B).\nBlätter: B x (immer).\n${satz} K4\n${zwei} Lehre 12\n`)
  const ohneBaum = lauf(wurzel, '--vorher', 'v1.md', '--vorher', 'v2.md', '--kern', 'verweis.md')
  assert.equal(ohneBaum.status, 0, `ohne --baum keine Erreichbarkeitsprüfung: ${ohneBaum.stdout}`)
  assert.doesNotMatch(ohneBaum.stdout, /Verweis ohne Blatt/)
  writeFileSync(join(wurzel, 'wurzel.md'), `${satz} K4\n`)
  const lueck = lauf(wurzel, ...args)
  assert.equal(lueck.status, 1, 'Satz der zweiten Vorher-Datei fehlt im Kern')
  assert.match(lueck.stdout, /^fehlt Satz: Der zweite Satz/m)
  assert.match(lueck.stdout, /^fehlt: Lehre 12$/m)
}

function prozessFaelle() {
  const wurzel = mkdtempSync(join(tmpdir(), 'wb-erhalt-'))
  try {
    const satz = 'Dieser Satz steht vorher und nachher wörtlich da.'
    writeFileSync(join(wurzel, 'vorher.md'), `${satz} K4\n`)
    mkdirSync(join(wurzel, 'baum', 'b', 'tief'), { recursive: true })
    writeFileSync(join(wurzel, 'kern.md'), 'Ordner `baum/b/` (B).\nBlätter: B eins (immer).\n')
    writeFileSync(join(wurzel, 'baum', 'b', 'eins.md'), `${satz} K4`)
    writeFileSync(join(wurzel, 'baum', 'b', 'notiz.txt'), 'kein Blatt')
    const args = ['--vorher', 'vorher.md', '--kern', 'kern.md', '--baum', 'baum']
    const gruen = lauf(wurzel, ...args)
    assert.equal(gruen.status, 0, gruen.stdout + gruen.stderr)
    const zeile = 'Erhalt: Sätze 1/1 (0 Ausnahmen, 1 kurz), K 1/1, Lehre 0/0, Pfade 0/0; Blätter 1/1 verwiesen; Kern 47 Zeichen'
    assert.match(gruen.stdout, new RegExp(`^${zeile.replace(/[()/]/g, '\\$&')}$`, 'm'), 'nur .md, Kürzel relativ zum Arbeitsordner')
    writeFileSync(join(wurzel, 'baum', 'b', 'tief', 'zwei.md'), 'x')
    const tief = lauf(wurzel, ...args)
    assert.equal(tief.status, 1, 'Unterordner werden gelesen')
    assert.match(tief.stdout, /^Blatt ohne Verweis: baum\/b\/tief\/zwei\.md$/m)
    rmSync(join(wurzel, 'baum', 'b', 'tief'), { recursive: true })
    writeFileSync(join(wurzel, 'leer.md'), 'kurz')
    const leer = lauf(wurzel, '--vorher', 'leer.md', '--kern', 'kern.md', '--baum', 'baum')
    assert.equal(leer.status, 1, 'Vorher ohne Sätze ist rot')
    assert.match(leer.stderr, /^Vorher-Datei ohne Sätze/m)
    writeFileSync(join(wurzel, 'aus.json'), JSON.stringify([{ satz, grund: 'g' }]))
    const aus = lauf(wurzel, ...args, '--ausnahmen', 'aus.json')
    assert.equal(aus.status, 1, 'Ausnahme für einen erhaltenen Satz ist rot')
    assert.match(aus.stdout, /^Ausnahme greift nicht: Dieser Satz/m)
    wurzelFaelle(wurzel, satz)
    for (const fehlt of ['--vorher', '--kern']) {
      const i = args.indexOf(fehlt)
      const r = lauf(wurzel, ...args.slice(0, i), ...args.slice(i + 2))
      assert.equal(r.status, 2, `ohne ${fehlt}`)
      assert.match(r.stderr, /^Aufruf: node tools\/wissensbaum-erhalt\.mjs/m)
    }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

/** Sollmenge = Sätze der Vorher-Datei: fehlt ohne Ausnahme (`verloren`), Ausnahme ohne Lücke (`veraltet`). */
function satzMengen(vorher, texte, ausnahmen) {
  const neu = texte.map(normalisiere)
  const soll = saetze(vorher).liste
  const fehlend = new Set(soll.filter((s) => !neu.some((n) => n.includes(s))))
  const erlaubt = new Set(ausnahmen.map((a) => normalisiere(a.satz).trim()))
  return { verloren: [...fehlend].filter((s) => !erlaubt.has(s)), veraltet: [...erlaubt].filter((s) => !fehlend.has(s)) }
}

/** Dateien eines Paars unter `w`: Vorher-Text, Kern, Blätter (ohne INDEX.md) und Ausnahmen laut Aufrufargumenten. */
function paarDateien(w, args) {
  const pfad = (name) => join(w, args[args.indexOf(name) + 1])
  const lies = (p) => readFileSync(p, 'utf8')
  const blaetter = readdirSync(pfad('--baum'), { recursive: true })
    .filter((n) => n.endsWith('.md') && basename(n) !== 'INDEX.md')
    .map((n) => lies(join(pfad('--baum'), n)))
  return { vorher: lies(pfad('--vorher')), texte: [lies(pfad('--kern')), ...blaetter], blaetter: blaetter.length, ausnahmen: JSON.parse(lies(pfad('--ausnahmen'))) }
}

/** Grünes Paar: keine Zeile verloren (jede fehlende steht mit Namen im Fund), Schlusszeile aus den Quellen abgeleitet. */
function pruefePaar(w, args, r) {
  const { vorher, texte, blaetter, ausnahmen } = paarDateien(w, args)
  assert.deepEqual(satzMengen(vorher, texte, ausnahmen), { verloren: [], veraltet: [] }, 'Sätze der Vorher-Datei')
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const { liste, kurz } = saetze(vorher)
  const erlaubt = new Set(ausnahmen.map((a) => normalisiere(a.satz).trim()))
  const inv = inventur(vorher)
  const voll = (n) => `${n}/${n}`
  assert.ok(liste.length && blaetter && inv.pfade.size, `${args[1]}: Vorher-Datei oder Baum leer gelesen`)
  const zeile =
    `Erhalt: Sätze ${liste.filter((s) => !erlaubt.has(s)).length}/${liste.length} (${ausnahmen.length} Ausnahmen, ${kurz} kurz), ` +
    `K ${voll(inv.k.size)}, Lehre ${voll(inv.lehre.size)}, Pfade ${voll(inv.pfade.size)}; Blätter ${voll(blaetter)} verwiesen; Kern ${texte[0].length} Zeichen`
  assert.equal(r.stdout.trimEnd(), zeile)
}

/** Menge statt Zahl: ein Verlust fällt auch auf, wenn gleich viele Sätze dazukommen; je Rolle zwei Glieder. */
function mengenFaelle() {
  const [a, b, c, d] = ['eins', 'zwei', 'drei', 'vier'].map((n) => `Der Satz ${n} ist lang genug für die Grenze.`)
  const vorher = [a, b, c, d].join('\n')
  const ersatz = 'Ein neuer Satz füllt die Lücke der Zahl auf.'
  assert.deepEqual(satzMengen(vorher, [`${a}\n${ersatz}`, `**${c}**\n${ersatz}`], []), { verloren: [b, d], veraltet: [] }, 'beide Verluste mit Namen')
  assert.deepEqual(satzMengen(vorher, [a, c], [{ satz: b }, { satz: `**${d}**` }]), { verloren: [], veraltet: [] }, 'Ausnahmen decken genau die Lücken')
  assert.deepEqual(satzMengen(vorher, [a, b, c], [{ satz: a }, { satz: ersatz }, { satz: d }]), { verloren: [], veraltet: [a, ersatz] })
  assert.deepEqual(satzMengen(vorher, [a, b], [{ satz: c }]), { verloren: [d], veraltet: [] }, 'eine Ausnahme deckt nur ihren Satz')
}

const WURZEL_ORDNER = ['kommunikation', 'dirigent', 'lernen', 'werkzeuge', 'betrieb', 'daten', 'bauen/regeln']
const ECHT = ['--vorher', 'tools/wissensbaum/bauer-vorher.txt', '--kern', '.claude/agents/bauer.md', '--baum', '.claude/baum']
const AUSNAHMEN = ['--ausnahmen', 'tools/wissensbaum/bauer-ausnahmen.json']

/** Echtes Paar in eine Wegwerf-Wurzel kopieren, `aendern` darauf anwenden, Werkzeug dort fahren, `danach` vor dem Löschen. */
function echtLauf(aendern = () => {}, danach = () => {}) {
  const w = mkdtempSync(join(tmpdir(), 'wb-echt-'))
  try {
    for (const p of ['tools/wissensbaum', '.claude/agents/bauer.md', '.claude/baum']) cpSync(join(REPO, p), join(w, p), { recursive: true })
    // Blätter des Prüfers und der Wurzel (S4) gehören zu ihren Paaren, sonst zählen sie hier als Waisen.
    for (const d of ['pruefen/pruefer', 'analyst', ...WURZEL_ORDNER]) rmSync(join(w, '.claude/baum', d), { recursive: true, force: true })
    aendern(w)
    const r = lauf(w, ...ECHT, ...AUSNAHMEN)
    danach(w, r)
    return r
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

function ersetze(w, pfad, alt, neu) {
  const text = readFileSync(join(w, pfad), 'utf8')
  assert.ok(text.includes(alt), `${pfad} enthält ${alt}`)
  writeFileSync(join(w, pfad), text.split(alt).join(neu))
}

function echtesPaar() {
  echtLauf(undefined, (w, r) => pruefePaar(w, [...ECHT, ...AUSNAHMEN], r))
  const lehren = inventur(readFileSync(join(REPO, 'tools/wissensbaum/bauer-vorher.txt'), 'utf8')).lehre.size
  const blattWeg = ['bauen/runden', 'bauen/patchnotes', 'bauen/rolle-und-grenzen', 'pruefen/testen/zusagen']
  for (const b of blattWeg) {
    const r = echtLauf((w) => rmSync(join(w, '.claude/baum', `${b}.md`)))
    assert.equal(r.status, 1, `Blatt ${b} gelöscht`)
    assert.match(r.stdout, new RegExp(`^Verweis ohne Blatt: \\.claude/baum/${b}\\.md$`, 'm'))
    assert.match(r.stdout, /^fehlt Satz: /m, `${b}: Wortlaut verloren`)
  }
  const lehre = echtLauf((w) => {
    const tests = join(w, '.claude/baum/pruefen/testen/tests.md')
    const zeilen = readFileSync(tests, 'utf8').split('\n')
    const rest = zeilen.filter((z) => !z.startsWith('- **Fremde Werte aus echter Ausgabe (Lehre 284'))
    assert.equal(rest.length, zeilen.length - 1)
    writeFileSync(tests, rest.join('\n'))
  })
  assert.equal(lehre.status, 1, 'Satz zu Lehre 284 gelöscht (die Inventur allein sieht es nicht: Lehre 284 steht auch anderswo)')
  assert.match(lehre.stdout, /^fehlt Satz: - Fremde Werte aus echter Ausgabe \(Lehre 284, 29\.11\.2026\): Vergleicht/m)
  assert.ok(lehre.stdout.includes(`, Lehre ${lehren}/${lehren}, `), lehre.stdout)
  const ohneZeilen = echtLauf((w) => ersetze(w, '.claude/agents/bauer.md', '\nBlätter: ', '\nBlaetter: '))
  assert.equal(ohneZeilen.status, 1, 'alle „Blätter:“-Zeilen entfernt')
  const [, nurIndex, gesamt] = /; Blätter (\d+)\/(\d+) verwiesen;/.exec(ohneZeilen.stdout).map(Number)
  assert.ok(nurIndex > 0 && nurIndex < gesamt, ohneZeilen.stdout)
  const ohneAusloeser = echtLauf((w) => ersetze(w, '.claude/agents/bauer.md', 'B runden (nach dem Prüferurteil, vor dem Bericht)', 'B runden'))
  assert.equal(ohneAusloeser.status, 1)
  assert.match(ohneAusloeser.stdout, /^Verweis ohne Auslöser: B runden$/m)
  const altWieder = echtLauf((w) => ersetze(w, '.claude/baum/bauen/pr-ablauf.md', 'von der Basis), dann die Tabelle in beruehrt-1 bis beruehrt-3;', 'von main), dann die Tabelle oben;'))
  assert.equal(altWieder.status, 1, 'alter Satz wieder da: Ausnahme veraltet')
  assert.match(altWieder.stdout, /^Ausnahme greift nicht: `umfang-grenzen\.json` von main\), dann die Tabelle oben;$/m)
  const ohneIndexZeile = echtLauf((w) => {
    const index = join(w, '.claude/baum/pruefen/testen/INDEX.md')
    writeFileSync(index, readFileSync(index, 'utf8').split('\n').filter((z) => !z.includes('beruehrt-1b.md')).join('\n'))
  })
  assert.equal(ohneIndexZeile.status, 1, 'Indexzeile des Fortsetzungsblatts entfernt')
  assert.match(ohneIndexZeile.stdout, /^Blatt ohne Verweis: \.claude\/baum\/pruefen\/testen\/beruehrt-1b\.md$/m)
  const ohneIndex = echtLauf((w) => rmSync(join(w, '.claude/baum/pruefen/testen/INDEX.md')))
  assert.equal(ohneIndex.status, 1, 'Index gelöscht')
  assert.ok(ohneIndex.stdout.includes(`; Blätter ${gesamt - nurIndex}/${gesamt} verwiesen;`), `ohne Index verweist nur der Kern: ${ohneIndex.stdout}`)
}

const PRUEFER = ['--vorher', 'tools/wissensbaum/pruefer-vorher.txt', '--kern', '.claude/agents/pruefer.md', '--baum', '.claude/baum/pruefen/pruefer', '--ausnahmen', 'tools/wissensbaum/pruefer-ausnahmen.json']

/** Prüfer-Paar (S3) in einer Wegwerf-Wurzel: grün gegen die Sollmenge, dazu drei Mutanten rot. */
function prueferPaar() {
  const fahre = (aendern = () => {}, danach = () => {}) => {
    const w = mkdtempSync(join(tmpdir(), 'wb-pruefer-'))
    try {
      for (const p of ['tools/wissensbaum', '.claude/agents/pruefer.md', '.claude/baum/pruefen/pruefer']) cpSync(join(REPO, p), join(w, p), { recursive: true })
      aendern(w)
      const r = lauf(w, ...PRUEFER)
      danach(w, r)
      return r
    } finally {
      rmSync(w, { recursive: true, force: true })
    }
  }
  fahre(undefined, (w, r) => pruefePaar(w, PRUEFER, r))
  const urteil = fahre((w) => rmSync(join(w, '.claude/baum/pruefen/pruefer/urteil.md')))
  assert.equal(urteil.status, 1, 'Blatt urteil gelöscht')
  assert.match(urteil.stdout, /^Verweis ohne Blatt: \.claude\/baum\/pruefen\/pruefer\/urteil\.md$/m)
  assert.match(urteil.stdout, /^fehlt Satz: /m, 'Wortlaut des Urteilsformats verloren')
  // Zeile weg, Ersatzzeile dazu: die Zahl der Zeilen bleibt, die Menge nicht.
  let verloren
  const satz = fahre(
    (w) => {
      const datei = join(w, '.claude/baum/pruefen/pruefer/k9o-k13.md')
      const zeilen = readFileSync(datei, 'utf8').split('\n')
      const rest = zeilen.filter((z) => !z.startsWith('- **K13 Kommentar-Erkennung:**'))
      assert.equal(rest.length, zeilen.length - 1)
      writeFileSync(datei, [...rest, '- Ein neuer Regelsatz, der die Lücke in der Zahl füllt.'].join('\n'))
    },
    (w) => {
      const p = paarDateien(w, PRUEFER)
      verloren = satzMengen(p.vorher, p.texte, p.ausnahmen).verloren
    },
  )
  assert.equal(satz.status, 1, 'Satz zu K13 gelöscht')
  assert.match(satz.stdout, /^fehlt Satz: - K13 Kommentar-Erkennung:/m)
  assert.ok(verloren.length && verloren[0].startsWith('- K13 Kommentar-Erkennung:'), verloren.join(' | '))
  assert.deepEqual(satz.stdout.split('\n').filter((z) => z.startsWith('fehlt Satz: ')), verloren.map((s) => `fehlt Satz: ${s}`), 'Werkzeug nennt genau die verlorene Menge')
  const ohneZeile = fahre((w) => ersetze(w, '.claude/agents/pruefer.md', '\nBlätter: P ticket-bericht', '\nBlaetter: P ticket-bericht'))
  assert.equal(ohneZeile.status, 1, 'Verweiszeile entfernt')
  assert.match(ohneZeile.stdout, /^Blatt ohne Verweis: \.claude\/baum\/pruefen\/pruefer\/ticket-bericht\.md$/m)
}

const WURZEL = ['--vorher', 'tools/wissensbaum/wurzel-vorher.txt', '--kern', 'kern.md', '--baum', '.claude/baum', '--ausnahmen', 'tools/wissensbaum/wurzel-ausnahmen.json']

/**
 * Wurzel-Paar aus `quelle` in `w` aufbauen. Der ganze Baum kommt mit, ohne die Blätter der anderen Kerne: was neu
 * dazukommt, auch in einem neuen Ordner, braucht eine Wurzelzeile.
 */
function baueWurzel(quelle, w) {
  cpSync(join(quelle, 'tools/wissensbaum'), join(w, 'tools/wissensbaum'), { recursive: true })
  cpSync(join(quelle, '.claude/baum'), join(w, '.claude/baum'), { recursive: true })
  const bauer = readdirSync(join(w, '.claude/baum/bauen')).filter((n) => n !== 'regeln')
  for (const d of ['pruefen', 'analyst', ...bauer.map((n) => `bauen/${n}`)]) rmSync(join(w, '.claude/baum', d), { recursive: true, force: true })
  const kern = ['CLAUDE.md', '.claude/rules/00-wurzel.md'].map((p) => readFileSync(join(quelle, p), 'utf8')).join('')
  writeFileSync(join(w, 'kern.md'), kern)
}

function wurzelLauf(aendern = () => {}, danach = () => {}, quelle = REPO) {
  const w = mkdtempSync(join(tmpdir(), 'wb-wurzel-'))
  try {
    baueWurzel(quelle, w)
    aendern(w)
    const r = lauf(w, ...WURZEL)
    danach(w, r)
    return r
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

/** Funde ohne die Schlusszeile: die Paarfälle prüfen die ganze Liste, nicht nur eine Zeile darin. */
function funde(r, name) {
  assert.equal(r.status, 1, `${name}: ${r.stdout}${r.stderr}`)
  return r.stdout.trimEnd().split('\n').slice(0, -1).sort()
}

/** Paar Wurzelzeile/Blatt (Issue 5773, A6): je Richtung und Umbenennung zwei Glieder; kein Satz geht dabei verloren. */
function wurzelZeilenFaelle() {
  const B = '.claude/baum'
  const neu = [`${B}/dirigent/neuling.md`, `${B}/neuordner/neuling.md`]
  const quelle = mkdtempSync(join(tmpdir(), 'wb-quelle-'))
  try {
    for (const p of ['tools/wissensbaum', B, 'CLAUDE.md', '.claude/rules/00-wurzel.md']) cpSync(join(REPO, p), join(quelle, p), { recursive: true })
    mkdirSync(join(quelle, B, 'neuordner'))
    for (const p of neu) writeFileSync(join(quelle, p), '# Neuling\n')
    const ohneZeile = wurzelLauf(undefined, undefined, quelle)
    assert.deepEqual(funde(ohneZeile, 'Blatt ohne Wurzelzeile'), neu.map((p) => `Blatt ohne Verweis: ${p}`))
  } finally {
    rmSync(quelle, { recursive: true, force: true })
  }
  const ohneBlatt = wurzelLauf((w) => ersetze(w, 'kern.md', '\nBlatt: N grundsaetze (', '\nBlätter: N geist (nie), K spuk (nie).\nBlatt: N grundsaetze ('))
  assert.deepEqual(funde(ohneBlatt, 'Wurzelzeile ohne Blatt'), [`Verweis ohne Blatt: ${B}/daten/geist.md`, `Verweis ohne Blatt: ${B}/kommunikation/spuk.md`])
  const paare = [['dirigent/fragen', 'dirigent/rueckfragen'], ['lernen/belegen', 'lernen/nachweisen']]
  const umbenannt = wurzelLauf((w) => {
    for (const [alt, nach] of paare) renameSync(join(w, B, `${alt}.md`), join(w, B, `${nach}.md`))
  })
  assert.deepEqual(
    funde(umbenannt, 'umbenanntes Blatt'),
    paare.flatMap(([alt, nach]) => [`Blatt ohne Verweis: ${B}/${nach}.md`, `Verweis ohne Blatt: ${B}/${alt}.md`]).sort(),
  )
}

/** Wurzel-Paar (S4): alte Regeldateien plus CLAUDE.md gegen CLAUDE.md + Wurzel und die S4-Blätter. */
function wurzelPaar() {
  const fahre = wurzelLauf
  fahre(undefined, (w, r) => pruefePaar(w, WURZEL, r))
  const fragen = fahre((w) => rmSync(join(w, '.claude/baum/dirigent/fragen.md')))
  assert.equal(fragen.status, 1, 'Blatt fragen gelöscht')
  assert.match(fragen.stdout, /^Verweis ohne Blatt: \.claude\/baum\/dirigent\/fragen\.md$/m)
  assert.match(fragen.stdout, /^fehlt Satz: /m, 'Wortlaut der Frageregel verloren')
  const satz = fahre((w) => ersetze(w, '.claude/baum/daten/grundsaetze.md', '- **Datenkorrektur gehört ins Repo', '- **Datenkorrektur gehört nicht ins Repo'))
  assert.equal(satz.status, 1, 'Grundsatz umformuliert')
  assert.match(satz.stdout, /^fehlt Satz: - Datenkorrektur gehört ins Repo/m)
  const ohneZeile = fahre((w) => ersetze(w, 'kern.md', '\nBlatt: N grundsaetze', '\nBlatt N grundsaetze'))
  assert.equal(ohneZeile.status, 1, 'Verweiszeile entfernt')
  assert.match(ohneZeile.stdout, /^Blatt ohne Verweis: \.claude\/baum\/daten\/grundsaetze\.md$/m)
}

inventurFaelle()
satzFaelle()
verweisFaelle()
indexFaelle()
mengenFaelle()
prozessFaelle()
indexProzess()
echtesPaar()
prueferPaar()
wurzelPaar()
wurzelZeilenFaelle()
console.log('wissensbaum-erhalt ok: Bauer-Paar grün und 10 Mutanten rot (zwei davon am Index), Index-Fälle mit je zwei Gliedern, Prüfer-Paar grün und 3 Mutanten rot, Wurzel-Paar grün und 6 Mutanten rot')
