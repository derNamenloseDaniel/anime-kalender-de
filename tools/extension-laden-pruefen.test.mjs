/**
 * Test für tools/extension-laden-pruefen.cjs (lädt jedes Content-Skript der Erweiterung einmal in einer vm-Attrappe).
 * Das Werkzeug liest `extension/…` relativ zum Arbeitsordner. Der Test fährt es als Kindprozess in einer Wegwerf-Wurzel unter `os.tmpdir()`
 * mit zehn kleinen Fixture-Skripten; jedes prüft selbst, dass es auf dem erwarteten Host und Pfad läuft (Soll aus der Absicht des Werkzeugs:
 * Amazon-, Disney-, ADN-Dateien je auf ihrem Host, alles andere auf Netflix) und dass die Attrappe die Browser-Schnittstellen bietet,
 * die die echten Skripte beim Laden brauchen.
 * Fälle: Grundfall grün (Exit 0, zehn ✓-Zeilen, Netflix-Ausschluss ✓); Zugriff auf `let` vor der Deklaration → ✗ nur für diese Datei, Exit 1;
 * Endlosschleife → ✗ per Zeitlimit; fehlende Datei → „gibt es nicht“, Exit 0; Vorlauf laut Manifest (Funktion aus `box.js` ist da, wenn das
 * Manifest sie davor lädt, fehlt sonst); Netflix ohne `/tudum/*`-Ausschluss (eine Gruppe, zwei Gruppen mit einer fehlenden, keine Netflix-Gruppe);
 * dazu der Export `baueSandkasten`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'extension-laden-pruefen.cjs')
const wurzeln = new Set()
process.on('exit', () => wurzeln.forEach((w) => rmSync(w, { recursive: true, force: true })))

const NETFLIX = { host: 'www.netflix.com', pfad: '/title/82757009' }
const AMAZON = { host: 'www.amazon.de', pfad: '/gp/video/detail/B0DJYJBNWF' }
const DISNEY = { host: 'www.disneyplus.com', pfad: '/title/82757009' }
const ADN = { host: 'animationdigitalnetwork.com', pfad: '/de/video/1375-dorohedoro' }
const SOLL = {
  'melder.js': NETFLIX,
  'amazon.js': AMAZON,
  'disney.js': DISNEY,
  'adn.js': ADN,
  'leser.js': NETFLIX,
  'amazon-leser.js': AMAZON,
  'disney-leser.js': DISNEY,
  'ruhig.js': NETFLIX,
  'netflix-stumm.js': NETFLIX,
  'netflix-stumm-seite.js': NETFLIX,
}

/** Läuft in der Attrappe jedes Fixture-Skripts: Form und Vorgabewerte der nachgebauten Browser-Schnittstellen (Soll aus dem, was die echten Skripte beim Laden brauchen). */
const ATTRAPPE = `
;(() => {
  const nein = (was) => { throw new Error('Attrappe: ' + was) }
  const fn = (o, n, wo) => { if (typeof o[n] !== 'function') nein((wo || '') + n + ' ist keine Funktion') }
  for (const n of ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'queueMicrotask', 'fetch', 'getComputedStyle', 'MutationObserver', 'IntersectionObserver', 'CustomEvent', 'Event', 'URL', 'URLSearchParams', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'postMessage', 'XMLHttpRequest', 'XMLHttpRequestEventTarget', 'TextEncoder', 'TextDecoder']) fn(globalThis, n)
  for (const n of ['log', 'warn', 'error', 'info', 'table', 'groupCollapsed', 'groupEnd']) fn(console, n, 'console.')
  for (const n of ['createElement', 'createTextNode', 'querySelector', 'querySelectorAll', 'addEventListener', 'removeEventListener', 'getElementById', 'elementFromPoint', 'dispatchEvent']) fn(document, n, 'document.')
  if (document.hidden !== false || document.visibilityState !== 'visible' || document.readyState !== 'complete') nein('document-Zustand')
  if (document.documentElement.tagName !== 'HTML' || document.body.tagName !== 'BODY' || document.head.tagName !== 'HEAD') nein('document-Wurzeln')
  if (document.querySelector('a') !== null || document.getElementById('a') !== null || document.elementFromPoint(1, 1) !== null) nein('document-Suche')
  if (document.querySelectorAll('a').length !== 0 || document.dispatchEvent({}) !== true) nein('document-Listen')
  if (document.createTextNode('t').textContent !== 't') nein('createTextNode')
  const el = document.createElement('div')
  for (const n of ['appendChild', 'insertBefore', 'after', 'replaceChildren', 'remove', 'addEventListener', 'removeEventListener', 'querySelector', 'querySelectorAll', 'getBoundingClientRect', 'focus', 'click', 'setAttribute', 'getAttribute', 'closest', 'contains']) fn(el, n, 'element.')
  for (const n of ['add', 'remove', 'toggle', 'contains']) fn(el.classList, n, 'classList.')
  for (const n of ['className', 'textContent', 'innerText', 'innerHTML', 'value', 'type', 'href', 'src', 'title', 'placeholder', 'min', 'max']) if (el[n] !== '') nein('element.' + n)
  if (el.hidden !== false || el.disabled !== false || el.tagName !== 'DIV') nein('element-Vorgaben')
  if (typeof el.dataset !== 'object' || typeof el.style !== 'object' || !Array.isArray(el.kinder) || typeof el.hoerer !== 'object' || el.parentNode !== null) nein('element-Felder')
  if (el.querySelector('a') !== null || el.querySelectorAll('a').length !== 0 || el.getAttribute('a') !== null || el.closest('a') !== null || el.contains(el) !== false || el.classList.contains('a') !== false) nein('element-Suche')
  const r = el.getBoundingClientRect()
  if (r.top !== 0 || r.left !== 0 || r.width !== 100 || r.height !== 30) nein('getBoundingClientRect')
  if (el.isConnected !== false) nein('isConnected vorher')
  const k1 = document.createElement('p'), k2 = document.createElement('p'), k3 = document.createElement('p')
  if (el.appendChild(k1) !== k1 || k1.parentNode !== el || el.kinder[0] !== k1 || k1.isConnected !== true) nein('appendChild')
  if (el.insertBefore(k2) !== k2 || k2.parentNode !== el || el.kinder[0] !== k2) nein('insertBefore')
  if (k1.after(k3) !== k3 || k3.parentNode !== el || el.kinder[el.kinder.length - 1] !== k3) nein('after')
  if (el.after(k3) !== k3) nein('after ohne Eltern')
  k1.remove()
  if (k1.parentNode !== null || k1.isConnected !== false) nein('remove')
  el.replaceChildren(k1, k2)
  if (el.kinder.length !== 2 || el.kinder[0] !== k1) nein('replaceChildren')
  const hoerer = () => {}
  el.addEventListener('x', hoerer)
  if (el.hoerer.x !== hoerer) nein('addEventListener am Element merkt sich nichts')
  const s = getComputedStyle(el)
  if (s.display !== 'block' || s.visibility !== 'visible' || s.opacity !== '1') nein('getComputedStyle')
  let lief = false
  queueMicrotask(() => { lief = true })
  if (!lief) nein('queueMicrotask läuft nicht sofort')
  if (setTimeout(() => {}, 1) !== 0 || setInterval(() => {}, 1) !== 0 || requestAnimationFrame(() => {}) !== 0) nein('Zeitgeber')
  if (typeof fetch('x').then !== 'function') nein('fetch')
  if (navigator.userAgent !== 'node' || typeof navigator.clipboard.writeText !== 'function') nein('navigator')
  for (const m of [new MutationObserver(() => {}), new IntersectionObserver(() => {})]) { fn(m, 'observe'); fn(m, 'disconnect') }
  const x = new XMLHttpRequest()
  for (const n of ['open', 'send', 'setRequestHeader', 'addEventListener']) fn(x, n, 'XHR.')
  if (x.readyState !== 4 || x.status !== 200 || x.responseText !== '') nein('XHR-Zustand')
  if (new Event('t').type !== 't' || new CustomEvent('t').detail !== undefined || new CustomEvent('t').type !== 't') nein('Event')
  for (const sp of [localStorage, sessionStorage]) { if (sp.getItem('a') !== null) nein('Speicher'); fn(sp, 'setItem'); fn(sp, 'removeItem') }
  for (const t of [chrome.storage.local, chrome.storage.sync]) for (const n of ['get', 'set', 'remove']) fn(t, n, 'chrome.storage.')
  fn(chrome.storage.onChanged, 'addListener'); fn(chrome.runtime, 'sendMessage'); fn(chrome.runtime.onMessage, 'addListener')
  if (chrome.runtime.id !== 'test' || chrome.runtime.getURL('a') !== 'chrome-extension://test/a') nein('chrome.runtime')
  for (const p of [chrome.storage.local.get('k'), chrome.storage.sync.set('k'), chrome.runtime.sendMessage({})]) if (typeof p.then !== 'function') nein('chrome liefert kein Versprechen')
  if (location.search !== '') nein('location.search')
})()
`

/** Ein Fixture-Skript: prüft Host und Pfad und benutzt die Attrappen, die die echten Skripte beim Laden brauchen. */
const skript = (name) => `
if (location.hostname !== ${JSON.stringify(SOLL[name].host)}) throw new Error('falscher Host ' + location.hostname)
if (location.pathname !== ${JSON.stringify(SOLL[name].pfad)}) throw new Error('falscher Pfad ' + location.pathname)
if (location.href !== 'https://' + location.hostname + location.pathname) throw new Error('falsche href ' + location.href)
if (globalThis !== window || self !== window) throw new Error('globalThis/self/window nicht gleich')
localStorage.getItem('a'); sessionStorage.setItem('a', 'b')
const kasten = document.createElement('div'); kasten.appendChild(document.createElement('span')); kasten.classList.add('x')
if (!kasten.getBoundingClientRect().width) throw new Error('kein Maß')
new MutationObserver(() => {}).observe(document.body, {}); new IntersectionObserver(() => {}).observe(kasten)
if (new CustomEvent('a', { detail: 7 }).detail !== 7) throw new Error('CustomEvent ohne detail')
chrome.storage.local.get('k'); chrome.storage.sync.get('k'); chrome.runtime.getURL('x'); chrome.runtime.onMessage.addListener(() => {})
new XMLHttpRequest().open('GET', 'x'); new URL('https://a.b/'); new URLSearchParams('a=b'); new TextEncoder().encode('a')
setTimeout(() => {}, 1); setInterval(() => {}, 1); requestAnimationFrame(() => {}); fetch('x'); addEventListener('x', () => {}); postMessage({}, '*')
getComputedStyle(kasten); navigator.clipboard.writeText('a'); console.log('x'); queueMicrotask(() => {})
document.querySelector('a'); document.getElementById('a'); document.addEventListener('x', () => {})
if (!Array.isArray(AK_OFFENE_AMAZON) || !Array.isArray(AK_OFFENE_NETFLIX) || !Array.isArray(AK_OFFENE_DISNEY)) throw new Error('Prüflisten fehlen')
` + ATTRAPPE

const MANIFEST = (netflixGruppen) =>
  JSON.stringify({
    content_scripts: [
      { matches: ['https://www.amazon.de/*'], js: ['amazon.js'] },
      ...netflixGruppen,
    ],
  })
const NETFLIX_GUT = [{ matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['melder.js'] }]

function fahre(abweichung = {}, manifest = MANIFEST(NETFLIX_GUT)) {
  const wurzel = mkdtempSync(join(tmpdir(), 'laden-test-'))
  wurzeln.add(wurzel)
  mkdirSync(join(wurzel, 'extension'))
  const dateien = { 'manifest.json': manifest }
  for (const n of Object.keys(SOLL)) dateien[n] = skript(n)
  for (const [n, inhalt] of Object.entries(abweichung)) dateien[n] = inhalt
  for (const [n, inhalt] of Object.entries(dateien)) if (inhalt !== null) writeFileSync(join(wurzel, 'extension', n), inhalt)
  const r = spawnSync(process.execPath, [werkzeug], { cwd: wurzel, encoding: 'utf8', timeout: 60_000 })
  return { status: r.status, aus: r.stdout, err: r.stderr, zeilen: r.stdout.split('\n') }
}

/* Grundfall */
const gut = fahre()
assert.equal(gut.status, 0, gut.aus + gut.err)
for (const n of Object.keys(SOLL)) assert.ok(gut.zeilen.includes(`  ✓ extension/${n}`), `${n} lädt\n${gut.aus}`)
assert.equal(gut.zeilen.filter((z) => z.startsWith('  ✓ ')).length, 11, 'zehn Skripte plus Netflix-Ausschluss')
assert.ok(gut.zeilen.includes('  ✓ Netflix-Content-Skripte schließen /tudum/* aus'))
assert.ok(gut.aus.includes('Alle Content-Skripte laden durch.'))

/* Zugriff vor der Deklaration: nur diese Datei fällt */
const tdz = fahre({ 'amazon.js': 'const a = spaeter; let spaeter = 1\n' })
assert.equal(tdz.status, 1, tdz.aus)
assert.equal(tdz.zeilen.filter((z) => z.startsWith('  ✗ ')).length, 1, tdz.aus)
assert.ok(tdz.zeilen.some((z) => z.startsWith('  ✗ extension/amazon.js — ') && z.includes('spaeter')), tdz.aus)
assert.ok(tdz.zeilen.includes('  ✓ extension/melder.js'), 'andere Dateien laufen weiter')
assert.ok(tdz.err.includes('1 Skript(e) laufen beim Laden auf einen Fehler.'), tdz.err)

/* zwei Fehler: die Zahl stimmt */
const zwei = fahre({ 'amazon.js': 'let a = b; let b = 1\n', 'disney.js': 'throw new Error("x")\n' })
assert.equal(zwei.status, 1)
assert.ok(zwei.err.includes('2 Skript(e) laufen beim Laden auf einen Fehler.'), zwei.err)

/* Endlosschleife: Zeitlimit statt Hänger */
const schleife = fahre({ 'adn.js': 'while (true) {}\n' })
assert.equal(schleife.status, 1, schleife.aus)
assert.ok(schleife.zeilen.some((z) => z.startsWith('  ✗ extension/adn.js — ') && /timed out/i.test(z)), schleife.aus)

/* fehlende Datei: Hinweis, kein Fehler */
const fehlt = fahre({ 'ruhig.js': null })
assert.equal(fehlt.status, 0, fehlt.aus + fehlt.err)
assert.ok(fehlt.zeilen.includes('  – extension/ruhig.js — gibt es nicht (mehr)'), fehlt.aus)
assert.equal(fehlt.zeilen.filter((z) => z.startsWith('  ✓ ')).length, 10, 'neun Skripte plus Netflix-Ausschluss')

/* Vorlauf laut Manifest: box.js steht vor melder.js */
const BOX = 'globalThis.akBox = () => 1'
const MELDER_MIT_BOX = skript('melder.js').trimStart() + 'if (akBox() !== 1) throw new Error("akBox")\n'
const mitVorlauf = fahre(
  { 'box.js': BOX, 'melder.js': MELDER_MIT_BOX },
  MANIFEST([{ matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['box.js', 'melder.js'] }]),
)
assert.equal(mitVorlauf.status, 0, mitVorlauf.aus + mitVorlauf.err)
const ohneVorlauf = fahre({ 'box.js': BOX, 'melder.js': MELDER_MIT_BOX })
assert.equal(ohneVorlauf.status, 1, 'ohne Vorlauf im Manifest fehlt akBox')
assert.ok(ohneVorlauf.zeilen.some((z) => z.startsWith('  ✗ extension/melder.js — ') && z.includes('akBox')), ohneVorlauf.aus)
/* nur die Dateien DAVOR werden vorgeladen, nicht die danach */
const danach = fahre(
  { 'box.js': BOX, 'melder.js': MELDER_MIT_BOX },
  MANIFEST([{ matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['melder.js', 'box.js'] }]),
)
assert.equal(danach.status, 1, 'steht box.js erst nach melder.js, ist akBox nicht da')

/* Netflix-Ausschluss */
const ohneAusschluss = fahre({}, MANIFEST([{ matches: ['https://www.netflix.com/*'], js: ['melder.js'] }]))
assert.equal(ohneAusschluss.status, 1)
assert.ok(ohneAusschluss.zeilen.includes('  ✗ Netflix-Content-Skripte schließen /tudum/* nicht aus'), ohneAusschluss.aus)
assert.equal(ohneAusschluss.zeilen.filter((z) => z.startsWith('  ✓ ')).length, 10, 'alle zehn Skripte laden, nur der Ausschluss fehlt')
const zweiGruppen = fahre({}, MANIFEST([...NETFLIX_GUT, { matches: ['https://www.netflix.com/*'], js: ['leser.js'] }]))
assert.equal(zweiGruppen.status, 1, 'eine Gruppe ohne Ausschluss genügt')
const keine = fahre({}, MANIFEST([]))
assert.equal(keine.status, 1, 'ohne Netflix-Gruppe ist der Ausschluss nicht belegt')
const anderesMuster = fahre({}, MANIFEST([{ matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/andere/*'], js: ['melder.js'] }]))
assert.equal(anderesMuster.status, 1, 'ein anderer Ausschluss zählt nicht')
const ohneMatches = fahre({}, JSON.stringify({ content_scripts: [{ js: ['melder.js'] }] }))
assert.equal(ohneMatches.status, 1, 'Manifest ohne matches: keine Netflix-Gruppe')

assert.ok(ohneMatches.zeilen.includes('  ✗ Netflix-Content-Skripte schließen /tudum/* nicht aus'), ohneMatches.aus)
assert.ok(ohneAusschluss.err.includes('1 Skript(e) laufen beim Laden auf einen Fehler.'), 'der fehlende Ausschluss wird mitgezählt')

/* Manifest ohne content_scripts: alle Skripte laden ohne Vorlauf, der Ausschluss fehlt */
const leeresManifest = fahre({}, '{}')
assert.equal(leeresManifest.status, 1)
assert.equal(leeresManifest.zeilen.filter((z) => z.startsWith('  ✓ ')).length, 10, leeresManifest.aus)
assert.ok(leeresManifest.zeilen.includes('  ✗ Netflix-Content-Skripte schließen /tudum/* nicht aus'), leeresManifest.aus)

/* eine Gruppe ohne js davor stört den Vorlauf nicht */
const ohneJs = fahre(
  { 'box.js': BOX, 'melder.js': MELDER_MIT_BOX },
  MANIFEST([{ matches: ['https://x.example/*'] }, { matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['box.js', 'melder.js'] }]),
)
assert.equal(ohneJs.status, 0, ohneJs.aus + ohneJs.err)

/* steht die Datei an Stelle 0 einer Gruppe, gilt diese Gruppe — auch wenn sie später in einer anderen mit Vorlauf vorkommt */
const ersteGruppe = fahre(
  { 'box.js': BOX, 'melder.js': MELDER_MIT_BOX },
  MANIFEST([
    { matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['melder.js'] },
    { matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['box.js', 'melder.js'] },
  ]),
)
assert.equal(ersteGruppe.status, 1, 'erste Gruppe (Stelle 0, kein Vorlauf) entscheidet')
assert.ok(ersteGruppe.zeilen.some((z) => z.startsWith('  ✗ extension/melder.js — ') && z.includes('akBox')), ersteGruppe.aus)

/* Vorlauf mit zwei Dateien: alle davor, in Reihenfolge */
const ZWEI_A = 'globalThis.reihe = ["a"]'
const ZWEI_B = 'globalThis.reihe.push("b")'
const MELDER_REIHE = skript('melder.js').trimStart() + 'if (globalThis.reihe.join("") !== "ab") throw new Error("Reihenfolge " + globalThis.reihe)\n'
const zweiDavor = fahre(
  { 'a.js': ZWEI_A, 'b.js': ZWEI_B, 'melder.js': MELDER_REIHE },
  MANIFEST([{ matches: ['https://www.netflix.com/*'], exclude_matches: ['https://www.netflix.com/tudum/*'], js: ['a.js', 'b.js', 'melder.js'] }]),
)
assert.equal(zweiDavor.status, 0, zweiDavor.aus + zweiDavor.err)

/* Export: als Modul geladen läuft nichts (Prüfung im Kindprozess, ohne Erweiterung im Arbeitsordner) */
const leer = mkdtempSync(join(tmpdir(), 'laden-test-'))
wurzeln.add(leer)
const geladen = spawnSync(process.execPath, ['-e', `process.stdout.write(typeof require(${JSON.stringify(werkzeug)}).baueSandkasten)`], { cwd: leer, encoding: 'utf8', timeout: 30_000 })
assert.equal(geladen.stdout, 'function', geladen.stdout + geladen.stderr)
assert.equal(geladen.status, 0)

/* Export */
const modul = createRequire(import.meta.url)(werkzeug)
const s = modul.baueSandkasten('h.example', '/p')
assert.equal(s.location.hostname, 'h.example')
assert.equal(s.location.pathname, '/p')
assert.equal(s.location.href, 'https://h.example/p')
assert.equal(s.location.search, '')
assert.ok(s.globalThis === s && s.self === s && s.window === s)
assert.deepEqual([s.AK_OFFENE_AMAZON, s.AK_OFFENE_NETFLIX, s.AK_OFFENE_DISNEY], [[], [], []])
assert.equal(s.document.readyState, 'complete')
assert.equal(s.document.visibilityState, 'visible')
assert.equal(s.document.createElement('p').tagName, 'P')
assert.equal(s.chrome.runtime.getURL('a'), 'chrome-extension://test/a')
assert.equal(new s.CustomEvent('t', { detail: 3 }).detail, 3)
assert.equal(new s.Event('t').type, 't')

console.log('extension-laden-pruefen.test: Grundfall, Zugriff vor Deklaration, Zeitlimit, fehlende Datei, Vorlauf, Netflix-Ausschluss, Export')
