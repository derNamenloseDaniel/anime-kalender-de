// fetch-Attrappe für `pipeline/check-netflix-abzug-lauf.ts`: beantwortet nur `?abzug=1` aus `antworten.json` der Kulisse (`AK_ROOT`), je Abruf die
// nächste Antwort (die letzte immer wieder), nur mit Token, und schreibt jede gefragte Adresse nach `abrufe.txt`.
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { baueFetchAttrappe } from './fetch-attrappe.mjs'

const wurzel = process.env.AK_ROOT
let abruf = 0
globalThis.fetch = baueFetchAttrappe((url, opt) => {
  if (!String(url).includes('/pruefung?abzug=1') || opt?.headers?.Authorization !== 'Bearer test') return undefined
  appendFileSync(join(wurzel, 'abrufe.txt'), `${url}\n`)
  const antworten = JSON.parse(readFileSync(join(wurzel, 'antworten.json'), 'utf8'))
  const { status = 200, ...inhalt } = antworten[Math.min(abruf++, antworten.length - 1)]
  return new Response(JSON.stringify(inhalt), { status, headers: { 'content-type': 'application/json' } })
})
