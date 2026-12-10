/**
 * Test für tools/dmarc-auswerten.mjs (DMARC-Aggregatberichte aus gezippten XML-Dateien auswerten). Das Werkzeug ist ein Skript ohne Funktionen
 * zum Importieren; der Test fährt es als Kindprozess auf einem Wegwerf-Ordner mit selbstgebauten ZIPs (gespeichert, deflate, gzip-Rückfall,
 * defekt, nicht lesbare Kompression) und prüft die Ausgabe Zeile für Zeile: je Bericht Tag, Mailzahl, Politik, IPs; dkim-/spf-Fehler je Satz;
 * Absender-IPs mit Amazon-SES-Bereichen (54.240.3/6/7/8/9/10/11) gegen „UNBEKANNT“; Lücken in der Kette; Auffälligkeiten.
 * Feste Daten, keine Uhr, kein Netz.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateRawSync, gzipSync } from 'node:zlib'

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'dmarc-auswerten.mjs')
const epoche = (jahr, monat, tag) => Date.UTC(jahr, monat - 1, tag) / 1000

/** ZIP mit genau einem Eintrag: lokaler Kopf (30 Byte + Name) und Nutzdaten; `methode` und `daten` wählt der Fall. */
function zip(methode, daten) {
  const name = Buffer.from('bericht.xml')
  const kopf = Buffer.alloc(30)
  kopf.writeUInt32LE(0x04034b50, 0)
  kopf.writeUInt16LE(methode, 8)
  kopf.writeUInt32LE(daten.length, 18)
  kopf.writeUInt16LE(name.length, 26)
  kopf.writeUInt16LE(4, 28) // Extra-Feld von 4 Byte, damit die Nutzdaten nicht direkt hinter dem Namen beginnen
  return Buffer.concat([kopf, name, Buffer.alloc(4, 0x58), daten])
}

const satz = (ip, anzahl, dkim, spf) => `<record><row><source_ip>${ip}</source_ip><count>${anzahl}</count></row><auth_results><dkim>${dkim}</dkim><spf>${spf}</spf></auth_results></record>`
const bericht = (beginn, politik, saetze) => `<feedback><report_metadata><date_range><begin>${beginn}</begin></date_range></report_metadata><policy_published><p>${politik}</p></policy_published>${saetze.join('')}</feedback>`

/** Fährt das Werkzeug auf einem Ordner mit den genannten Dateien (Name → Buffer/Text); liefert Ausgabezeilen und Exit-Code. */
function fahre(dateien) {
  const ordner = mkdtempSync(join(tmpdir(), 'dmarc-auswerten-'))
  try {
    for (const [name, inhalt] of Object.entries(dateien)) writeFileSync(join(ordner, name), inhalt)
    const r = spawnSync(process.execPath, [werkzeug, ordner], { encoding: 'utf8', timeout: 60000, windowsHide: true })
    return { code: r.status, text: r.stdout, fehler: r.stderr, zeilen: r.stdout.split('\n') }
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

const tag1 = bericht(epoche(2026, 12, 1), 'none', [satz('54.240.3.5', 4, 'pass', 'pass'), satz('54.240.11.2', 2, 'pass', 'pass')])
const tag2 = bericht(epoche(2026, 12, 2), 'quarantine', [satz('203.0.113.9', 3, 'fail', 'pass')])
const tag4 = bericht(epoche(2026, 12, 4), 'none', [satz('54.240.12.1', 1, 'pass', 'fail'), satz('54.240.5.5', 5, 'pass', 'pass'), satz('54.240.3.5', 2, 'pass', 'pass')])

// 1. Gemischter Ordner: deflate, gespeichert und gzip-Rückfall; Großbuchstaben in der Endung; Fremddatei wird übergangen.
{
  const r = fahre({
    'a-tag1.zip': zip(8, deflateRawSync(Buffer.from(tag1))),
    'b-tag2.ZIP': zip(0, Buffer.from(tag2)),
    'c-tag4.zip': zip(99, gzipSync(Buffer.from(tag4))),
    'notizen.txt': 'kein Bericht',
  })
  assert.equal(r.code, 0, r.fehler)
  assert.equal(r.zeilen[0], '3 Berichte gefunden', 'nur .zip (auch groß) zählt')
  assert.equal(r.zeilen[2], '  ✓ 2026-12-01    6 Mail(s)  p=none       54.240.3.5, 54.240.11.2')
  assert.equal(r.zeilen[3], '  ✗ 2026-12-02    3 Mail(s)  p=quarantine 203.0.113.9')
  assert.equal(r.zeilen[4], '  ✗ 2026-12-04    8 Mail(s)  p=none       54.240.12.1, 54.240.5.5, 54.240.3.5')
  assert.match(r.text, /^Zeitraum: {8}2026-12-01 bis 2026-12-04 \(3 Berichte\)$/m)
  assert.match(r.text, /^Mails insgesamt: 17$/m)
  assert.match(r.text, /^dkim-Fehler: {5}3$/m, 'dkim-Fehler zählt die Mails des Satzes (3), nicht die Sätze')
  assert.match(r.text, /^spf-Fehler: {6}1$/m)
  // Absender-IPs nach Menge absteigend; Amazon-SES nur in den Bereichen 3, 6–11.
  const ips = r.text.split('Absender-IPs:\n')[1].split('\n\n')[0].split('\n')
  assert.deepEqual(ips, [
    '  54.240.3.5         6 Mail(s)  Amazon SES',
    '  54.240.5.5         5 Mail(s)  ⚠ UNBEKANNT',
    '  203.0.113.9        3 Mail(s)  ⚠ UNBEKANNT',
    '  54.240.11.2        2 Mail(s)  Amazon SES',
    '  54.240.12.1        1 Mail(s)  ⚠ UNBEKANNT',
  ])
  // Lücke: der 03.12. fehlt.
  assert.match(r.text, /Lücken in der Kette:\n {2}⚠ 2026-12-02 → 2026-12-04 \(1 Tag\(e\) fehlen\)/)
  assert.doesNotMatch(r.text, /Kette lückenlos/)
  // Auffälligkeiten je Satz mit dkim/spf-Fehler.
  assert.match(r.text, /Auffälligkeiten:\n {2}✗ 2026-12-02: 3 Mail\(s\) von 203\.0\.113\.9 — dkim=fail, spf=pass\n {2}✗ 2026-12-04: 1 Mail\(s\) von 54\.240\.12\.1 — dkim=pass, spf=fail\n$/)
}

// 2. Lückenlose Kette, alles bestanden: Häkchen, kein Block „Auffälligkeiten“; zwei Tage Abstand 1 sind keine Lücke.
{
  const r = fahre({
    'a.zip': zip(8, deflateRawSync(Buffer.from(tag1))),
    'b.zip': zip(8, deflateRawSync(Buffer.from(bericht(epoche(2026, 12, 2), 'none', [satz('54.240.6.1', 1, 'pass', 'pass')])))),
  })
  assert.equal(r.code, 0, r.fehler)
  assert.match(r.text, /✓ Kette lückenlos — kein Tag fehlt\./)
  assert.doesNotMatch(r.text, /Lücken in der Kette|Auffälligkeiten/)
  assert.match(r.text, /^dkim-Fehler: {5}0$/m)
  assert.match(r.text, /^spf-Fehler: {6}0$/m)
  assert.match(r.text, /^ {2}54\.240\.6\.1 {9}1 Mail\(s\) {2}Amazon SES$/m, 'Bereich 6 zählt als Amazon SES')
}

// 3. Sortierung nach Dateinamen, nicht nach Tag: ein später benannter früherer Tag steht dann hinten und erzeugt keine Lücke, aber „Zeitraum“ folgt der Reihenfolge.
{
  const r = fahre({
    'b.zip': zip(8, deflateRawSync(Buffer.from(tag1))),
    'a.zip': zip(8, deflateRawSync(Buffer.from(tag2))),
  })
  assert.equal(r.zeilen[2].slice(0, 14), '  ✗ 2026-12-02', 'a.zip zuerst')
  assert.match(r.text, /^Zeitraum: {8}2026-12-02 bis 2026-12-01 \(2 Berichte\)$/m)
}

// 4. Defekte und nicht lesbare Berichte landen unter „Auffälligkeiten“ und zählen nicht als Bericht im Zeitraum, der Rest läuft weiter.
{
  const r = fahre({
    'a-kaputt.zip': Buffer.from('das ist kein zip, sondern Text'),
    'b-neu.zip': zip(12, Buffer.from('x')),
    'c-neuer.zip': zip(93, Buffer.from('x')),
    'd-gut.zip': zip(8, deflateRawSync(Buffer.from(tag1))),
  })
  assert.equal(r.code, 0, r.fehler)
  assert.match(r.text, /^4 Berichte gefunden$/m)
  assert.match(r.text, /Zeitraum: {8}2026-12-01 bis 2026-12-01 \(1 Berichte\)/)
  assert.match(r.text, /Auffälligkeiten:\n {2}✗ a-kaputt\.zip: kein ZIP\n {2}✗ b-neu\.zip: Kompression 12 nicht lesbar\n {2}✗ c-neuer\.zip: Kompression 93 nicht lesbar\n$/)
}

// 5. Bericht ohne Zeitangabe, Politik und Zähler: Platzhalter statt Absturz.
{
  const r = fahre({ 'leer.zip': zip(0, Buffer.from('<feedback><record><source_ip>10.0.0.1</source_ip></record></feedback>')) })
  assert.equal(r.code, 0, r.fehler)
  assert.equal(r.zeilen[2], '  ✓ 1970-01-01    0 Mail(s)  p=?          10.0.0.1')
}

// 6. Leerer Ordner: keine Berichte, die Kette gilt als lückenlos, nichts stürzt.
{
  const r = fahre({})
  assert.equal(r.code, 0, r.fehler)
  assert.equal(r.zeilen[0], '0 Berichte gefunden')
  assert.match(r.text, /Zeitraum: {8}undefined bis undefined \(0 Berichte\)/)
  assert.match(r.text, /Mails insgesamt: 0/)
  assert.match(r.text, /Kette lückenlos/)
}

// 7. Jeder Amazon-SES-Bereich einzeln, dazu knappe Gegenfälle (Nachbarbereiche, Vorsilbe, Punkt statt beliebigem Zeichen, Anker am Anfang).
{
  const ses = ['54.240.3.1', '54.240.6.1', '54.240.7.1', '54.240.8.1', '54.240.9.1', '54.240.10.1', '54.240.11.1']
  const fremd = ['54.240.1.1', '54.240.2.1', '54.240.4.1', '54.240.5.1', '54.240.12.1', '54.240.30.1', '154.240.3.1', '54a240.3.1']
  const alle = [...ses, ...fremd].map((ip) => satz(ip, 1, 'pass', 'pass'))
  const r = fahre({ 'a.zip': zip(8, deflateRawSync(Buffer.from(bericht(epoche(2026, 12, 1), 'none', alle)))) })
  const zeilen = r.text.split('Absender-IPs:\n')[1].split('\n\n')[0].split('\n')
  const urteil = (ip) => zeilen.find((z) => z.trim().startsWith(`${ip} `)).trim().replace(/^.*Mail\(s\) {2}/, '')
  for (const ip of ses) assert.equal(urteil(ip), 'Amazon SES', ip)
  for (const ip of fremd) assert.equal(urteil(ip), '⚠ UNBEKANNT', ip)
}

// 8. Satz ohne IP, Zähler-Wert und Prüfergebnis: Platzhalter „?“, zählt als Fehler in beiden Verfahren.
{
  const r = fahre({ 'a.zip': zip(8, deflateRawSync(Buffer.from(`<feedback><begin>1</begin><record><count>2</count></record></feedback>`))) })
  assert.equal(r.zeilen[2], '  ✗ 1970-01-01    2 Mail(s)  p=?          ?')
  assert.match(r.text, /^dkim-Fehler: {5}2$/m)
  assert.match(r.text, /^spf-Fehler: {6}2$/m)
  assert.match(r.text, /✗ 1970-01-01: 2 Mail\(s\) von \? — dkim=\?, spf=\?/)
}

// 9. Reihenfolge nach Dateiname bei mehreren Berichten (gegen die Zufallsreihenfolge des Dateisystems).
{
  const dateien = {}
  for (const [name, tag] of [['e', 5], ['b', 2], ['d', 4], ['a', 1], ['c', 3]]) dateien[`${name}.zip`] = zip(8, deflateRawSync(Buffer.from(bericht(epoche(2026, 12, tag), 'none', [satz('54.240.3.1', 1, 'pass', 'pass')]))))
  const r = fahre(dateien)
  assert.deepEqual(r.zeilen.slice(2, 7).map((z) => z.slice(4, 14)), ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
}

console.log('dmarc-auswerten.test: Formate, Zähler, Absender-Bereiche, Lücken, Auffälligkeiten, Platzhalter')
