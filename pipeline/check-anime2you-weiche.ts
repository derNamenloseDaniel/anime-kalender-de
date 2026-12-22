/**
 * Zusicherungen zur Weiche „Disc-Tabellen liest der Leser, nicht Claude“ (`lib/anime2you-weiche.ts`, 22.12.2026): welcher Artikel ohne Claude auskommt, die
 * Antwort des Lesers, dazu `anime2you-extraktion.ts --auswahl` und `--uebernehmen` als eigene Prozesse (Attrappe `tools/anime2you-weiche-mock.mjs`) und die
 * Bedingungen des Workflows. Die Kulissen folgen den Artikeln 1082972 (nur Tabellen), 1087375 (fremder Titel) und 1085891 (Zeile ohne Tag).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parse } from 'yaml'
import { leserAntwort } from './lib/anime2you-weiche.ts'
import type { AussageArt } from './lib/aussagen.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${ist === undefined ? '' : ` — gefunden: ${JSON.stringify(ist)}`}`)
}

type Reihe = [string, string, string]
const tabelle = (verlag: string, reihen: Reihe[], kopf: Reihe = ['Titel', 'Termin', 'Format']): string =>
  `<p>${verlag}:</p><table>${[kopf, ...reihen].map((r) => `<tr>${r.map((z) => `<td>${z}</td>`).join('')}</tr>`).join('')}</table>`
const REIHEN: Reihe[] = [
  ['Burst Angel (Komplettbox)', '25.03.', 'Blu-ray'],
  ['Infinite Stratos – Staffel 2 (Komplettbox)', '29.01.', 'Blu-ray'],
]
const KOPFTEXT = '<p>9. Dezember 2026 um 18:05 Uhr Von Vorname Nachname Neue Produkte, nachfolgend im Überblick: »Burst Angel« und »Infinite Stratos« am 29. Januar 2027 in Deutschland.</p>'
const ENDE = '<p>© Komitee</p><p>Artikel teilen</p><p>Netflix zeigt »Fremder Titel« ab 1. Mai mit deutscher Synchronisation</p>'
const artikel = (extra: { text?: string; tabellen?: string; titel?: string } = {}) => ({
  url: 'https://www.anime2you.de/news/900003/x/',
  titel: extra.titel ?? 'Zwei Blu-ray-Neuheiten vorbestellbar',
  veroeffentlicht: '2026-12-09',
  html: `<html><article>${KOPFTEXT}${extra.text ?? ''}${extra.tabellen ?? tabelle('KSM Anime', REIHEN)}${ENDE}</article></html>`,
})
const grund = (a: ReturnType<typeof artikel>, arten?: ReadonlySet<AussageArt>): string => {
  const e = leserAntwort(a, arten)
  return 'grund' in e ? e.grund : `LESER ${e.vorschlaege.length}`
}
const mitText = (text: string): string => grund(artikel({ text: `<p>${text}</p>` }))

console.log('\nNur Tabellen: der Leser antwortet')
const antwort = leserAntwort(artikel())
const v = 'vorschlaege' in antwort ? antwort.vorschlaege : []
pruefe('zwei Zeilen, zwei Vorschläge; Autorzeile, Newsticker hinter „Artikel teilen“ und „Deutschland“ stören nicht', v.length === 2, antwort)
pruefe('Name wie in der Tabelle (mit Staffel und Ausgabe), Tag mit ergänztem Jahr, Verlag, Sprache unklar', v[1]?.titel === 'Infinite Stratos – Staffel 2 (Komplettbox)' && v[1]?.datum === '2027-01-29' && v[1]?.anbieter === 'KSM Anime' && v[1]?.sprache === 'unklar' && v[1]?.art === 'disc' && v[1]?.plattform === 'disc', v[1])
const ohneVerlag = leserAntwort(artikel({ tabellen: tabelle('Jetzt vorbestellen', REIHEN) }))
pruefe('„Jetzt vorbestellen:“ ist kein Verlag', 'vorschlaege' in ohneVerlag && ohneVerlag.vorschlaege.every((x) => x.anbieter === null), ohneVerlag)
pruefe('Tabelle ohne Kopfzeile darüber: der fehlende Verlag allein ist kein Verlust', grund(artikel({ tabellen: tabelle('KSM Anime', REIHEN).replace('<p>KSM Anime:</p>', '') })) === 'LESER 2')
pruefe('ein Titel namens „Arte“ (auch ein Sender) besteht die Gegenprobe', grund(artikel({ tabellen: tabelle('polyband anime', [...REIHEN, ['Arte (Komplettbox)', '29.01.', 'Blu-ray']]) })) === 'LESER 3')

console.log('\nEtwas ist offen: Claude liest')
pruefe('Titel im Text, der in keiner Tabelle steht', mitText('Auch »The Apothecary Diaries« ist dabei.').includes('The Apothecary Diaries'))
pruefe('anderer Monat im Text (Wort)', mitText('Der Rest erscheint im Mai.').includes('Monat 5'))
pruefe('anderer Monat im Text (Zahl)', mitText('Der Rest erscheint am 21.05. im Handel.').includes('Monat 5'))
pruefe('ein Monat der Tabelle ist nicht offen', mitText('Alles kommt im März.') === 'LESER 2')
for (const satz of ['mit deutscher Fassung', 'neu synchronisiert', 'nur mit Untertiteln', 'alle 24 Episoden', 'weitere Folgen', 'im Stream', 'bei Netflix', 'bei Prime Video', 'bei Joyn', 'auf ProSieben', 'im Fernsehen', 'im TV', 'im Kino', 'verschoben auf später', 'abgesagt', 'zum Sonderpreis'])
  pruefe(`Wort im Text: „${satz}“`, mitText(`Außerdem ${satz} zu haben.`).startsWith('Text nennt'), mitText(`Außerdem ${satz} zu haben.`))
pruefe('Überschrift zählt mit', grund(artikel({ titel: 'Zwei Neuheiten und ein Kinostart' })).startsWith('Text nennt'))
pruefe('Zeile ohne sicheren Tag (18.06. im Dezember: Jahr unsicher)', grund(artikel({ tabellen: tabelle('KSM Anime', [...REIHEN, ['Oshi no Ko – Staffel 3 – Vol. 2', '18.06.', 'Blu-ray']]) })).includes('disc-jahr-unsicher'))
pruefe('Verschiebungsliste ist nicht scharf', grund(artikel({ tabellen: tabelle('KSM Anime', [['Eureka Seven (Komplettbox)', '28.01.', '25.02.'], ['Die letzte Blüte', '28.01.', '25.02.']], ['Titel', 'Alt', 'Neu']) })).includes('disc-verschoben'))
pruefe('Zeile, die die Gegenprobe nicht besteht (Zitat unter 20 Zeichen)', grund(artikel({ tabellen: tabelle('KSM Anime', [...REIHEN, ['Pet', '25.03.', 'DVD']]) })).includes('Gegenprobe'))
pruefe('kein Sammelartikel', grund(artikel({ tabellen: '' })) === 'kein Sammelartikel')
pruefe('Leser ausgeschaltet (keine scharfe Art)', grund(artikel(), new Set()) === 'Leser ausgeschaltet')

console.log('\n`--auswahl` und `--uebernehmen` als Prozess')
const wurzel = resolve(import.meta.dirname, '..')
const tsx = join(wurzel, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const tmp = mkdtempSync(join(tmpdir(), 'a2y-weiche-'))
function lauf(name: string, umgebung: Record<string, string>) {
  const ak = join(tmp, name)
  const ordner = join(tmp, `${name}-ordner`)
  mkdirSync(join(ak, 'data', 'proposals'), { recursive: true })
  const ausgabe = join(tmp, `${name}-ausgabe.txt`)
  const starte = (schritt: string) =>
    spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline', 'anime2you-extraktion.ts'), schritt, '--verzeichnis', ordner], {
      encoding: 'utf8',
      timeout: 60_000,
      env: { ...process.env, AK_ROOT: ak, LAUF_TOKEN: '', GITHUB_STEP_SUMMARY: '', GITHUB_OUTPUT: ausgabe, ANIME2YOU_LESER_SCHARF: '', ...umgebung, NODE_OPTIONS: `--import ${pathToFileURL(join(wurzel, 'tools/anime2you-weiche-mock.mjs')).href}` },
    })
  const a = starte('--auswahl')
  const auswahl = JSON.parse(readFileSync(join(ordner, 'auswahl.json'), 'utf8')) as { kandidaten: { id: string }[]; regel: { id: string }[] }
  return { a, auswahl, ausgabe: readFileSync(ausgabe, 'utf8'), ergebnis: (id: string) => existsSync(join(ordner, 'ergebnis', `${id}.json`)), uebernehme: () => starte('--uebernehmen'), bestand: () => JSON.parse(readFileSync(join(ak, 'data/proposals/anime2you-extraktion.json'), 'utf8')) }
}
try {
  const beide = lauf('beide', {})
  pruefe('Disc-Artikel an den Leser, Streaming-Artikel an Claude', beide.a.status === 0 && beide.auswahl.regel.map((k) => k.id).join() === '900001' && beide.auswahl.kandidaten.map((k) => k.id).join() === '900002', beide.a.stderr)
  pruefe('Ausgaben `anzahl=1` und `regel=1`; nur der Leser hat schon geantwortet', beide.ausgabe === 'anzahl=1\nregel=1\n' && beide.ergebnis('900001') && !beide.ergebnis('900002'), beide.ausgabe)
  const nur = lauf('nur', { A2Y_NUR_DISC: '1' })
  pruefe('nur Disc: `anzahl=0`, also startet kein Claude', nur.ausgabe === 'anzahl=0\nregel=1\n', nur.ausgabe)
  const u = nur.uebernehme()
  const b = nur.bestand() as { gelesen: Record<string, { vorschlaege: number; durch?: string }>; vorschlaege: { leser?: boolean; titel: string; datum: string }[] }
  pruefe('Übernahme ohne Claude: alle 17 Zeilen (keine Kappung bei 15), als Leser gekennzeichnet, gelesen „durch: regel“', u.status === 0 && b.vorschlaege.length === 17 && b.vorschlaege.every((x) => x.leser === true && x.datum === '2027-03-25') && b.gelesen['900001']?.durch === 'regel' && b.gelesen['900001']?.vorschlaege === 17, [u.stderr, b.gelesen, b.vorschlaege.length])
  const aus = lauf('aus', { ANIME2YOU_LESER_SCHARF: '0' })
  pruefe('Schalter 0: beide Artikel an Claude', aus.ausgabe === 'anzahl=2\nregel=0\n' && !aus.ergebnis('900001'), aus.ausgabe)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}

console.log('\nWorkflow')
const schritte = (parse(readFileSync(join(wurzel, '.github/workflows/claude-anime2you-extraktion.yml'), 'utf8')) as { jobs: { lesen: { steps: { name?: string; uses?: string; if?: string }[] } } }).jobs.lesen.steps
const claudeSchritt = schritte.filter((s) => s.uses?.startsWith('anthropics/claude-code-action'))
pruefe('Claude startet nur bei `anzahl`, nie wegen `regel`', claudeSchritt.length === 1 && claudeSchritt[0]!.if === "steps.auswahl.outputs.anzahl != '0'", claudeSchritt)
const uebrige = schritte.filter((s) => s.if?.includes('auswahl.outputs.anzahl') && !claudeSchritt.includes(s))
pruefe('jeder andere Schritt mit `anzahl` läuft auch bei `regel` (Übernehmen, App-Token, Einreichen …)', uebrige.length >= 6 && uebrige.every((s) => s.if!.includes("steps.auswahl.outputs.anzahl != '0' || steps.auswahl.outputs.regel != '0'")), uebrige.map((s) => [s.name, s.if]))
pruefe('… und steht neben `&&` nur in Klammern', uebrige.every((s) => !s.if!.includes('&&') || s.if!.includes("&& (steps.auswahl.outputs.anzahl")), uebrige.map((s) => s.if))

console.log(`\n${faelle - fehler}/${faelle} Zusicherungen erfüllt`)
if (fehler) process.exit(1)
