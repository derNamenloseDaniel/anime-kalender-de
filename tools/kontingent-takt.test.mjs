/**
 * Kontingent-Takt (Daniel 13.12.2026 18:16, Wochenverbrauch 45 %): Reset Fr 01:00 Europe/Berlin, Normalbetrieb bis Do 13:00 (156 h),
 * Grenze = 75 % × Stunden seit Reset / 156, danach intensiv. Erwartete Werte stehen fest hier (von Hand gerechnet, nicht aus dem Werkzeug).
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { taktModus } from './kontingent-takt.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const nahe = (a, b, eps = 0.05) => Math.abs(a - b) <= eps

// Winterzeit (MEZ, UTC+1): Lokalzeit minus 1 h = UTC.
const fall = (name, prozent, iso, erwartet) => {
  const r = taktModus(prozent, new Date(iso))
  const ok = r.modus === erwartet.modus
    && (erwartet.grenze === undefined || nahe(r.grenze, erwartet.grenze))
    && (erwartet.stunden === undefined || nahe(r.stundenSeitReset, erwartet.stunden, 0.01))
    && (erwartet.reset === undefined || r.naechsterReset === erwartet.reset)
  pruefe(name, ok, r)
}

console.log('kontingent-takt: Grenzfälle Woche')
// Fr 11.12.2026 01:00 MEZ = 00:00Z: 0 h, Grenze 0; 0 % ist nicht über Takt, 1 % schon.
fall('Fr 01:00, 0 %: normal, 0 h, Grenze 0', 0, '2026-12-11T00:00:00Z', { modus: 'normal', grenze: 0, stunden: 0, reset: '2026-12-18T00:00:00.000Z' })
fall('Fr 01:00, 1 %: sparen', 1, '2026-12-11T00:00:00Z', { modus: 'sparen', grenze: 0 })
// Fr 00:59 = Vorwoche, nach Do 13:00: intensiv, Grenze 100, 167,98 h seit Reset Fr 04.12. 01:00.
fall('Fr 00:59 (Vorwoche, Do-Fenster): intensiv', 99, '2026-12-10T23:59:00Z', { modus: 'intensiv', grenze: 100, stunden: 167 + 59 / 60, reset: '2026-12-11T00:00:00.000Z' })
// So 13.12.2026 18:16 MEZ = 17:16Z: 65,27 h → Grenze 31,38 %; 45 % → sparen, 31 % → normal.
fall('So 13.12. 18:16, 45 %: sparen, Grenze ≈ 31', 45, '2026-12-13T17:16:00Z', { modus: 'sparen', grenze: 75 * (65 + 16 / 60) / 156, stunden: 65 + 16 / 60 })
fall('So 13.12. 18:16, 31 %: normal', 31, '2026-12-13T17:16:00Z', { modus: 'normal' })
// Do 17.12.2026: 12:59 MEZ = 11:59Z noch Normalbetrieb (155,98 h), 13:00 MEZ = 12:00Z intensiv.
fall('Do 12:59, 74 %: normal (Grenze fast 75)', 74, '2026-12-17T11:59:00Z', { modus: 'normal', grenze: 75 * (155 + 59 / 60) / 156 })
fall('Do 12:59, 80 %: sparen', 80, '2026-12-17T11:59:00Z', { modus: 'sparen' })
fall('Do 13:00, 80 %: intensiv, Grenze 100', 80, '2026-12-17T12:00:00Z', { modus: 'intensiv', grenze: 100, stunden: 156 })
fall('Fr 18.12. 01:00 neuer Reset, 80 %: sparen', 80, '2026-12-18T00:00:00Z', { modus: 'sparen', grenze: 0, stunden: 0 })

console.log('kontingent-takt: Zeitumstellung (Europe/Berlin)')
// Oktober 2026: Sommerzeit endet So 25.10. 03:00 → 02:00. Fr 23.10. 01:00 MESZ = 22.10. 23:00Z.
// So 25.10. 12:00 MEZ = 11:00Z: 60 h wirklich vergangen (Fr 01:00 MESZ → So 12:00 MEZ = 59 + 1 = 60 h real).
fall('Okt: Fr 01:00 MESZ ist Reset', 0, '2026-10-22T23:00:00Z', { modus: 'normal', stunden: 0, grenze: 0 })
fall('Okt: So 12:00 MEZ nach Umstellung, 60 h real', 10, '2026-10-25T11:00:00Z', { modus: 'normal', stunden: 60, grenze: 75 * 60 / 157 })
// Fenster Do 29.10. 13:00 MEZ = 12:00Z; die Normalzeit der Woche ist 157 h lang, die Grenze erreicht dort 75.
fall('Okt: Do 13:00 MEZ intensiv', 50, '2026-10-29T12:00:00Z', { modus: 'intensiv', grenze: 100, stunden: 157 })
fall('Okt: Do 12:59 MEZ noch Takt, 80 %: sparen', 80, '2026-10-29T11:59:00Z', { modus: 'sparen' })
// März 2026: Sommerzeit beginnt So 29.03. 02:00 → 03:00. Fr 27.03. 01:00 MEZ = 00:00Z.
fall('Mär: Fr 01:00 MEZ ist Reset', 0, '2026-03-27T00:00:00Z', { modus: 'normal', stunden: 0, grenze: 0 })
// Mo 30.03. 12:00 MESZ = 10:00Z: real 82 h seit Fr 01:00 MEZ (3 Tage 11 h − 1 h Umstellung... 27.03. 00:00Z → 30.03. 10:00Z = 82 h).
fall('Mär: Mo 12:00 MESZ nach Umstellung, 82 h real', 10, '2026-03-30T10:00:00Z', { modus: 'normal', stunden: 82, grenze: 75 * 82 / 155 })
// Do 02.04. 13:00 MESZ = 11:00Z; Woche 155 h lang.
fall('Mär: Do 13:00 MESZ intensiv', 50, '2026-04-02T11:00:00Z', { modus: 'intensiv', stunden: 155 })
fall('Mär: Do 12:59 MESZ noch Takt, 80 %: sparen', 80, '2026-04-02T10:59:00Z', { modus: 'sparen' })
// Sommer ohne Umstellung: Fr 03.07.2026 01:00 MESZ = 02.07. 23:00Z; Fr 00:59 MESZ = 22:59Z gehört zur Vorwoche.
fall('Sommer: Fr 00:59 MESZ Vorwoche intensiv', 10, '2026-07-02T22:59:00Z', { modus: 'intensiv' })
fall('Sommer: Fr 01:00 MESZ Reset', 0, '2026-07-02T23:00:00Z', { modus: 'normal', stunden: 0 })

console.log('kontingent-takt: Aufruf als Prozess')
// Ohne --jetzt läuft das Werkzeug mit der echten Uhr; geprüft wird nur, was von ihr nicht abhängt.
const aufruf = (...argv) => spawnSync(process.execPath, [fileURLToPath(new URL('./kontingent-takt.mjs', import.meta.url)), ...argv], { encoding: 'utf8', timeout: 60000 })
const nurZahl = aufruf('9')
pruefe('nur die Zahl: Exit 0, Zeile nennt 9 %', nurZahl.status === 0 && nurZahl.stdout.startsWith('Takt: 9 % genutzt'), nurZahl)
const zahlJson = aufruf('9', '--json')
pruefe('Zahl und --json ohne --jetzt: Exit 0, prozent 9', zahlJson.status === 0 && JSON.parse(zahlJson.stdout).prozent === 9, zahlJson)
const mitJetzt = aufruf('--jetzt', '2026-12-13T17:16:00Z', '45', '--json')
pruefe('--jetzt vor der Zahl: sein Wert zählt nicht als Prozent', mitJetzt.status === 0 && JSON.parse(mitJetzt.stdout).prozent === 45 && JSON.parse(mitJetzt.stdout).modus === 'sparen', mitJetzt)
const zwei = aufruf('9', '10')
pruefe('zwei Zahlen: Aufruf-Fehler, Exit 2', zwei.status === 2, zwei)

if (fehler.length > 0) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('kontingent-takt: alle Fälle bestanden')
