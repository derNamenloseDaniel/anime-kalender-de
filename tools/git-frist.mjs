/**
 * Ein stehender `git fetch` hielt am 26.12.2026 zweimal den Zug an (1011 s und 538 s ohne Daten, danach brach die Job-Frist ab). git beendet
 * eine Übertragung unter 1000 Byte/s nach 60 s selbst, wenn diese zwei Variablen gesetzt sind; actions/checkout versucht es dann erneut
 * (bis zu dreimal). Darum trägt sie jeder Workflow mit Checkout in seinem obersten `env`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

export const GIT_FRIST = { GIT_HTTP_LOW_SPEED_LIMIT: '1000', GIT_HTTP_LOW_SPEED_TIME: '60' }

/** Meldungen zu Workflows mit Checkout, deren oberstes `env` die Frist nicht trägt; dazu, wie viele geprüft wurden. */
export function pruefeGitFrist(wurzel) {
  const ordner = join(wurzel, '.github/workflows')
  const meldungen = []
  let geprueft = 0
  for (const datei of readdirSync(ordner).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    const text = readFileSync(join(ordner, datei), 'utf8')
    if (!text.includes('actions/checkout@')) continue
    geprueft++
    const env = parse(text)?.env ?? {}
    const fehlt = Object.entries(GIT_FRIST).filter(([name, wert]) => String(env[name]) !== wert)
    if (fehlt.length) meldungen.push(`✗ ${datei}: im obersten \`env\` fehlt ${fehlt.map(([n, w]) => `${n}: '${w}'`).join(' und ')} — ein stehender git fetch hinge bis zur Job-Frist`)
  }
  return { meldungen, geprueft }
}
