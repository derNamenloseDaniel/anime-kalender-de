/**
 * Nahtstellen des Abholers `fetch-pruefungen.ts` nach der Zerlegung (N-204): Jede ausgelagerte Stelle läuft als Prozess über den echten Aufruf
 * (Attrappe `tools/meldung-staffel-mock.mjs`, Wegwerf-Wurzel über `AK_ROOT`), nie als Teilfunktion allein.
 *  1. Eine Prime-Meldung mit `gti=` in der Notiz schreibt `data/amazon-gti-belegt.json` (`sammleAmazonGti`); im Trockenlauf nicht.
 *  2. Eine Meldung ohne Staffelangabe des Anbieters merkt dessen Folgenzahl in `data/anbieter-staffeln.json` (`merkeAnbieterStruktur`); im Trockenlauf nicht.
 *  3. Nennt der Folgentitel die OVA, geht der Beleg an die OVA statt an den Auftragstitel (`ordneNachFolgentitel`).
 *  4. Führt der Anbieter nur eine Staffel, schreiben die übrigen Titel `available: false` (`ordneNachAnbieterStaffeln`, `nichtGefuehrtZeilen`).
 *  4b. Trägt der Titel beim Anbieter schon ein gemessenes Ja, schreibt das Staffel-Nein kein `available: false` (`hatGemessenesJa`, Issue 7671).
 *  5. Die Suchadresse eines Vorschlags aus `data/anbieter-vorschlaege.json` findet ihren Titel (`ergaenzeVorschlagsAdressen`).
 *  6. Die Schlusszeile nennt Zahl der Prüfungen und Einträge (`berichteLauf`); die Eintragszeilen tragen Kopf und Urteil (`kopfZeilenDerGruppe`, `urteilsZeilenDerGruppe`).
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/meldung-staffel-mock.mjs')).href
const fehler: string[] = []

function lauf(szenario: string, extra: string[], ak: string) {
  const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts'), ...extra], {
    cwd: wurzel,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120_000,
    env: { ...process.env, LAUF_TOKEN: 'test', AK_SZENARIO: szenario, AK_ROOT: ak },
  })
  if (r.status !== 0) fehler.push(`Lauf ${szenario} ${extra.join(' ')} endete mit ${r.status}: ${r.stderr.slice(-300)}`)
  return r
}
const belegTitel = (text: string) => text.split('\n').filter((z) => /^- anilistId: -?\d+$/.test(z)).map((z) => z.replace('- anilistId: ', ''))

/** Wegwerf-Wurzel, davon `vorbereiten` füllt Dateien nach; räumt per Node auf. */
function inWurzel<T>(vorbereiten: (w: string) => void, f: (w: string) => T): T {
  const w = mkdtempSync(join(tmpdir(), 'fetch-pruefungen-naht-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten']) mkdirSync(join(w, ordner), { recursive: true })
    writeFileSync(join(w, 'data/dub-confirmed.yaml'), '# leer\n')
    vorbereiten(w)
    return f(w)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
const lies = (w: string, datei: string) => (existsSync(join(w, datei)) ? readFileSync(join(w, datei), 'utf8') : null)

/* 1. gti */
const GTI_DATEI = 'data/amazon-gti-belegt.json'
const gtiNormal = inWurzel(() => {}, (w) => {
  lauf('gti', [], w)
  return lies(w, GTI_DATEI)
})
const gtiWert = gtiNormal ? (Object.values(JSON.parse(gtiNormal)) as string[]) : []
if (gtiWert.join() !== 'amzn1.dv.gti.aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' || !Object.keys(JSON.parse(gtiNormal ?? '{}')).some((k) => k.includes('B0TESTSTAFF'.toLowerCase()) || k.includes('B0TESTSTAFF'))) fehler.push(`gti: ${GTI_DATEI} mit abgelesener gti und Schlüssel der Seite B0TESTSTAFF erwartet: ${gtiNormal}`)
const gtiTrocken = inWurzel(() => {}, (w) => {
  lauf('gti', ['--trocken'], w)
  return lies(w, GTI_DATEI)
})
if (gtiTrocken !== null) fehler.push(`gti: im Trockenlauf wird nichts geschrieben: ${gtiTrocken}`)

/* 2. Folgenzahl des Anbieters merken, 4. Schlusszeile */
const strukturLauf = inWurzel(() => {}, (w) => {
  const r = lauf('zwei', [], w)
  return { datei: lies(w, 'data/anbieter-staffeln.json'), ausgabe: `${r.stdout}${r.stderr}` }
})
const struktur = JSON.parse(strukturLauf.datei ?? '{}') as Record<string, { staffeln?: { folgen: number }[]; nurFolgenzahl?: boolean; gemeldetAm?: string }>
const eintrag = struktur['81152346']
if (!eintrag || eintrag.nurFolgenzahl !== true || eintrag.staffeln?.[0]?.folgen !== 12) fehler.push(`Anbieterstruktur: Folgenzahl 12 als nurFolgenzahl für 81152346 erwartet: ${strukturLauf.datei}`)
if (!strukturLauf.ausgabe.includes('Staffelaufteilung von 1 Adressen gesichert')) fehler.push(`Anbieterstruktur: Sicherungszeile fehlt: ${strukturLauf.ausgabe.slice(-400)}`)
const strukturTrocken = inWurzel(() => {}, (w) => {
  lauf('zwei', ['--trocken'], w)
  return lies(w, 'data/anbieter-staffeln.json')
})
if (strukturTrocken !== null) fehler.push(`Anbieterstruktur: im Trockenlauf nichts schreiben: ${strukturTrocken}`)

/* 3. Folgentitel nennt die OVA */
const ova = inWurzel(() => {}, (w) => lauf('ova', ['--trocken'], w))
if (belegTitel(ova.stdout).join() !== '900002') fehler.push(`Folgentitel OVA: Beleg für 900002 statt ${belegTitel(ova.stdout).join(', ') || 'keinen'} erwartet: ${ova.stdout.slice(0, 300)}`)
if (!`${ova.stdout}${ova.stderr}`.includes('nennt OVA — Meldung geht an 900002')) fehler.push(`Folgentitel OVA: Protokollzeile fehlt: ${ova.stdout.slice(0, 200)} ${ova.stderr.slice(0, 300)}`)

/* 4. Anbieter führt nur eine Staffel */
const ohneEntsprechung = inWurzel(() => {}, (w) => lauf('ohneentsprechung', ['--trocken'], w).stdout)
const aufgehoben = (ohneEntsprechung.match(/^  available: false$/gm) ?? []).length
if (belegTitel(ohneEntsprechung).sort().join() !== '900001,900002,900003' || aufgehoben !== 2) fehler.push(`Ohne Entsprechung: Belege für 900001–900003, davon zwei mit available false erwartet: ${ohneEntsprechung.slice(0, 600)}`)

/* 4b. Gemessenes Ja trägt den Weg: das Staffel-Nein schreibt dann kein `available: false` (Issue 7671, Disney+ -138503) */
const handJa = (plattform: string, url: string) => (w: string) =>
  writeFileSync(join(w, 'data/dub-confirmed.yaml'), `- anilistId: 900003\n  title: "Staffelreihe 2"\n  platform: ${plattform}\n  url: ${url}\n  dub: true\n  checkedAt: '2026-10-01'\n`)
const mitJa = inWurzel(handJa('netflix', 'https://www.netflix.com/title/81152346'), (w) => lauf('ohneentsprechung', ['--trocken'], w))
const mitJaText = `${mitJa.stdout}${mitJa.stderr}`
if (belegTitel(mitJa.stdout).sort().join() !== '900001,900002') fehler.push(`Gemessenes Ja: nur Belege für 900001 und 900002 erwartet (900003 trägt ein Ja): ${mitJa.stdout.slice(0, 600)}`)
if ((mitJa.stdout.match(/^ {2}available: false$/gm) ?? []).length !== 1) fehler.push(`Gemessenes Ja: genau ein available false (900002, ohne Ja) erwartet: ${mitJa.stdout.slice(0, 600)}`)
if (!mitJaText.includes('900003 (netflix): Staffel nicht beim Anbieter, gemessenes Ja bleibt')) fehler.push(`Gemessenes Ja: Protokollzeile fehlt: ${mitJaText.slice(0, 600)}`)
const jaAndererAnbieter = inWurzel(handJa('disneyplus', 'https://www.disneyplus.com/browse/entity-x'), (w) => lauf('ohneentsprechung', ['--trocken'], w).stdout)
if (belegTitel(jaAndererAnbieter).sort().join() !== '900001,900002,900003') fehler.push(`Gemessenes Ja bei anderem Anbieter schützt Netflix nicht: drei Belege erwartet: ${jaAndererAnbieter.slice(0, 600)}`)

/* 5. Vorschlagsadresse */
const vorschlag = (mitDatei: boolean) =>
  inWurzel(
    (w) => {
      if (mitDatei) writeFileSync(join(w, 'data/anbieter-vorschlaege.json'), JSON.stringify([{ id: 900002, titel: 'Vorschlagstitel', anbieter: ['primevideo'] }]))
    },
    (w) => lauf('vorschlag', ['--trocken'], w).stdout,
  )
const mitVorschlag = vorschlag(true)
if (belegTitel(mitVorschlag).join() !== '900002') fehler.push(`Vorschlagsadresse: Beleg für 900002 erwartet: ${mitVorschlag.slice(0, 300)}`)
const ohneVorschlag = vorschlag(false)
if (belegTitel(ohneVorschlag).length) fehler.push(`Vorschlagsadresse: ohne Eintrag in der Vorschlagsdatei kein Beleg erwartet: ${ohneVorschlag.slice(0, 300)}`)

/* 6. Schlusszeile und Eintragszeilen */
const schluss = inWurzel(() => {}, (w) => lauf('zwei', [], w))
if (!`${schluss.stdout}${schluss.stderr}`.includes('12 Prüfungen abgeholt, 1 Einträge geschrieben, 1 von der Meldung selbst benannt, 1 über die Staffelnummer an den Titel der Reihe')) fehler.push(`Schlusszeile: „12 Prüfungen abgeholt, 1 Einträge geschrieben, 1 von der Meldung selbst benannt, 1 über die Staffelnummer an den Titel der Reihe“ erwartet: ${schluss.stdout.slice(-400)} ${schluss.stderr.slice(-400)}`)
const zeilenBlock = inWurzel(() => {}, (w) => lauf('zwei', ['--trocken'], w).stdout)
for (const z of ['- anilistId: 900003', '  title: "Staffelreihe 2"', '  platform: netflix', '  url: https://www.netflix.com/title/81152346', '  dub: true', "  checkedAt: '2026-10-18'"]) {
  if (!zeilenBlock.split('\n').includes(z)) fehler.push(`Eintragszeilen: Zeile „${z}“ fehlt: ${zeilenBlock.slice(0, 500)}`)
}

if (fehler.length) {
  console.error(`check-fetch-pruefungen-nahtstellen:\n${fehler.map((f) => f.slice(0, 700)).join("\n---\n")}`)
  process.exit(1)
}
console.log('check-fetch-pruefungen-nahtstellen: gti nur ohne Trockenlauf, Anbieter-Folgenzahl gemerkt, Folgentitel OVA an die Nebenausgabe, Titel ohne Entsprechung available false, Vorschlagsadresse gefunden, Schlusszeile und Eintragszeilen.')
