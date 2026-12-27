// Schreibt die Titelwörter (normalisiert wie in der App) und 60 Suchwörter mit Tippfehlern.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { woerter } from '../../web/src/lib/search.ts'

const titel = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as { titleDe?: string; titleEn?: string; titleRomaji?: string; titleNative?: string }[]
const zeilen = titel.map((t) => [...new Set([t.titleDe, t.titleEn, t.titleRomaji, t.titleNative].flatMap((n) => (n ? woerter(n) : [])))])
const alle = [...new Set(zeilen.flat())].filter((w) => w.length >= 4).sort()
// Jedes n-te Wort, mittlerer Buchstabe vertauscht: ein Tippfehler, wie ihn ein Besucher macht.
const fragen = Array.from({ length: 60 }, (_, i) => {
  const w = [...alle[Math.floor((i * alle.length) / 60)]]
  const m = w.length >> 1
  ;[w[m - 1], w[m]] = [w[m], w[m - 1]]
  return w.join('')
})
mkdirSync('ergebnis', { recursive: true })
writeFileSync('ergebnis/titel.txt', zeilen.map((z) => z.join(' ')).join('\n') + '\n')
writeFileSync('ergebnis/fragen.txt', fragen.join('\n') + '\n')
console.log(`${zeilen.length} Titel, ${zeilen.flat().length} Wörter, ${fragen.length} Suchwörter`)
