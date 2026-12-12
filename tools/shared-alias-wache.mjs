/**
 * Wächter: Dateien unter shared/ importieren nie über den Alias `@shared/…`.
 * Anlass N-186/N-198 (PR 6599): `npx tsc -p .` löst den Alias auf, `npm run typecheck` (`tsc -b`, Teilprojekte)
 * scheitert mit TS2307. In shared/ wird relativ importiert (`./types.ts`).
 * Grenze: 0 Funde. Aufruf: `node tools/shared-alias-wache.mjs [wurzel]` (Exit 1 bei Fund); Test: tools/shared-alias-wache.test.mjs.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ENDUNGEN = /\.(ts|tsx|mts|cts|js|mjs|cjs)$/
const ALIAS = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*)(['"])@shared\//

function dateien(ordner) {
  const liste = []
  for (const e of readdirSync(ordner, { withFileTypes: true })) {
    const pfad = join(ordner, e.name)
    if (e.isDirectory()) liste.push(...dateien(pfad))
    else if (ENDUNGEN.test(e.name)) liste.push(pfad)
  }
  return liste
}

/** Alle Alias-Importe unter `wurzel/shared`: `{ datei, zeile }` (Pfad relativ zur Wurzel mit `/`, Zeile ab 1), nach Datei sortiert (Zeilenfolge je Datei bleibt). */
export function findeAliasImporte(wurzel) {
  const funde = []
  for (const pfad of dateien(resolve(wurzel, 'shared'))) {
    const datei = relative(wurzel, pfad).split('\\').join('/')
    readFileSync(pfad, 'utf8')
      .split('\n')
      .forEach((text, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(text)) return
        if (ALIAS.test(text)) funde.push({ datei, zeile: i + 1 })
      })
  }
  return funde.sort((a, b) => (a.datei < b.datei ? -1 : a.datei > b.datei ? 1 : 0))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const funde = findeAliasImporte(resolve(process.argv[2] ?? process.cwd()))
  for (const f of funde) console.error(`✗ ${f.datei}:${f.zeile}: Import über \`@shared/\` in shared/ — relativ importieren (\`./…\`), sonst scheitert \`npm run typecheck\` (TS2307).`)
  if (funde.length) process.exit(1)
  console.log('shared-alias-wache: 0 Alias-Importe in shared/')
}
