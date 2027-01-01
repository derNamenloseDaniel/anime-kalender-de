// Vorlader für pipeline/check-anbieterstaffeln-reihe.ts: offene Meldungen und, unter `?alle=1`, jede Meldung aus der Datei in AK_MELDUNGEN ({ offen, alle }).
import { readFileSync } from 'node:fs'
import { baueFetchAttrappe, istMeldungsabruf, meldungsAntwort } from './fetch-attrappe.mjs'

const { offen, alle } = JSON.parse(readFileSync(process.env.AK_MELDUNGEN, 'utf8'))
/* Wie der Worker: Alle Meldungen gibt es nur mit dem Lauf-Token. */
const antwort = (url, opt) => {
  if (!String(url).includes('alle=1')) return meldungsAntwort(offen)
  return opt?.headers?.Authorization === `Bearer ${process.env.LAUF_TOKEN}` ? meldungsAntwort(alle) : new Response('', { status: 401 })
}
globalThis.fetch = baueFetchAttrappe((url, opt) => (istMeldungsabruf(url, opt) ? antwort(url, opt) : undefined))
