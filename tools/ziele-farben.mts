// Zeigt, was der Ziele-Kasten gerade je Ziel anzeigt (Status, Farbe, Grund, Kennzahl).
// Aufruf: npx tsx tools/ziele-farben.mts [Repo-Wurzel]   (Standard: Hauptordner; Farben vorher mit `node .claude/hooks/ziele-prs.js --jetzt` auffrischen)
import { readFileSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const wurzel = process.argv[2] ?? 'C:/code/ai/anime-kalender-de'
const hooks = join(wurzel, '.claude/mods/arbeitsliste/hooks')
const ordnerMod = await import(pathToFileURL(join(hooks, 'ziele-ordner.ts')).href)
const statusMod = await import(pathToFileURL(join(hooks, 'ziel-status.ts')).href)
const jetzt = Date.now()
const stand = readFileSync(join(wurzel, 'daniel-zum-abarbeiten/stand.md'), 'utf8')
const prs = statusMod.lesePrs(readFileSync(join(homedir(), '.claude/hooks/state/ziele-prs.json'), 'utf8'), jetzt)
const zieleDir = join(wurzel, 'daniel-zum-abarbeiten/ziele')
for (const ordner of readdirSync(zieleDir).filter((n) => /^\d-/.test(n)).sort()) {
  const z = statusMod.zielZustand(ordner, { stand, prs, jetzt })
  const plan = ordnerMod.leseZielPlan(readFileSync(join(zieleDir, ordner, 'plan.md'), 'utf8'), ordner)
  console.log(ordner, '→', JSON.stringify(z).slice(0, 300), '| Kennzahl:', (plan.kennzahl ?? '').slice(0, 80))
}
