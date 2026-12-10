/**
 * Test für `tools/kachel-titel-messen.mjs` (zählt gekappte Kachel-Titel der Wochenansicht und bildet sie ab).
 * Das Werkzeug liegt in einer Wegwerf-Wurzel (Kopie, `node_modules` verlinkt), damit `docs/kachel-woche.png` nicht im Repo landet.
 * Die „Wochenseite“ ist eine Kleinseite in `dist/` der Wegwerf-Wurzel, ausgeliefert unter `http://ak.test/`; echter Browser (headless), kein Netz.
 * Die Seite baut ihre Titel (nach 1,5 s, so lange muss das Werkzeug warten) erst, wenn (a) das Bild von einem fremden Host (muss ein leeres PNG bekommen) und (b) eine fehlende Datei
 * aus `dist/` (muss 404 bekommen) wie erwartet antworten, und kappt sie nur bei 1280 Pixel Breite im dunklen Thema — so belegt der Lauf
 * Fenstergröße, Farbschema und Auslieferung. Soll-Werte von Hand aus der Seite gezählt.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'

const ordnerTools = dirname(fileURLToPath(import.meta.url))
const repo = join(ordnerTools, '..')

/** Seite mit `gesamt` Titeln, davon `lang` zu lang (gekappt); `kachel` = Höhe der Kachel in px. Titel entstehen erst nach den beiden Vorbedingungen. */
const seite = (gesamt, lang, kachel = true) => `<!doctype html><html><head><meta charset="utf-8"><style>
.t { display:block; width:200px; font-size:13px }
.gekappt { height:20px; overflow:hidden }
</style></head><body><header>Kopf</header><img id="f" src="http://fremd.test/cover.png">
<div id="w"></div>
<script>
const f = document.getElementById('f')
Promise.all([
  new Promise((ok) => (f.complete && f.naturalWidth ? ok(true) : (f.onload = () => ok(true), f.onerror = () => ok(false)))),
  fetch('/gibt-es-nicht.json').then((r) => r.status),
]).then(([bildOk, status]) => {
  const dunkel = matchMedia('(prefers-color-scheme: dark)').matches
  const breit = innerWidth === 1280 && innerHeight === 900
  if (!bildOk || status !== 404 || !dunkel || !breit) return
  setTimeout(() => { for (let i = 0; i < ${gesamt}; i++) {
    const k = document.createElement('div'); k.setAttribute('style', 'border-left:3px solid red;height:100px')
    const t = document.createElement('span')
    t.className = 'line-clamp-4 text-[13px] font-medium t' + (i < ${lang} ? ' gekappt' : '')
    t.innerHTML = i < ${lang} ? 'Titel ${'Z'.repeat(60)} Nummer ' + i + '<br>zweite Zeile<br>dritte Zeile' : 'Titel ' + i
    if (${kachel}) { k.appendChild(t); document.getElementById('w').appendChild(k) } else document.getElementById('w').appendChild(t)
  } }, 1500)
})
</script></body></html>`

const wurzel = mkdtempSync(join(tmpdir(), 'kachel-titel-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'docs'))
  copyFileSync(join(ordnerTools, 'kachel-titel-messen.mjs'), join(wurzel, 'tools', 'kachel-titel-messen.mjs'))
  symlinkSync(join(repo, 'node_modules'), join(wurzel, 'node_modules'), 'dir')
  const lauf = () => spawnSync(process.execPath, [join(wurzel, 'tools', 'kachel-titel-messen.mjs')], { cwd: wurzel, encoding: 'utf8', timeout: 90000 })
  const setze = (gesamt, lang, kachel = true) => {
    mkdirSync(join(wurzel, 'dist'), { recursive: true })
    writeFileSync(join(wurzel, 'dist', 'index.html'), seite(gesamt, lang, kachel))
  }
  const png = () => readFileSync(join(wurzel, 'docs', 'kachel-woche.png')).subarray(1, 4).toString('latin1')

  if (browserDa('kachel-titel-messen.test', chromium)) {
    // 1. Kein dist/: Fehlermeldung, Exit 1, kein Bild.
    let r = lauf()
    assert.equal(r.status, 1, 'ohne dist Exit 1')
    assert.equal(r.stderr.trim(), 'dist/ fehlt — erst `npm run build`.')
    assert.equal(existsSync(join(wurzel, 'docs', 'kachel-woche.png')), false, 'ohne dist kein Bild')

    // 2. Seite ohne Titel: nicht „0 gekappt“, sondern Abbruch (Bild wird trotzdem geschrieben).
    setze(0, 0)
    r = lauf()
    assert.equal(r.status, 1, 'ohne Titel Exit 1')
    assert.match(r.stderr, /kein einziger Kachel-Titel gefunden — Klassen geändert\? Selektor anpassen\./)
    assert.equal(r.stdout, '', 'ohne Titel keine Zählzeile')
    assert.equal(png(), 'PNG', 'das Bild liegt auch dann vor')

    // 3. 12 Titel, keiner gekappt: Zählzeile mit Kachelhöhe, ok.
    setze(12, 0)
    r = lauf()
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout, '\n  12 Titel sichtbar, 0 gekappt, erste Kachel 100 px\n  ok  die Titel passen\n')

    // 4. Genau fünf gekappt: noch ok (die Schwelle ist „mehr als 5“); die Beispiele nennen höchstens fünf, auf 44 Zeichen gekürzt.
    setze(12, 5)
    r = lauf()
    assert.equal(r.status, 0, r.stderr)
    const kopf = `Titel ${'Z'.repeat(60)}`.slice(0, 44)
    const bsp = () => `      ${kopf}…`
    assert.equal(r.stdout, `\n  12 Titel sichtbar, 5 gekappt, erste Kachel 100 px\n${[0, 1, 2, 3, 4].map(bsp).join('\n')}\n  ok  die Titel passen\n`)

    // 4b. Titel ohne umgebende Kachel: Höhe 0 statt Abbruch.
    setze(3, 0, false)
    r = lauf()
    assert.equal(r.status, 0, r.stderr)
    assert.equal(r.stdout, '\n  3 Titel sichtbar, 0 gekappt, erste Kachel 0 px\n  ok  die Titel passen\n')

    // 5. Sechs gekappt: zu viele, Exit 1, die Beispiele bleiben bei fünf.
    setze(12, 6)
    r = lauf()
    assert.equal(r.status, 1, 'sechs gekappte Titel')
    assert.equal(r.stdout, `\n  12 Titel sichtbar, 6 gekappt, erste Kachel 100 px\n${[0, 1, 2, 3, 4].map(bsp).join('\n')}\n`)
    assert.match(r.stderr, /mehr als 5 gekappte Titel — steht der Titel wieder neben dem Cover\?/)
  }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('kachel-titel-messen.test: ok (Abbruch ohne dist und ohne Titel, Schwelle 5, Beispiele, Kachelhöhe, Bild)')
