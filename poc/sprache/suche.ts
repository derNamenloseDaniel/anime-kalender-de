// Gegenstück zu suche.blood: `bigramme` bis `wortTrifftUngefaehr` wörtlich aus web/src/lib/search.ts, dazu `--schnell` (gleiche Regeln, ohne Sets und Listen je Vergleich).
import { readFileSync } from 'node:fs'

function bigramme(w: string): Set<string> {
  const out = new Set<string>()
  for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2))
  return out
}

function aehnlichkeit(a: string, b: string, A: Set<string> = bigramme(a)): number {
  const B = bigramme(b)
  if (!A.size || !B.size) return a === b ? 1 : 0
  let gemeinsam = 0
  for (const g of A) if (B.has(g)) gemeinsam++
  return (2 * gemeinsam) / (A.size + B.size)
}

function abstand(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let vorige = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const aktuelle = [i]
    let zeilenMin = i
    for (let j = 1; j <= b.length; j++) {
      const kosten = a[i - 1] === b[j - 1] ? 0 : 1
      const wert = Math.min(aktuelle[j - 1] + 1, vorige[j] + 1, vorige[j - 1] + kosten)
      aktuelle.push(wert)
      if (wert < zeilenMin) zeilenMin = wert
    }
    if (zeilenMin > max) return max + 1
    vorige = aktuelle
  }
  return vorige[b.length]
}

const toleranz = (laenge: number): number => (laenge <= 2 ? 0 : laenge <= 6 ? 1 : 2)

function wortTrifftUngefaehr(suchwort: string, heuhaufen: string[]): boolean {
  const tol = toleranz(suchwort.length)
  if (!tol) return false
  const paare = suchwort.length >= 5 ? bigramme(suchwort) : undefined
  for (const wort of heuhaufen) {
    if (suchwort.length >= 4 && wort.length >= 4 && (wort.startsWith(suchwort) || suchwort.startsWith(wort))) return true
    if (abstand(suchwort, wort, tol) <= tol) return true
    if (paare && wort.length >= 5 && aehnlichkeit(suchwort, wort, paare) >= 0.6) return true
  }
  return false
}

const zeileA = new Uint8Array(256)
const zeileB = new Uint8Array(256)

function abstandSchnell(a: string, b: string, max: number): number {
  const n = b.length
  if (Math.abs(a.length - n) > max) return max + 1
  let vorige = zeileA
  let aktuelle = zeileB
  for (let j = 0; j <= n; j++) vorige[j] = j
  for (let i = 1; i <= a.length; i++) {
    const c = a.charCodeAt(i - 1)
    aktuelle[0] = i
    let min = i
    for (let j = 1; j <= n; j++) {
      let w = vorige[j - 1] + (c === b.charCodeAt(j - 1) ? 0 : 1)
      if (vorige[j] + 1 < w) w = vorige[j] + 1
      if (aktuelle[j - 1] + 1 < w) w = aktuelle[j - 1] + 1
      aktuelle[j] = w
      if (w < min) min = w
    }
    if (min > max) return max + 1
    const t = vorige
    vorige = aktuelle
    aktuelle = t
  }
  return vorige[n]
}

/** Buchstabenpaare ohne Doppelte als Zahlen; ein Wort hat wenige, die lineare Suche schlägt jedes Set. */
function paareSchnell(w: string): number[] {
  const out: number[] = []
  for (let i = 1; i < w.length; i++) {
    const p = w.charCodeAt(i - 1) * 65536 + w.charCodeAt(i)
    if (!out.includes(p)) out.push(p)
  }
  return out
}

const paareJeWort = new Map<string, number[]>()

function paareVon(w: string): number[] {
  let p = paareJeWort.get(w)
  if (!p) paareJeWort.set(w, (p = paareSchnell(w)))
  return p
}

function trifftSchnell(suchwort: string, heuhaufen: string[]): boolean {
  const tol = toleranz(suchwort.length)
  if (!tol) return false
  const paare = suchwort.length >= 5 ? paareVon(suchwort) : undefined
  for (const wort of heuhaufen) {
    if (suchwort.length >= 4 && wort.length >= 4 && (wort.startsWith(suchwort) || suchwort.startsWith(wort))) return true
    if (abstandSchnell(suchwort, wort, tol) <= tol) return true
    if (paare && wort.length >= 5) {
      const andere = paareVon(wort)
      let gemeinsam = 0
      for (const p of paare) if (andere.includes(p)) gemeinsam++
      if ((2 * gemeinsam) / (paare.length + andere.length) >= 0.6) return true
    }
  }
  return false
}

const [titelDatei, fragenDatei, runden, art] = process.argv.slice(2)
const lies = (d: string) => readFileSync(d, 'utf8').trimEnd().split('\n').map((z) => z.split(' ').filter(Boolean))
const titel = lies(titelDatei)
const fragen = lies(fragenDatei)
const trifft = art === '--schnell' ? trifftSchnell : wortTrifftUngefaehr
let anzahl = 0
let summe = 0
for (let r = 0; r < Number(runden); r++) {
  anzahl = 0
  fragen.forEach(([frage], q) =>
    titel.forEach((woerter, t) => {
      if (!trifft(frage, woerter)) return
      anzahl++
      summe += (t + 1) * (q + 1)
    }),
  )
}
console.log(`treffer ${anzahl} summe ${summe}`)
