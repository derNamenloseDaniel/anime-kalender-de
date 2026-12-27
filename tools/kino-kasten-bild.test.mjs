/**
 * Test für `tools/kino-kasten-bild.mjs` (öffnet den Panel-Kasten eines angekündigten Kinofilms, prüft vier Aussagen, speichert zwei Bilder).
 * Das Werkzeug liegt samt `ak-von.mjs` in einer Wegwerf-Wurzel (Kopie, `node_modules` verlinkt), damit `docs/kino-kasten-*.png` nicht im Repo landet.
 * `dist/` der Wegwerf-Wurzel ist eine Kleinseite unter `http://ak.test/` (Bestand `data/kennungen.json` ebenfalls Fixture); echter Browser, kein Netz.
 * Die Kleinseite zeigt je Kennung (`#/datenbank?t=<ak>`) einen guten Kasten (4242 und 3) oder einen schlechten (4343), und das Thema
 * (dunkel/hell) steht im Text: geprüft wird nur im dunklen Lauf, beide Bilder entstehen. Soll-Werte von Hand aus der Seite gezählt.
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

const SEITE = `<!doctype html><html><head><meta charset="utf-8"><title>t</title></head><body><div id="w"></div>
<script>
const SAETZE = { 4242: 'Der Film läuft im Kino an, Start in Japan im Herbst.', 3: 'Der Film läuft im Kino an, Start in Japan im Herbst.', 4444: 'Start in den japanischen Kinos im Herbst.', 4545: 'Der Film wurde als Kinofilm angekündigt.', 4646: 'Irgendein Start im Herbst.' }
const extra = Array.from({ length: 10 }, (_, i) => '<p>Zeile ' + (i + 1) + '</p>').join('')
function zeige(t, antwortHtml) {
  const thema = matchMedia('(prefers-color-scheme: dark)').matches ? 'dunkel' : 'hell'
  const gut = t in SAETZE
  const schlecht = t === '4343'
  if ((!gut && !schlecht) || !antwortHtml.includes('<title>t</title>')) return
  const w = document.getElementById('w')
  w.innerHTML = '<div role="dialog"><h2>Lädt</h2></div>'
  setTimeout(() => {
    w.innerHTML = gut
      ? '<div role="dialog"><h2>Testfilm</h2><p>Thema: ' + thema + '</p><div data-kasten><section><h3>Kino</h3><p>' + SAETZE[t] + '</p></section></div>' + extra + '</div>'
      : '<div role="dialog"><h2>Schlechtfilm</h2><p>Thema: ' + thema + '</p><p>Noch keine deutsche Fassung</p><h3>Keine deutsche Synchro bekannt</h3><div data-kasten><section><h3>Nur Überschrift</h3></section></div></div>'
  }, 1000)
}
// Eine unbekannte Adresse muss die Startseite liefern (Rückfall wie bei einer Einzelseiten-App), ein Ordner seine eigene index.html.
Promise.all(['/irgendwo/anders', '/t/1/'].map((a) => fetch(a).then((r) => r.text()))).then(([h, titel]) => titel === 'Titelseite' && zeige(new URLSearchParams(location.hash.split('?')[1] ?? '').get('t'), h))
</script></body></html>`

const wurzel = mkdtempSync(join(tmpdir(), 'kino-kasten-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  mkdirSync(join(wurzel, 'docs'))
  mkdirSync(join(wurzel, 'data'))
  for (const d of ['kino-kasten-bild.mjs', 'ak-von.mjs', 'dist-http.mjs']) copyFileSync(join(ordnerTools, d), join(wurzel, 'tools', d))
  symlinkSync(join(repo, 'node_modules'), join(wurzel, 'node_modules'), 'dir')
  writeFileSync(join(wurzel, 'data', 'kennungen.json'), JSON.stringify({ titel: [[1, 200929, 'a', 4242], [2, 300300, 'b', 4343], [3, 400400, 'c'], [4, 500500, 'd', 4444], [5, 600600, 'e', 4545], [6, 700700, 'f', 4646]] }))
  const lauf = (...args) => spawnSync(process.execPath, [join(wurzel, 'tools', 'kino-kasten-bild.mjs'), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 90000 })
  const bild = (thema) => join(wurzel, 'docs', `kino-kasten-${thema}.png`)

  if (browserDa('kino-kasten-bild.test', chromium)) {
    // 1. Kein dist/: Meldung, Exit 1, keine Bilder.
    let r = lauf()
    assert.equal(r.status, 1)
    assert.equal(r.stderr.trim(), 'Kein dist/ — vorher `npm run build`.')
    assert.equal(existsSync(bild('dunkel')), false)

    mkdirSync(join(wurzel, 'dist'))
    writeFileSync(join(wurzel, 'dist', 'index.html'), SEITE)
    mkdirSync(join(wurzel, 'dist', 't', '1'), { recursive: true })
    writeFileSync(join(wurzel, 'dist', 't', '1', 'index.html'), 'Titelseite')

    // 2. Vorgabe-Titel 200929 (→ Kennung 4242): guter Kasten, vier Haken, Exit 0, beide Bilder.
    r = lauf()
    assert.equal(r.status, 0, r.stderr + r.stdout)
    assert.equal(
      r.stdout,
      [
        'Kino-Kasten an Titel 200929:',
        '',
        '    │ Testfilm',
        '    │ Thema: dunkel',
        '    │ Kino',
        '    │ Der Film läuft im Kino an, Start in Japan im Herbst.',
        ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `    │ Zeile ${n}`),
        '  ok   der Kasten nennt den Kinostart',
        '  ok   „Noch keine deutsche Fassung" steht nicht mehr da',
        '  ok   der Abschnitt „Keine deutsche Synchro bekannt" ist weg',
        '  ok   der Kasten steht und trägt mehr als seine Überschrift',
        '',
        '  Bilder: docs/kino-kasten-dunkel.png, docs/kino-kasten-hell.png',
        '',
      ].join('\n'),
    )
    for (const thema of ['dunkel', 'hell']) assert.equal(readFileSync(bild(thema)).subarray(1, 4).toString('latin1'), 'PNG', `Bild ${thema}`)
    assert.notDeepEqual(readFileSync(bild('dunkel')), readFileSync(bild('hell')), 'das helle Bild entsteht nach einem neuen Laden der Seite (anderes Thema, anderer Text)')

    // 3. Titel aus dem Aufruf (Argument), mit Rückfall auf die erste Spalte, wo `ak` fehlt (400400 → 3): ebenfalls gut.
    r = lauf('400400')
    assert.equal(r.status, 0, r.stderr + r.stdout)
    assert.ok(r.stdout.startsWith('Kino-Kasten an Titel 400400:\n'), 'Titel aus dem Argument')

    // 3b. Jede der drei Formulierungen des Kinostarts genügt; ohne eine davon fällt genau diese Prüfung durch.
    for (const alt of ['500500', '600600']) {
      r = lauf(alt)
      assert.equal(r.status, 0, r.stderr + r.stdout)
      assert.ok(r.stdout.includes('  ok   der Kasten nennt den Kinostart\n'), `Formulierung zu ${alt}`)
    }
    r = lauf('700700')
    assert.equal(r.status, 1)
    assert.equal(r.stdout.split('\n').filter((z) => z.startsWith('  FEHL')).join('|'), '  FEHL der Kasten nennt den Kinostart', 'nur der Kinostart fehlt')

    // 4. Schlechter Kasten (300300 → 4343): alle vier Prüfungen rot, Exit 1, Bilder trotzdem da.
    r = lauf('300300')
    assert.equal(r.status, 1)
    assert.equal(
      r.stdout,
      [
        'Kino-Kasten an Titel 300300:',
        '',
        '    │ Schlechtfilm',
        '    │ Thema: dunkel',
        '    │ Noch keine deutsche Fassung',
        '    │ Keine deutsche Synchro bekannt',
        '    │ Nur Überschrift',
        '  FEHL der Kasten nennt den Kinostart',
        '  FEHL „Noch keine deutsche Fassung" steht nicht mehr da',
        '  FEHL der Abschnitt „Keine deutsche Synchro bekannt" ist weg',
        '  FEHL der Kasten steht und trägt mehr als seine Überschrift',
        '',
        '  Bilder: docs/kino-kasten-dunkel.png, docs/kino-kasten-hell.png',
        '',
      ].join('\n'),
    )

    // 5. Unbekannte Kennung: Abbruch mit Meldung, kein Erfolg.
    r = lauf('999')
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /Keine Kennung für AniList 999/)
  }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('kino-kasten-bild.test: ok (vier Prüfungen gut und schlecht, Argument, Bilder, dist fehlt)')
