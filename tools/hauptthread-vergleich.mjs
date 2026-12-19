/**
 * Zwei Bauten abwechselnd auf dem Hauptthread messen (A, B, B, A, A, B …) und Paar für Paar vergleichen: Laständerungen der Maschine
 * treffen so beide Seiten gleich, nicht nur die Reihe, die gerade läuft. Je Lauf ein Aufruf von tools/hauptthread-messen.mjs
 * (1 TBT-Lauf + 1 Profil-Lauf, Ausgabe --json). Je Kennzahl (TBT, Eigenzeit je benannter Funktion): Median der Paar-Differenzen B−A,
 * Spanne, Zahl der Paare mit B<A und Urteil besser / schlechter / im Rauschen (Regel in hauptthread-vergleich-rechnen.mjs).
 * Bau mit Quellkarte: `npx vite build --sourcemap --outDir <ordner>` (je Stand einen).
 * Aufruf: `node tools/hauptthread-vergleich.mjs <dist-a> <dist-b> [--route kalender|datenbank|titel|#/…] [--titel <adresse>]
 *   [--paare 7] [--funktion f1,f2] [--drossel 4] [--dauer 9000] [--speicher <datei.json>] [--json]`
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { routeHash } from './hauptthread-auswertung.mjs'
import { argsLesen, bericht, messArgs, paarWerte, reihenfolge, vergleiche } from './hauptthread-vergleich-rechnen.mjs'

// Frist je Messaufruf: 2 Läufe zu 9 s Wartezeit plus Start, bei 4× Drossel gemessen ca. 25 s; 180 s fängt einen Hänger ab.
const FRIST_MS = 180_000

/** Ein Messlauf eines Baus → Ergebnis-JSON von hauptthread-messen. */
function messeEinmal(dist, einst) {
  const r = spawnSync(process.execPath, messArgs(dist, einst), { encoding: 'utf8', timeout: FRIST_MS, maxBuffer: 256 * 1024 * 1024 })
  if (r.error || r.status !== 0) throw new Error(`hauptthread-messen ${dist}: ${r.error?.message ?? (r.stderr || r.stdout).trim().slice(0, 400)}`)
  const start = r.stdout.indexOf('{')
  if (start < 0) throw new Error(`hauptthread-messen ${dist}: keine JSON-Ausgabe (${r.stdout.trim().slice(0, 200)})`)
  return JSON.parse(r.stdout.slice(start))
}

const einst = argsLesen(process.argv.slice(2))
if (einst.fehler) {
  console.error(`hauptthread-vergleich: ${einst.fehler}\nAufruf: node tools/hauptthread-vergleich.mjs <dist-a> <dist-b> [--route kalender|datenbank|titel] [--titel <adresse>] [--paare 7] [--funktion f1,f2] [--json]`)
  process.exit(2)
}
const dist = { a: resolve(einst.distA), b: resolve(einst.distB) }
for (const [seite, d] of Object.entries(dist)) {
  if (!existsSync(join(d, 'index.html'))) {
    console.error(`hauptthread-vergleich: Bau ${seite.toUpperCase()} ${d}: kein dist-Ordner mit index.html`)
    process.exit(2)
  }
}
const paare = []
for (let i = 0; i < einst.paare; i++) {
  const lauf = {}
  for (const seite of reihenfolge(i)) {
    lauf[seite] = paarWerte(messeEinmal(dist[seite], einst), einst.funktion)
    if (!einst.json) console.error(`Paar ${i + 1}/${einst.paare} ${seite.toUpperCase()}: TBT ${Math.round(lauf[seite].tbt)} ms`)
  }
  paare.push(lauf)
}
const erg = { route: routeHash(einst.route, einst.titel), drossel: einst.drossel, paare: einst.paare, kennzahlen: vergleiche(paare), reihenfolge: paare.map((_, i) => reihenfolge(i).join('')), rohwerte: paare }
console.log(einst.json ? JSON.stringify(erg, null, 2) : bericht(erg))
