/**
 * Probe nach `wrangler deploy` (Ausfall 03.12.2026): liefert die Domain das Bündel wirklich aus?
 * - Das Bündel aus dem soeben ausgelieferten `dist/index.html` und das aus dem Haupt-HTML der Domain: je 200 und JavaScript.
 * - Ein Pfad unter /assets/, den es nicht gibt: 404 und nie `immutable` (sonst bleibt ein früher Fehlgriff ein Jahr im Cache).
 * Mit Wiederholung (Cloudflare verteilt eine neue Version nicht sofort); am Ende Exit 1, wenn eine Probe scheitert.
 * Aufruf: `node tools/worker-probe.mjs <dist> [<basis-url>]`.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const BASIS = 'https://anime-kalender.de'

/** Pfade der Modul-Skripte (`<script type="module" … src="/assets/…">`) aus einem HTML-Text. */
export function buendelPfade(html) {
  const pfade = []
  for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
    if (!/type="module"/.test(tag)) continue
    const src = /\bsrc="(\/assets\/[^"]+)"/.exec(tag)
    if (src) pfade.push(src[1])
  }
  return pfade
}

/** Urteil über eine Bündel-Antwort: Text mit Befund oder `''`. */
export function urteilBuendel(pfad, status, art) {
  if (status !== 200) return `${pfad}: Status ${status} statt 200`
  if (!/javascript/.test(art ?? '')) return `${pfad}: Inhaltstyp „${art}“ statt JavaScript`
  return ''
}

/** Urteil über die Antwort für einen nicht vorhandenen Pfad. */
export function urteilFehlpfad(status, cacheControl) {
  if (status !== 404) return `Fehlpfad: Status ${status} statt 404 (Rückfall-Seite?)`
  if (/immutable/i.test(cacheControl ?? '')) return `Fehlpfad: 404 mit „${cacheControl}“ — bleibt ein Jahr im Cache`
  return ''
}

/** Alle Befunde eines Durchgangs; `holen(pfad)` liefert `{ status, art, cache, text }`. */
export async function durchgang(holen, ausDist) {
  const befunde = []
  const live = buendelPfade((await holen('/')).text ?? '')
  if (!live.length) befunde.push('Haupt-HTML der Domain nennt kein Modul-Skript unter /assets/')
  if (!ausDist.length) befunde.push('dist/index.html nennt kein Modul-Skript unter /assets/')
  for (const pfad of new Set([...ausDist, ...live])) {
    const r = await holen(pfad)
    const b = urteilBuendel(pfad, r.status, r.art)
    if (b) befunde.push(b)
  }
  const f = await holen(`/assets/probe-nicht-vorhanden-${Date.now()}.js`)
  const u = urteilFehlpfad(f.status, f.cache)
  if (u) befunde.push(u)
  return befunde
}

export async function mitWiederholung(holen, ausDist, versuche, pauseMs) {
  let befunde = []
  for (let i = 1; i <= versuche; i++) {
    try {
      befunde = await durchgang(holen, ausDist)
    } catch (e) {
      befunde = [`Abruf gescheitert: ${e.message}`]
    }
    if (!befunde.length) return []
    console.log(`[worker-probe] Versuch ${i}/${versuche}: ${befunde.join(' | ')}`)
    if (i < versuche) await new Promise((r) => setTimeout(r, pauseMs))
  }
  return befunde
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dist, basis = BASIS] = process.argv.slice(2)
  if (!dist) {
    console.error('Aufruf: node tools/worker-probe.mjs <dist> [<basis-url>]')
    process.exit(2)
  }
  const ausDist = buendelPfade(readFileSync(`${dist}/index.html`, 'utf8'))
  const holen = async (pfad) => {
    const r = await fetch(basis + pfad, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(15_000) })
    return { status: r.status, art: r.headers.get('content-type'), cache: r.headers.get('cache-control'), text: pfad === '/' ? await r.text() : '' }
  }
  const befunde = await mitWiederholung(holen, ausDist, 6, 10_000)
  if (befunde.length) {
    console.error(`::error::Worker-Probe rot: ${befunde.join(' | ')}`)
    process.exit(1)
  }
  console.log(`[worker-probe] ok: ${ausDist.join(', ')} liefert 200/JavaScript, Fehlpfad 404 ohne immutable`)
}
