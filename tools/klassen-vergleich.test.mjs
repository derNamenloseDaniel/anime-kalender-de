/**
 * Gegenprobe zu `klassen-vergleich.mjs`: gleiche Farbe unter anderem Namen (auch nur im dunklen Thema) ist gleich, eine minimal andere
 * Farbe (hell oder dunkel) ist eine Abweichung mit beiden Werten, eine Klasse ohne Wirkung wird gemeldet. Die Fälle laufen als echter
 * Prozess gegen ein Fixture-CSS im Wegwerf-Ordner; die reinen Urteile zusätzlich aus festen Messwerten.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { lesePaare, paarZeilen, vergleichePaar } from './klassen-vergleich.mjs'

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'klassen-vergleich.mjs')

/* Reine Urteile aus festen Messwerten (kein Browser). */
const mess = (hell, dunkel) => ({ hell: { color: hell, opacity: '1' }, dunkel: { color: dunkel, opacity: '1' } })
const leer = mess('rgb(0, 0, 0)', 'rgb(0, 0, 0)')
{
  assert.equal(vergleichePaar({ alt: mess('rgb(1, 2, 3)', 'rgb(9, 9, 9)'), neu: mess('rgb(1, 2, 3)', 'rgb(9, 9, 9)'), leer }).gleich, true)
  assert.equal(vergleichePaar({ alt: mess('rgb(5, 5, 5)', 'rgb(7, 7, 7)'), neu: mess('rgb(5, 5, 5)', 'rgb(7, 7, 7)'), leer }).gleich, true)
  const hell = vergleichePaar({ alt: mess('rgb(1, 2, 3)', 'rgb(9, 9, 9)'), neu: mess('rgb(1, 2, 4)', 'rgb(9, 9, 9)'), leer })
  assert.deepEqual(hell.abweichungen, [{ thema: 'hell', eigenschaft: 'color', alt: 'rgb(1, 2, 3)', neu: 'rgb(1, 2, 4)' }])
  const dunkel = vergleichePaar({ alt: mess('rgb(1, 2, 3)', 'rgb(9, 9, 9)'), neu: mess('rgb(1, 2, 3)', 'rgb(9, 9, 10)'), leer })
  assert.deepEqual(dunkel.abweichungen.map((a) => a.thema), ['dunkel'])
  const ohne = vergleichePaar({ alt: mess('rgb(0, 0, 0)', 'rgb(9, 9, 9)'), neu: mess('rgb(1, 1, 1)', 'rgb(0, 0, 0)'), leer })
  assert.deepEqual(ohne.ohneWirkung, [{ thema: 'hell', seite: 'alt' }, { thema: 'dunkel', seite: 'neu' }])
  assert.equal(ohne.gleich, false)
  /* Eigener Grundwert des alten Stands: ohne Klassen gemessen heißt ohne Wirkung, auch wenn er vom neuen Grund abweicht. */
  const grundAlt = mess('rgb(7, 7, 7)', 'rgb(7, 7, 7)')
  const eigenerGrund = vergleichePaar({ alt: grundAlt, neu: mess('rgb(1, 1, 1)', 'rgb(1, 1, 1)'), leer, leerAlt: grundAlt })
  assert.deepEqual(eigenerGrund.ohneWirkung.map((o) => `${o.thema}/${o.seite}`), ['hell/alt', 'dunkel/alt'])
  assert.equal(vergleichePaar({ alt: mess('rgb(1, 1, 1)', 'rgb(1, 1, 1)'), neu: mess('rgb(1, 1, 1)', 'rgb(1, 1, 1)'), leer, leerAlt: grundAlt }).gleich, true)
  assert.match(paarZeilen({ alt: 'a', neu: 'b' }, dunkel).join('\n'), /dunkel color: alt rgb\(9, 9, 9\) \| neu rgb\(9, 9, 10\)/)
  assert.deepEqual(lesePaare('a b|c; d|e ;'), [{ alt: 'a b', neu: 'c' }, { alt: 'd', neu: 'e' }])
  assert.throws(() => lesePaare('nur-eins'))
  assert.throws(() => lesePaare('a|b|c'))
  assert.throws(() => lesePaare(undefined, '[]'))
}

if (browserDa('klassen-vergleich.test', chromium)) {
  const ordner = mkdtempSync(join(tmpdir(), 'klassen-vergleich-'))
  const css = [
    '.alt-a{color:#ff0000}', '.neu-a{color:rgb(255,0,0)}',
    '.alt-b{background-color:#102030}', '.neu-b{background-color:rgb(16,32,48)}',
    'html.dark .alt-c{color:#ffffff}', '.neu-c{color:#ffffff}',
    '.alt-d{color:#101010}', '.neu-d{color:#101011}',
    '.alt-e{border-top-color:#0a0a0a}', '.neu-e{border-top-color:#0b0a0a}',
    'html.dark .alt-f{color:#202020}', 'html.dark .neu-f{color:#202021}',
    '.nur-hell{color:#123456}',
  ].join('\n')
  const cssDatei = join(ordner, 'fixture.css')
  writeFileSync(cssDatei, css)
  const lauf = (paare) => spawnSync(process.execPath, [werkzeug, '--css', cssDatei, '--paare', paare], { encoding: 'utf8', timeout: 60000 })
  try {
    /* Gleiche Farbe unter anderem Namen: zwei Paare, Farbe und Hintergrund. */
    const gleich = lauf('alt-a|neu-a;alt-b|neu-b')
    assert.equal(gleich.status, 0, gleich.stdout + gleich.stderr)
    assert.match(gleich.stdout, /gleich: "alt-a" = "neu-a"\n.*gleich: "alt-b" = "neu-b"\nklassen-vergleich: 2 Paare, 0 abweichend/)
    /* Minimal andere Farbe: zwei Eigenschaften, beide Themen. */
    for (const [paar, erwartet] of [
      ['alt-d|neu-d', /hell color: alt rgb\(16, 16, 16\) \| neu rgb\(16, 16, 17\)/],
      ['alt-e|neu-e', /hell border-top-color: alt rgb\(10, 10, 10\) \| neu rgb\(11, 10, 10\)/],
      ['alt-f|neu-f', /dunkel color: alt rgb\(32, 32, 32\) \| neu rgb\(32, 32, 33\)/],
    ]) {
      const r = lauf(paar)
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.match(r.stdout, erwartet)
    }
    /* Klasse ohne Wirkung: fehlt im CSS (alt) bzw. wirkt nur in einem Thema (dunkel). */
    const fehlt = lauf('gibt-es-nicht|neu-a')
    assert.equal(fehlt.status, 1, fehlt.stdout)
    assert.match(fehlt.stdout, /hell: Klassen "gibt-es-nicht" \(alt\) ohne Wirkung/)
    assert.match(fehlt.stdout, /dunkel: Klassen "gibt-es-nicht" \(alt\) ohne Wirkung/)
    const einThema = lauf('alt-c|neu-c')
    assert.equal(einThema.status, 1, einThema.stdout)
    assert.match(einThema.stdout, /hell: Klassen "alt-c" \(alt\) ohne Wirkung/)
    assert.doesNotMatch(einThema.stdout, /dunkel: Klassen/)
    /* Zwei Stände: die alten Klassen stehen nur im alten CSS (`--css-alt`), die neuen nur im neuen. */
    const altDatei = join(ordner, 'alt.css')
    writeFileSync(altDatei, '.alt-g{color:#445566}\n.alt-h{color:#445566}')
    writeFileSync(cssDatei, `${css}\n.neu-g{color:#445566}\n.neu-h{color:#445567}`)
    const zweiStaende = (paare) => spawnSync(process.execPath, [werkzeug, '--css', cssDatei, '--css-alt', altDatei, '--paare', paare], { encoding: 'utf8', timeout: 60000 })
    const stand = zweiStaende('alt-g|neu-g')
    assert.equal(stand.status, 0, stand.stdout + stand.stderr)
    const standAbw = zweiStaende('alt-h|neu-h')
    assert.equal(standAbw.status, 1, standAbw.stdout)
    assert.match(standAbw.stdout, /hell color: alt rgb\(68, 85, 102\) \| neu rgb\(68, 85, 103\)/)
    assert.equal(lauf('alt-g|neu-g').status, 1)
    /* Aufruffehler: Exit 2. */
    assert.equal(spawnSync(process.execPath, [werkzeug, '--css', cssDatei], { encoding: 'utf8', timeout: 60000 }).status, 2)
    assert.equal(spawnSync(process.execPath, [werkzeug, '--css', join(ordner, 'nix.css'), '--paare', 'a|b'], { encoding: 'utf8', timeout: 60000 }).status, 2)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}
console.log('klassen-vergleich.test: ok')
