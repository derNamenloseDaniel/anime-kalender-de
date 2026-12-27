// Führt das WebAssembly-Modul in V8 aus (dieselbe Maschine wie Chrome): Aufruf mit Moduldatei.
import { readFileSync } from 'node:fs'
import { gzipSync, brotliCompressSync } from 'node:zlib'

const bytes = readFileSync(process.argv[2])
console.log(`Größe ${bytes.length} B, gzip ${gzipSync(bytes).length} B, brotli ${brotliCompressSync(bytes).length} B`)
const start = performance.now()
const { instance } = await WebAssembly.instantiate(bytes, {})
console.log(`Start ${(performance.now() - start).toFixed(1)} ms, Exporte ${Object.keys(instance.exports).join(',')}`)
const x = instance.exports
const rein = (datei) => {
  const b = readFileSync(datei)
  const p = x.blood_alloc(b.length, 16)
  new Uint8Array(x.memory.buffer, p, b.length).set(b)
  return [p, b.length]
}
const titel = rein('ergebnis/titel.txt')
const fragen = rein('ergebnis/fragen.txt')
for (let r = 0; r < 4; r++) {
  for (const n of [1, 6]) {
    const t = performance.now()
    const summe = BigInt.asUintN(64, x.b_suche(...titel, ...fragen, n))
    console.log(`MESS wasm n=${n} r=${r};${((performance.now() - t) / 1000).toFixed(3)};summe ${summe}`)
  }
}
