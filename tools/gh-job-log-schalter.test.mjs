/**
 * `gh` ab 2.108 verweigert Ausgaben mit Terminal-Steuerzeichen, und die stehen in jedem Job-Log (23.12.2026: drei Auswertungen brachen daran ab).
 * Jeder Abruf `actions/jobs/<id>/logs` in `tools/` nennt deshalb `--allow-escape-sequences` in derselben Zeile.
 */
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ABRUF = 'actions/jobs/$'
const istAbruf = (z) => z.includes(ABRUF) && z.includes('/logs`')
const ohneSchalter = (text) => text.split('\n').filter((z) => istAbruf(z) && !z.includes("'--allow-escape-sequences'"))

const zeile = (schalter) => `gh(${schalter}\`repos/x/${ABRUF}{id}/logs\`)`
assert.equal(ohneSchalter(zeile('')).length, 1, 'Abruf ohne Schalter fällt auf')
assert.equal(ohneSchalter(zeile("'--allow-escape-sequences', ")).length, 0, 'Abruf mit Schalter ist in Ordnung')

const dateien = readdirSync(import.meta.dirname).filter((d) => /\.(mjs|ts)$/.test(d) && !d.includes('.test.'))
const texte = dateien.map((d) => [d, readFileSync(join(import.meta.dirname, d), 'utf8')])
const abrufe = texte.filter(([, t]) => t.split('\n').some(istAbruf)).map(([d]) => d)
for (const d of ['lighthouse-laeufe-sammeln.ts', 'merger-lauf-je-pr.mjs', 'pruef-dauern.mjs', 'pr-kettenlog.mjs']) assert.ok(abrufe.includes(d), `${d}: Abruf nicht erkannt, Muster veraltet`)
assert.deepEqual(texte.flatMap(([d, t]) => ohneSchalter(t).map((z) => `${d}: ${z.trim()}`)), [], 'Job-Log-Abruf ohne --allow-escape-sequences')
console.log(`gh-job-log-schalter: ${abrufe.length} Werkzeuge mit Job-Log-Abruf, alle mit Schalter`)
