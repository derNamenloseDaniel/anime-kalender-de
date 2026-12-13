// Der Wache-Schreiber als Prozess mit fester Uhr: Tagebuchzeile, Kopf, Warnungen, Verworfenes samt Vortagsvergleich, Grenze 60 Zeilen.
// Gearbeitet wird in einem Wegwerf-Ordner (cwd); `delta-wache-pendel.test.mjs` prüft nur das Anhängen gleicher Befunde.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCHREIBER = join(dirname(fileURLToPath(import.meta.url)), 'wache-schreiben.mjs')
// 23:30 UTC = 00:30 Berlin am Folgetag: ohne die Zeitzone Berlin fielen Tag und Uhr anders aus.
const UHR = `const E=Date,f=E.parse("2026-12-13T23:30:00Z");globalThis.Date=class extends E{constructor(...a){super(...(a.length?a:[f]))}static now(){return f}}`
const VORLAUF = `data:text/javascript,${encodeURIComponent(UHR)}`
const ZIEL = 'daniel-zum-abarbeiten/00-wache.md'
const STAND = '.wache-stand/ausgelassen.json'

const DELTA = 'x\nStand jetzt: 12 Titel, 34 Urteile, 5 offen\nÜber den Zeitraum: 24 Stunden\n  ⚠  erste Warnung\n  ⚠  zweite Warnung\n  ⚠  2 Lauf/Läufe mit Auffälligkeiten\n'
const KASTEN = 'Briefkasten\n⚠  dritte Warnung aus dem Kasten\n'

/** Ein Lauf im frischen Ordner; `vorher(ort)` legt Dateien an. Liefert Prozess, Datei und gemerkten Stand. */
function lauf({ delta = DELTA, kasten = KASTEN, lage = 'befund', ausgelassen, stand, altezeilen, argumente } = {}) {
  const ort = mkdtempSync(join(tmpdir(), 'wache-schreiben-test-'))
  try {
    mkdirSync(join(ort, 'data'))
    if (delta !== null) writeFileSync(join(ort, 'delta.txt'), delta)
    if (kasten !== null) writeFileSync(join(ort, 'kasten.txt'), kasten)
    if (ausgelassen !== undefined) writeFileSync(join(ort, 'data/termine-ausgelassen.json'), JSON.stringify(ausgelassen))
    if (stand !== undefined) {
      mkdirSync(join(ort, '.wache-stand'))
      writeFileSync(join(ort, STAND), JSON.stringify(stand))
    }
    if (altezeilen) {
      mkdirSync(join(ort, 'daniel-zum-abarbeiten'))
      writeFileSync(join(ort, ZIEL), `# alt\n| Zeitpunkt | a | b | c |\n|---|---|---|---|\n${altezeilen.join('\n')}\n`)
    }
    const args = argumente ?? [delta === null ? 'fehlt.txt' : 'delta.txt', kasten === null ? 'fehlt.txt' : 'kasten.txt', lage]
    const p = spawnSync(process.execPath, ['--import', VORLAUF, SCHREIBER, ...args], { cwd: ort, encoding: 'utf8', env: { ...process.env, TZ: 'UTC' }, windowsHide: true, timeout: 60000 })
    const text = existsSync(join(ort, ZIEL)) ? readFileSync(join(ort, ZIEL), 'utf8') : ''
    const gemerkt = existsSync(join(ort, STAND)) ? JSON.parse(readFileSync(join(ort, STAND), 'utf8')) : null
    return { p, text, gemerkt, zeilen: text.split('\n').filter((z) => /^\| \d{2}\.\d{2}\.\d{4} /.test(z)) }
  } finally {
    rmSync(ort, { recursive: true, force: true })
  }
}
const abschnitt = (text, kopf) => text.split(`## ${kopf}`)[1]?.split('\n## ')[0] ?? ''

// --- Befund: Kopf, Tagebuchzeile mit den ersten zwei Warnungen (ohne die Sammelzeile), Berliner Zeit, Meldung ---
{
  const r = lauf()
  assert.equal(r.p.status, 0, r.p.stderr)
  assert.equal(r.p.stdout.trim(), `${ZIEL} geschrieben — mit Befund`)
  assert.match(r.text, /^\*\*⚠ Auffälligkeit\*\* · letzter Befund vom 14\.12\.2026 um 00:30 Uhr$/m)
  assert.deepEqual(r.zeilen, ['| 14.12.2026 00:30 | 12 / 34 / 5 | 24 Stunden | erste Warnung; zweite Warnung |'])
  assert.equal(abschnitt(r.text, 'Was aufgefallen ist').trim(), '- erste Warnung\n- zweite Warnung\n- dritte Warnung aus dem Kasten', 'alle Warnungen, Delta vor Kasten, ohne Sammelzeile')
  assert.match(r.text, /## Bestand — die letzten 24 Stunden\n\n```\nx\nStand jetzt: 12 Titel/)
  assert.match(r.text, /## Briefkasten\n\n```\nBriefkasten\n/)
  assert.doesNotMatch(r.text, /\n\n\n## Bestand/, 'Warnungen vorhanden: genau ein Abschnitt davor')
  assert.match(r.text, /zweite Warnung\n {2}⚠ {2}2 Lauf\/Läufe mit Auffälligkeiten\n```\n/, 'Schlusszeilen der Eingabe werden abgeschnitten, keine Leerzeile vor dem Zaun')
}

// --- Unauffällig: Kopf, Zeile, Meldung; ohne Warnungen kein Abschnitt „Was aufgefallen ist“ ---
{
  const r = lauf({ delta: 'Stand jetzt: 1 Titel, 2 Urteile, 3 offen\n', kasten: null, lage: 'ok' })
  assert.equal(r.p.status, 0, r.p.stderr)
  assert.equal(r.p.stdout.trim(), `${ZIEL} geschrieben — unauffällig`)
  assert.match(r.text, /^\*\*Unauffällig\*\* · letzter Befund vom 14\.12\.2026 um 00:30 Uhr$/m)
  assert.deepEqual(r.zeilen, ['| 14.12.2026 00:30 | 1 / 2 / 3 | — | unauffällig |'], 'Zeitraum fehlt: Strich')
  assert.doesNotMatch(r.text, /Was aufgefallen ist/)
  assert.match(r.text, /## Briefkasten\n\n```\n\(keine Ausgabe\)\n```/, 'fehlende Datei: (keine Ausgabe)')
}

// --- Befund ohne Warnungszeile: „Auffälligkeit“; Kennzahlen fehlen: Strich; ohne Argumente kein Absturz ---
{
  const r = lauf({ delta: 'nichts Brauchbares\n', kasten: '' })
  assert.deepEqual(r.zeilen, ['| 14.12.2026 00:30 | — | — | Auffälligkeit |'])
  assert.doesNotMatch(r.text, /Was aufgefallen ist/)
  const leer = lauf({ argumente: [] })
  assert.equal(leer.p.status, 0, leer.p.stderr)
  assert.deepEqual(leer.zeilen, ['| 14.12.2026 00:30 | — | — | unauffällig |'], 'ohne Lage kein Befund')
  assert.match(leer.text, /## Bestand — die letzten 24 Stunden\n\n```\n\(keine Ausgabe\)\n```/)
  // Nur die Lage „befund“ ist ein Befund.
  const anders = lauf({ lage: 'Befund' })
  assert.match(anders.text, /^\*\*Unauffällig\*\*/m)
}

// --- Verworfenes: ohne Datei, ohne Vortagsstand, mit Vortagsstand ---
{
  const fehlt = lauf()
  assert.match(abschnitt(fehlt.text, 'Von den Ableitungen verworfen'), /Datei fehlt — der letzte Bau hat nichts ausgelassen oder ist nicht gelaufen\./)
  assert.equal(fehlt.gemerkt, null, 'ohne Datei wird nichts gemerkt')

  const erster = lauf({ ausgelassen: { jeGrund: { klein: 2, gross: 15, mitte: 7 } } })
  const a = abschnitt(erster.text, 'Von den Ableitungen verworfen')
  assert.match(a, /```\n  15 {2}gross\n {3}7 {2}mitte\n {3}2 {2}klein\n\(kein Vortagsstand \(erster Lauf oder Cache verloren\) — keine Veränderung berechnet\)\n```/, 'absteigend nach Zahl, ohne Veränderung')
  assert.deepEqual(erster.gemerkt, { datum: '2026-12-14', jeGrund: { klein: 2, gross: 15, mitte: 7 } }, 'Stand mit Berliner Tag gemerkt')
  assert.doesNotMatch(erster.text, /Terminableitung/)

  const keine = lauf({ ausgelassen: { jeGrund: {} } })
  assert.match(abschnitt(keine.text, 'Von den Ableitungen verworfen'), /```\nnichts ausgelassen\n\(kein Vortagsstand/)
  const ohneGrund = lauf({ ausgelassen: {} })
  assert.match(abschnitt(ohneGrund.text, 'Von den Ableitungen verworfen'), /```\nnichts ausgelassen\n/, 'ohne jeGrund: leer, kein Absturz')

  // Vortagsstand drei Tage alt (Grenze: noch ohne Warnung): Zuwachs, Rückgang, gleich, neuer Grund
  const mit = lauf({
    ausgelassen: { jeGrund: { zu: 5, ab: 1, gleich: 4, neu: 3 } },
    stand: { datum: '2026-12-10', jeGrund: { zu: 3, ab: 2, gleich: 4 } },
  })
  const b = abschnitt(mit.text, 'Von den Ableitungen verworfen')
  assert.match(b, /```\n {3}5 {2}zu \(\+2\)\n {3}4 {2}gleich \(±0\)\n {3}3 {2}neu \(\+3\)\n {3}1 {2}ab \(-1\)\n\(Vergleich mit dem Stand vom 2026-12-10\)\n```/)
  assert.match(abschnitt(mit.text, 'Was aufgefallen ist'), /- Terminableitung: 2 Serien mehr wegen „zu" \(jetzt 5\)\n- Terminableitung: 3 Serien mehr wegen „neu" \(jetzt 3\)\n/)
  assert.doesNotMatch(mit.text, /Vortagsvergleich/, 'drei Tage alt ist noch frisch')
  assert.deepEqual(mit.zeilen, ['| 14.12.2026 00:30 | 12 / 34 / 5 | 24 Stunden | erste Warnung; zweite Warnung |'], 'Zuwachs kommt nach den Delta-Warnungen, Tagebuch zeigt zwei')

  // Ruhig: kein Zuwachs, Zeile bleibt unauffällig
  const ruhig = lauf({ lage: 'ok', delta: 'Stand jetzt: 1 Titel, 2 Urteile, 3 offen\n', kasten: null, ausgelassen: { jeGrund: { a: 1 } }, stand: { datum: '2026-12-13', jeGrund: { a: 2 } } })
  assert.doesNotMatch(ruhig.text, /Terminableitung/)
  assert.match(abschnitt(ruhig.text, 'Von den Ableitungen verworfen'), /1 {2}a \(-1\)/)

  // Zu alter Stand: Warnung mit Alter; leerer alter Stand: keine Veränderung
  const alt4 = lauf({ delta: '', kasten: '', ausgelassen: { jeGrund: { a: 1 } }, stand: { datum: '2026-12-09', jeGrund: { a: 1 } } })
  assert.match(abschnitt(alt4.text, 'Was aufgefallen ist'), /- Vortagsvergleich: der gespeicherte Stand ist 4 Tage alt \(2026-12-09\)/)
  const ohneDatum = lauf({ delta: '', kasten: '', ausgelassen: { jeGrund: { a: 1 } }, stand: { jeGrund: { a: 1 } } })
  assert.match(abschnitt(ohneDatum.text, 'Was aufgefallen ist'), /Vortagsvergleich: der gespeicherte Stand ist NaN Tage alt/, 'unlesbares Datum zählt als zu alt')
  const leererStand = lauf({ ausgelassen: { jeGrund: { a: 9 } }, stand: { datum: '2026-12-13', jeGrund: {} } })
  assert.doesNotMatch(leererStand.text, /Terminableitung/)
  assert.match(abschnitt(leererStand.text, 'Von den Ableitungen verworfen'), /^\n.*\n```\n {3}9 {2}a\n\(Vergleich mit dem Stand vom 2026-12-13\)\n```/s, 'leerer Vortagsstand: ohne Veränderungszeichen')
  const ohneJeGrund = lauf({ ausgelassen: { jeGrund: { a: 1 } }, stand: { datum: '2026-12-13' } })
  assert.match(abschnitt(ohneJeGrund.text, 'Von den Ableitungen verworfen'), /```\n {3}1 {2}a\n\(Vergleich mit dem Stand vom 2026-12-13\)\n```/, 'Stand ohne jeGrund: leerer Vortag, kein Absturz')
  const kaputt = lauf({ ausgelassen: { jeGrund: { a: 1 } }, stand: undefined })
  assert.match(kaputt.text, /kein Vortagsstand/)
}

// --- Tagebuch: nur Datenzeilen bleiben, höchstens 60, neueste vorn ---
{
  const altezeilen = Array.from({ length: 64 }, (_, i) => `| 01.12.2026 ${String(i).padStart(2, '0')}:00 | 1 / 2 / 3 | — | unauffällig |`)
  const r = lauf({ lage: 'ok', altezeilen })
  assert.equal(r.zeilen.length, 60)
  assert.equal(r.zeilen[0], '| 14.12.2026 00:30 | 12 / 34 / 5 | 24 Stunden | unauffällig |')
  assert.equal(r.zeilen[59], altezeilen[58], 'die neueste plus 59 alte; die ältesten fallen weg')
  assert.equal((r.text.match(/^\| Zeitpunkt /gm) ?? []).length, 1, 'Kopfzeile nur einmal, nicht aus der alten Datei')
  const neunundfuenfzig = lauf({ lage: 'ok', altezeilen: altezeilen.slice(0, 59) })
  assert.equal(neunundfuenfzig.zeilen.length, 60, '59 alte plus neue: alle bleiben')
  assert.equal(neunundfuenfzig.zeilen[59], altezeilen[58])
}

console.log('wache-schreiben.test: Befund/Unauffällig (Kopf, Zeile, Berliner Uhr), fehlende Eingaben, Verworfenes mit Vortagsvergleich (Zuwachs, Rückgang, Alter 3/4 Tage), Grenze 60 grün')
