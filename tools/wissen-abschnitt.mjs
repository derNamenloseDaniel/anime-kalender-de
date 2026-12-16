/**
 * Text eines `## `-Abschnitts aus einer Wissensdatei lesen, auch wenn die Datei mit `tools/wissen-aufteilen.mjs` in Teile zerlegt ist
 * (`docs/wissen/<name>/<slug>.md`, Fortsetzungen `<slug>-teil-<n>.md`). Für Wächter und Tests, die eine Zahl oder Liste aus genau einem
 * Abschnitt prüfen und nicht wissen sollen, wie die Datei liegt.
 *
 *   leseAbschnitt(wurzel, 'betrieb', 'Register der Zugänge')  → "## Register der Zugänge …" samt Fortsetzungen, oder null
 *
 * `titelAnfang` muss der Anfang der Überschrift sein. Gibt es den Ordner nicht, wird `docs/wissen/<name>.md` am `## ` geteilt.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const FORTSETZUNG = '<!-- Fortsetzung von'

export function leseAbschnitt(wurzel, name, titelAnfang) {
  const ordner = join(wurzel, 'docs/wissen', name)
  if (!existsSync(ordner)) {
    const text = readFileSync(join(wurzel, 'docs/wissen', `${name}.md`), 'utf8')
    const a = text.split(/^## /m).slice(1).find((x) => x.startsWith(titelAnfang))
    return a === undefined ? null : `## ${a}`
  }
  const namen = readdirSync(ordner).filter((n) => n.endsWith('.md')).sort()
  const haupt = namen.find((n) => readFileSync(join(ordner, n), 'utf8').startsWith(`## ${titelAnfang}`))
  if (!haupt) return null
  const basis = haupt.slice(0, -3)
  const weitere = namen
    .filter((n) => n.startsWith(`${basis}-teil-`))
    .map((n) => ({ n, t: readFileSync(join(ordner, n), 'utf8') }))
    .filter(({ t }) => t.startsWith(FORTSETZUNG) && t.split('\n', 1)[0].includes(`Teil 1: ${basis}.md`))
    .sort((a, b) => Number(a.n.match(/-teil-(\d+)\.md$/)?.[1]) - Number(b.n.match(/-teil-(\d+)\.md$/)?.[1]))
  return [readFileSync(join(ordner, haupt), 'utf8'), ...weitere.map(({ t }) => t.slice(t.indexOf('\n') + 1))].join('')
}
