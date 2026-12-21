/**
 * Test für tools/wache-auswertung-dateien.mjs: beide Formen der Wache-Auswertung (Einträge im Einstieg / je Monat unter dem Archivordner der Auswertung).
 * Aufruf: node tools/wache-auswertung-dateien.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { ARCHIV, baueVerzeichnis, EINSTIEG, istGeteilt, juengsteEintraege, leseAlle, monatsDateinamen, schreibeEintrag, VERZEICHNIS } from './wache-auswertung-dateien.mjs'

const absaetze = ['**Was läuft korrekt.** a', '**Wo ist Verbesserungspotenzial?** b', '**Wo sind echte Risiken und Lücken?** c', '**Was läuft komplett falsch?** d']
const urteil = { ok: true, lage: 'befund', absaetze }
const eintrag = (kopf, text) => `## ${kopf} — Claude-Lauf, Befund\n\n${text}\n\n\n`
const KOPF = '# Auswertung der Wache\n\nVorspann.\n\n'

const wurzel = mkdtempSync(join(tmpdir(), 'wache-auswertung-'))
const neueWurzel = (name, dateien) => {
  const w = join(wurzel, name)
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    mkdirSync(join(w, pfad, '..'), { recursive: true })
    writeFileSync(join(w, pfad), inhalt)
  }
  return w
}
const lies = (w, pfad) => readFileSync(join(w, pfad), 'utf8')

try {
  // Reine Teile
  assert.equal(istGeteilt(KOPF), true)
  assert.equal(istGeteilt(`${KOPF}## 01.12.2026, 10:00 — x\n`), false)
  assert.deepEqual(monatsDateinamen(['verzeichnis.md', '2026-10.md', '2026-12.md', '2026-11.md', 'notiz.txt', '2026-1.md']), ['2026-12.md', '2026-11.md', '2026-10.md'])
  const v = baueVerzeichnis([
    { name: '2026-12.md', text: `# x\n\n${eintrag('20.12.2026, 10:10', 'a')}${eintrag('01.12.2026, 09:00', 'b')}` },
    { name: '2026-11.md', text: eintrag('30.11.2026, 08:00', 'c') },
    { name: '2026-10.md', text: '# leer\n' },
  ])
  assert.ok(v.includes('- [2026-12](2026-12.md): 2 Einträge, 20.12.2026, 10:10 bis 01.12.2026, 09:00\n'), v)
  assert.ok(v.includes('- [2026-11](2026-11.md): 1 Einträge, 30.11.2026, 08:00 bis 30.11.2026, 08:00\n'), v)
  assert.ok(!v.includes('2026-10'), 'Monat ohne Eintrag bekommt keine Zeile')
  assert.ok(v.indexOf('2026-12') < v.indexOf('2026-11'), 'Reihenfolge der Eingabe bleibt')

  // Alte Form: Eintrag oben in den Einstieg, gelesen wie bisher
  {
    const w = neueWurzel('alt', { [EINSTIEG]: `${KOPF}${eintrag('22.11.2026, 10:07', 'alt')}` })
    assert.deepEqual(schreibeEintrag(urteil, new Date('2026-12-20T09:10:00Z'), w), [EINSTIEG])
    const text = lies(w, EINSTIEG)
    assert.ok(text.indexOf('## 20.12.2026, 10:10') < text.indexOf('## 22.11.2026'), 'neu über alt')
    assert.equal(juengsteEintraege(1, w).length, 1)
    assert.ok(juengsteEintraege(1, w)[0].startsWith('## 20.12.2026'))
    assert.equal(juengsteEintraege(5, w).length, 2)
    assert.equal(leseAlle(w), text)
  }

  // Bloßer Kopf ohne Archiv: weiter der Fehler „Aufbau geändert“, nichts angelegt
  {
    const w = neueWurzel('kopf', { [EINSTIEG]: '# Nur Kopf\n' })
    assert.throws(() => schreibeEintrag(urteil, new Date('2026-12-21T09:10:00Z'), w), /hat keinen Abschnitt/)
    assert.equal(lies(w, EINSTIEG), '# Nur Kopf\n')
  }

  // Neue Form: Einstieg ohne Eintrag, Monatsdateien
  {
    const w = neueWurzel('neu', {
      [EINSTIEG]: KOPF,
      [`${ARCHIV}/2026-11.md`]: `# Wache-Auswertung 2026-11\n\n${eintrag('30.11.2026, 08:00', 'nov-b')}${eintrag('29.11.2026, 08:00', 'nov-a')}`,
      [`${ARCHIV}/2026-12.md`]: `# Wache-Auswertung 2026-12\n\n${eintrag('01.12.2026, 08:00', 'dez')}`,
    })
    // Lesen: jüngster Monat zuerst, über die Monatsgrenze hinweg
    const drei = juengsteEintraege(3, w)
    assert.deepEqual(drei.map((t) => t.slice(0, 13)), ['## 01.12.2026', '## 30.11.2026', '## 29.11.2026'])
    assert.equal(juengsteEintraege(1, w).length, 1)
    assert.ok(leseAlle(w).includes('nov-a') && leseAlle(w).includes('dez'), 'leseAlle liest alle Monate')

    // Schreiben im laufenden Monat: oben in 2026-12, Verzeichnis neu, Einstieg unberührt
    assert.deepEqual(schreibeEintrag(urteil, new Date('2026-12-21T09:10:00Z'), w), [`${ARCHIV}/2026-12.md`, VERZEICHNIS])
    const dez = lies(w, `${ARCHIV}/2026-12.md`)
    assert.ok(dez.startsWith('# Wache-Auswertung 2026-12\n\n## 21.12.2026, 10:10'), dez)
    assert.ok(dez.indexOf('## 21.12.2026') < dez.indexOf('## 01.12.2026'))
    assert.ok(dez.endsWith(eintrag('01.12.2026, 08:00', 'dez')), 'älterer Eintrag unverändert')
    assert.equal(lies(w, EINSTIEG), KOPF)
    assert.ok(lies(w, VERZEICHNIS).includes('- [2026-12](2026-12.md): 2 Einträge, 21.12.2026, 10:10 bis 01.12.2026, 08:00'))
    assert.ok(lies(w, VERZEICHNIS).includes('- [2026-11](2026-11.md): 2 Einträge'))

    // Monatswechsel: Berliner Zeit entscheidet (31.12. 23:30 UTC ist schon 01.01. in Berlin), neue Datei mit Kopf
    schreibeEintrag(urteil, new Date('2026-12-31T23:30:00Z'), w)
    const jan = lies(w, `${ARCHIV}/2027-01.md`)
    assert.ok(jan.startsWith('# Wache-Auswertung 2027-01\n\n## 01.01.2027, 00:30 — Claude-Lauf, Befund\n\n'), jan)
    assert.ok(lies(w, VERZEICHNIS).indexOf('2027-01') < lies(w, VERZEICHNIS).indexOf('2026-12'), 'Verzeichnis: jüngster zuerst')
    assert.ok(juengsteEintraege(1, w)[0].startsWith('## 01.01.2027'), 'Leser sieht den neuen Monat sofort')
    assert.ok(!lies(w, `${ARCHIV}/2026-12.md`).includes('2027'), 'alter Monat bleibt unberührt')
  }

  // Monatsdatei ohne Eintrag (nur Kopf): der Eintrag kommt unter den Kopf, nichts geht verloren
  {
    const w = neueWurzel('kopfmonat', { [EINSTIEG]: KOPF, [`${ARCHIV}/2026-12.md`]: '# Wache-Auswertung 2026-12\n' })
    schreibeEintrag(urteil, new Date('2026-12-21T09:10:00Z'), w)
    assert.ok(lies(w, `${ARCHIV}/2026-12.md`).startsWith('# Wache-Auswertung 2026-12\n\n## 21.12.2026'))
  }

  // Nichts da: leere Leser, kein Absturz
  {
    const w = neueWurzel('leer', {})
    assert.equal(leseAlle(w), '')
    assert.deepEqual(juengsteEintraege(3, w), [])
  }
  console.log('wache-auswertung-dateien: alle Prüfungen grün')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Der echte Bestand: Einstieg ohne Eintrag, Monatsdateien da, jüngste Datei trägt den jüngsten Eintrag (sonst schriebe der Schreiber in den Einstieg)
{
  const echt = join(fileURLToPath(new URL('..', import.meta.url)))
  assert.equal(istGeteilt(readFileSync(join(echt, EINSTIEG), 'utf8')), true, 'Einstieg der echten Auswertung trägt keinen ##-Abschnitt')
  assert.ok(juengsteEintraege(1, echt)[0]?.startsWith('## '), 'echte Auswertung: jüngster Eintrag lesbar')
  assert.ok(leseAlle(echt).split('\n').filter((z) => z.startsWith('## ')).length >= 129, 'echte Auswertung: alle Einträge erreichbar')
}
