/**
 * Ein stehender `git fetch` hielt am 26.12.2026 zweimal den Zug an (1011 s und 538 s ohne Daten, danach brach die Job-Frist ab). git beendet
 * eine Übertragung unter 1000 Byte/s nach 60 s selbst, wenn diese zwei Variablen gesetzt sind; actions/checkout versucht es dann erneut
 * (bis zu dreimal). Darum trägt sie jeder Workflow mit Checkout in seinem obersten `env`.
 *
 * Holt ein Schritt den ganzen Verlauf, rechnet der Server vorher länger still (gemessen 105 bis 163 s je Abruf). Er trägt darum `VOLL_FRIST` in
 * seinem eigenen `env`, sonst bräche er dreimal nach 60 s ab.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'

export const GIT_FRIST = { GIT_HTTP_LOW_SPEED_LIMIT: '1000', GIT_HTTP_LOW_SPEED_TIME: '60' }

export const VOLL_FRIST = '300'

const holtGanzenVerlauf = (s) => (String(s.uses ?? '').startsWith('actions/checkout@') && String(s.with?.['fetch-depth']) === '0') || /git fetch [^\n]*--unshallow/.test(s.run ?? '')

/** Schritte, die den ganzen Verlauf holen, ohne die längere Frist. */
function ohneVolleFrist(datei, doc) {
  const schritte = Object.entries(doc.jobs ?? {}).flatMap(([job, j]) => (j.steps ?? []).map((s) => ({ job, s })))
  return schritte
    .filter(({ s }) => holtGanzenVerlauf(s) && String(s.env?.GIT_HTTP_LOW_SPEED_TIME) !== VOLL_FRIST)
    .map(({ job, s }) => `✗ ${datei}: Job ${job}, Schritt „${s.name ?? s.uses}“ holt den ganzen Verlauf und braucht im eigenen \`env\` GIT_HTTP_LOW_SPEED_TIME: '${VOLL_FRIST}'`)
}

/** Meldungen zu Workflows mit Checkout, deren oberstes `env` die Frist nicht trägt; dazu, wie viele geprüft wurden. */
export function pruefeGitFrist(wurzel) {
  const ordner = join(wurzel, '.github/workflows')
  const meldungen = []
  let geprueft = 0
  for (const datei of readdirSync(ordner).filter((f) => /\.ya?ml$/.test(f)).sort()) {
    const text = readFileSync(join(ordner, datei), 'utf8')
    if (!text.includes('actions/checkout@')) continue
    geprueft++
    const doc = parse(text) ?? {}
    const env = doc.env ?? {}
    const fehlt = Object.entries(GIT_FRIST).filter(([name, wert]) => String(env[name]) !== wert)
    if (fehlt.length) meldungen.push(`✗ ${datei}: im obersten \`env\` fehlt ${fehlt.map(([n, w]) => `${n}: '${w}'`).join(' und ')} — ein stehender git fetch hinge bis zur Job-Frist`)
    meldungen.push(...ohneVolleFrist(datei, doc))
  }
  return { meldungen, geprueft }
}
