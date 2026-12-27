// Gegenstück zu lesen.blood.
import { readFileSync } from 'node:fs'

const [datei, runden] = process.argv.slice(2)
for (let r = 0; r < Number(runden); r++) {
  const titel = JSON.parse(readFileSync(datei, 'utf8')) as { id: number; genres?: string[]; titleDe?: string }[]
  const jeGenre = new Map<string, number>()
  let deutsch = 0
  for (const t of titel) {
    if (t.titleDe != null) deutsch++
    for (const g of t.genres ?? []) jeGenre.set(g, (jeGenre.get(g) ?? 0) + 1)
  }
  if (r + 1 === Number(runden)) console.log(`${titel.length} ${deutsch} ` + [...jeGenre.keys()].sort().map((n) => `${n}=${jeGenre.get(n)}`).join(' '))
}
