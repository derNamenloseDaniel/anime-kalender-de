// Vorlader für pipeline/check-anbieterstaffeln-reihe.ts: offene Meldungen und, unter `?alle=1`, jede Meldung aus der Datei in AK_MELDUNGEN ({ offen, alle }).
import { readFileSync } from 'node:fs'
import { baueFetchAttrappe, istMeldungsabruf, meldungsAntwort } from './fetch-attrappe.mjs'

const { offen, alle } = JSON.parse(readFileSync(process.env.AK_MELDUNGEN, 'utf8'))
globalThis.fetch = baueFetchAttrappe((url, opt) => (istMeldungsabruf(url, opt) ? meldungsAntwort(String(url).includes('alle=1') ? alle : offen) : undefined))
