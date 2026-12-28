// fetch-Attrappe für `pipeline/check-netflix-abzug-lauf.ts`: beantwortet nur `?abzug=1` aus `antworten.json` der Kulisse (`AK_ROOT`), je Abruf die
// nächste Antwort, und schreibt jede gefragte Adresse nach `abrufe.txt`.
import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { baueFetchAttrappe } from './fetch-attrappe.mjs'

const wurzel = process.env.AK_ROOT
let abruf = 0
globalThis.fetch = baueFetchAttrappe((url) => {
  if (!String(url).includes('/pruefung?abzug=1')) return undefined
  appendFileSync(join(wurzel, 'abrufe.txt'), `${url}\n`)
  const { status = 200, ...inhalt } = JSON.parse(readFileSync(join(wurzel, 'antworten.json'), 'utf8'))[abruf++]
  return new Response(JSON.stringify(inhalt), { status, headers: { 'content-type': 'application/json' } })
})
