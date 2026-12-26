/**
 * **Prime-Liste: Bereich „Erneut melden“, nach Grundart gruppiert, dieselbe Seite nur einmal** (07.12.2026).
 *
 * Daniel (07.12.2026, 4.32.267): „wenn die erneut gemeldet werden sollen, dann soll das sichtbar sein in der liste, auch der grund muss da stehen,
 * also bereich erneute meldung, kategorisiert nach grund der wiedermeldung“. Call of the Night stand zweimal da (`B0B6FVJXST`,
 * `0HGZCX1WR9YH6FJX0HXEO8182Y`), beide Adressen zeigen dieselbe Seite.
 *
 * Geprüft mit den echten Teilen: jede Satzart aus `verdachtHinweis()` (`tools/verdacht.mjs`) landet in ihrer Gruppe (keine im „Sonstigen“);
 * `listenAbschnitte()` aus `extension/prime-listen-zeilen.js` an einem kleinen DOM; `fertig()` aus `extension/amazon.js` mit Zwillingen.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'
import { verdachtHinweis } from './verdacht.mjs'

let fehler = 0
const pruefe = (ok, text, info) => {
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${text}`)
  if (!ok) {
    fehler++
    if (info !== undefined) console.log('      ', JSON.stringify(info).slice(0, 500))
  }
}
const lies = (name) => readFileSync(new URL(`../extension/${name}`, import.meta.url), 'utf8')

/* Ein DOM, das nur kann, was die Zeilenbauer brauchen. */
const element = (tag) => ({
  tag,
  className: '',
  textContent: '',
  title: '',
  href: '',
  style: {},
  dataset: {},
  children: [],
  classList: { add() {} },
  appendChild(x) {
    this.children.push(x)
    return x
  },
  addEventListener() {},
  setAttribute() {},
  click() {},
})
const k = vm.createContext({ document: { createElement: element }, String, Object, Array, Boolean, JSON, RegExp })
k.globalThis = k
vm.runInContext(lies('prime-titelseite.js'), k)
vm.runInContext(lies('prime-listen-zeilen.js'), k)

/* 1. Jede Satzart aus verdachtHinweis() hat ihre Gruppe. */
const saetze = {
  quelle: verdachtHinweis({ vorherSeit: '2026-08-31', seit: '2026-10-23' }),
  kanal: verdachtHinweis({ wiedervorlage: 'Kanal-Nachmessung: altes Ja nur aus Amazons Kanal-Angabe, ohne Gegenprobe mit Deutsch (12.10.2026)' }),
  nein: verdachtHinweis({ neinFrist: { messAm: '2026-09-09', alterTage: 89, grund: 'frist' } }),
  'nein ': verdachtHinweis({ neinFrist: { messAm: '2026-09-09', alterTage: 89, grund: 'kachel', kachelAm: '2026-11-01' } }),
  laufend: verdachtHinweis({ laufendeSynchro: { bis: 11, am: '2026-10-15' } }),
  folgen: verdachtHinweis({ folgenzahlFehlt: true }),
  zuordnung: verdachtHinweis({ anbieterZaehlung: { bis: 25, folgen: 24 } }),
  justwatch: verdachtHinweis({ gegenauskunft: 'JustWatch', seit: '2026-11-23' }),
  'justwatch ': verdachtHinweis({ kanalWiderspruch: 'JustWatch' }),
  sonst: verdachtHinweis({ wiedervorlage: 'Daniel bat um Gegenprobe' }),
}
for (const [art, satz] of Object.entries(saetze)) {
  pruefe(k.akPrimeErneutArt(satz).art === art.trim(), `Grundart ${art.trim()}: „${satz.slice(0, 60)}…“`, k.akPrimeErneutArt(satz))
}

/* 2. Der Bereich an einem kleinen DOM. */
const seite = (id) => `https://www.amazon.de/gp/video/detail/${id}`
const COTN = saetze.quelle
const liste = {
  B0NEU00001: { titel: 'Neuer Auftrag', url: seite('B0NEU00001'), eintraege: [{ id: 1, offen: true }] },
  '0HGZCX1WR9YH6FJX0HXEO8182Y': { titel: 'Call of the Night · …O8182Y', url: seite('0HGZCX1WR9YH6FJX0HXEO8182Y'), ausStand: true, eintraege: [], erneut: COTN },
  B0B6FVJXST: { titel: 'Call of the Night', url: seite('B0B6FVJXST'), erneut: COTN, eintraege: [{ id: 141391, offen: true }] },
  B0FRB2TRSF: { titel: 'Bakemonogatari', url: seite('B0FRB2TRSF'), erneut: saetze.nein, eintraege: [{ id: 5081, offen: true }] },
  B0KUROKO02: { titel: 'Kuroko', url: seite('B0KUROKO02'), erneut: saetze.kanal, eintraege: [{ id: 2, offen: true }] },
  B0KUROKO03: { titel: 'Kuroko', url: seite('B0KUROKO03'), erneut: saetze.kanal, eintraege: [{ id: 3, offen: true }] },
}
const welt = {
  fertig: () => false,
  fortschritt: () => 'S1 E1–13',
  gemeldetKurz: () => 'S1 E1–13',
  nichtAngekommen: () => false,
  wiedervorlage: (a) => liste[a].erneut ?? null,
  staffelUebersicht: () => '',
  gtiSprungMerken: () => {},
  nichtBeiPrimeMelden: () => {},
}
const inhalt = element('div')
k.akPrimeListenZeilen(welt).listenAbschnitte(inhalt, Object.entries(liste), null)
const texte = (el) => [el.textContent, ...el.children.flatMap(texte)].filter(Boolean)
const zeilen = inhalt.children.map((el) => ({ klasse: el.className, titel: el.children.find((c) => c.className === 'ak-titel')?.textContent ?? el.textContent, alle: texte(el) }))
const reihe = zeilen.map((z) => z.titel)
pruefe(reihe[0] === 'Neuer Auftrag', 'neue Aufträge stehen zuerst, ohne Abschnitt', reihe)
pruefe(reihe[1] === 'Erneut melden · 4', 'der Bereich „Erneut melden“ zählt jede Seite einmal (4, nicht 5)', reihe)
const gruppen = zeilen.filter((z) => z.klasse.includes('ak-erneut-art')).map((z) => z.titel)
pruefe(JSON.stringify(gruppen) === JSON.stringify(['Zweite Quelle schweigt · 1', 'Kanal-Nachmessung · 2', 'Altes Nein · 1']), 'Gruppen je Grundart in fester Reihenfolge, mit Zahl', gruppen)
const cotn = zeilen.filter((z) => /Call of the Night/.test(z.titel))
pruefe(cotn.length === 1, 'Call of the Night steht einmal da, nicht zweimal', reihe)
pruefe(cotn[0]?.alle.includes('2 Adressen'), 'die Zeile sagt „2 Adressen“', cotn[0]?.alle)
pruefe(cotn[0]?.alle.includes(k.akPrimeErneutText(COTN)) && k.akPrimeErneutText(COTN).length > 80, 'der Grund steht ganz in einer eigenen Zeile', cotn[0]?.alle)
pruefe(!cotn[0]?.alle.some((t) => /gemeldet/.test(t)), 'keine Pille „gemeldet“ an einer offenen Wiedervorlage', cotn[0]?.alle)
pruefe(cotn[0]?.alle.includes('offen'), 'die Pille sagt kurz „offen“', cotn[0]?.alle)
pruefe(zeilen.filter((z) => z.titel === 'Kuroko').length === 2, 'gleicher Titel, andere Kennungen: zwei Seiten, zwei Zeilen', reihe)
pruefe(k.akPrimeErneutText(saetze.nein) === 'Das „nein“ vom 2026-09-09 ist 89 Tage alt', 'der Grundtext lässt nur „Wiedervorlage:“ und „bitte erneut melden“ weg', k.akPrimeErneutText(saetze.nein))

/* 3. fertig() aus amazon.js: ist ein Zwilling erledigt, ist es der andere auch; Zählung ohne Zwillinge. */
const amazon = createRequire(import.meta.url)('../extension/test-lader.cjs').amazonQuelltext()
const schneide = (muster) => new RegExp(muster).exec(amazon)?.[0] ?? ''
const FERTIG = schneide('\\n  /\\*\\* Erledigt ist auch[^\\n]*\\n  function fertig\\(a\\)[^\\n]*\\n  function fertigSelbst\\([^)]*\\) \\{[\\s\\S]*?\\n  \\}')
const ZAHL = schneide('\\n  const offeneZahl = [^\\n]*')
pruefe(FERTIG.includes('fertigSelbst') && ZAHL, 'fertig(), fertigSelbst() und offeneZahl aus amazon.js geschnitten')
const s = vm.createContext({
  liste: { ...liste },
  standZiele: new Set(Object.values(liste).map((e) => e.url)),
  frischGemeldet: new Set([seite('B0B6FVJXST')]),
  erledigt: {},
  Set,
  Object,
  Date,
  String,
  Boolean,
  akPrimeZwillinge: k.akPrimeZwillinge,
  akPrimeOhneZwillinge: k.akPrimeOhneZwillinge,
  akPrimeBruecke: () => false,
})
s.globalThis = s
vm.runInContext(FERTIG + ZAHL, s)
pruefe(vm.runInContext(`fertig('B0B6FVJXST')`, s) === true, 'die gemeldete Adresse ist erledigt')
pruefe(vm.runInContext(`fertig('0HGZCX1WR9YH6FJX0HXEO8182Y')`, s) === true, 'ihr Zwilling (dieselbe Seite) ist es damit auch')
pruefe(vm.runInContext(`fertig('B0KUROKO02')`, s) === false, 'ein anderer Titel bleibt offen')
s.frischGemeldet = new Set()
pruefe(vm.runInContext('offeneZahl()', s) === 5, 'offeneZahl: 6 Einträge, ein Zwillingspaar, also 5', vm.runInContext('offeneZahl()', s))

if (fehler) {
  console.log(`  ✖ ${fehler} Fehler`)
  process.exit(1)
}
console.log('  ✓ Bereich „Erneut melden“: Gruppen, ganzer Grund, eine Zeile je Seite')
