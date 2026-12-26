import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { auslieferbarePatchnotes, PATCH_THEMEN, pruefePatchnotes } from '../shared/patchnotes.ts'
import { pruefeVorrat } from './lib/patchnotes-vorrat.ts'
import { eintragsText } from './lib/patchnotes-titel-pr.ts'
import { PatchTagBlock } from '../web/src/components/patchnotes-teile.tsx'
import { anzahlZeilen, tageVon } from '../web/src/lib/patchnotes-tage.ts'

/**
 * Kleine Berichtigungen tragen ein `thema`, der Dialog bündelt sie je Tag (26.12.2026: 34 Einträge an einem Tag, zwölf davon über Links).
 * Zusagen: Form der Datei, der Satz kommt aus dem Thema, eine Zeile je Tag und Thema am Ende des Tages, höchstens drei Namen.
 */
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

/* Form der Datei */
const links = { kategorie: 'bugfix', thema: 'links', titel: ['Dan Da Dan'] }
gleich('Form: Thema mit Titeln, ohne Titel und zweimal dasselbe Thema sind in Ordnung', pruefePatchnotes([links, { kategorie: 'bugfix', thema: 'links' }, links]), [])
const meldung = (e: Record<string, unknown>): string => pruefePatchnotes([e]).join(' / ')
for (const [name, eintrag, teil] of [
  ['unbekanntes Thema', { ...links, thema: 'bilder' }, 'thema „bilder“ ungültig'],
  ['Thema aus dem Prototyp', { ...links, thema: 'toString' }, 'thema „toString“ ungültig'],
  ['Thema als Neuerung', { ...links, kategorie: 'feature' }, 'nur bei kategorie bugfix'],
  ['eigener Text neben dem Thema', { ...links, text: 'Links' }, 'text entfällt'],
  ['Untertitel neben dem Thema', { ...links, untertitel: 'Etwa so' }, 'untertitel entfällt'],
  ['Highlight neben dem Thema', { ...links, highlight: true }, 'highlight entfällt'],
  ['Link neben dem Thema', { ...links, link: '#/news' }, 'link entfällt'],
  ['vier Titel', { ...links, titel: ['A', 'B', 'C', 'D'] }, 'Liste mit 1 bis 3'],
  ['leere Titelliste', { ...links, titel: [] }, 'Liste mit 1 bis 3'],
  ['leerer Titel', { ...links, titel: [' '] }, 'Liste mit 1 bis 3'],
  ['Titel als Text', { ...links, titel: 'Dan Da Dan' }, 'Liste mit 1 bis 3'],
  ['Titel ohne Thema', { kategorie: 'bugfix', text: 'Neu', titel: ['A'] }, 'titel nur zusammen mit thema'],
  ['Eintrag ohne Text und ohne Thema', { kategorie: 'bugfix' }, 'text fehlt'],
  ['Untertitel mit Satzpunkt', { kategorie: 'bugfix', text: 'Neu', untertitel: 'Das gilt auch hier.' }, 'endet mit Punkt'],
  ['Untertitel mit zweitem Thema', { kategorie: 'bugfix', text: 'Neu', untertitel: 'Dazu: neue Farben' }, 'zweites Thema'],
  ['leerer Untertitel', { kategorie: 'bugfix', text: 'Neu', untertitel: ' ' }, 'untertitel ist leer'],
] as [string, Record<string, unknown>, string][]) pruefe(`Form (Gegenprobe): ${name} wird gemeldet`, meldung(eintrag).includes(teil), meldung(eintrag))
gleich('Form: ein Datum am Ende des Untertitels ist kein Satzpunkt', meldung({ kategorie: 'bugfix', text: 'Neu', untertitel: 'Weiter am 29.11.' }), '')
gleich('Vorrat: ein Eintrag mit Thema gilt nicht als Doppel eines anderen mit Thema', pruefeVorrat([{ name: 'a', eintrag: { ...links, wartetAuf: 'Bau', seit: '2026-12-26' } }], [{ name: 'b', eintrag: links }]), [])
gleich('Titelprüfung liest die Beispiele mit', eintragsText('data/patchnotes/a.yaml', "kategorie: bugfix\nthema: links\ntitel: ['A', 'B']\n").text, ' |  | A | B')

/* Auslieferung und Bündelung: zwei Tage, zwei Themen, dazwischen normale Zeilen */
const roh = [
  { datum: '2026-12-26', kategorie: 'bugfix', thema: 'links', titel: ['A', 'B'] },
  { datum: '2026-12-26', kategorie: 'bugfix', thema: 'folgen', titel: ['Z'] },
  { datum: '2026-12-26', kategorie: 'bugfix', text: 'Eigene Zeile' },
  { datum: '2026-12-26', kategorie: 'bugfix', thema: 'links', titel: ['B', 'C', 'D'] },
  { datum: '2026-12-26', kategorie: 'feature', text: 'Neuer Knopf' },
  { datum: '2026-12-25', kategorie: 'bugfix', thema: 'links' },
]
const liste = auslieferbarePatchnotes(roh)
gleich('Auslieferung: der Satz kommt aus dem Thema', liste.find((n) => n.thema === 'folgen')?.text, PATCH_THEMEN.folgen)
const tage = tageVon(liste, 'alles')
gleich('Bündelung: je Tag und Thema eine Zeile, am Ende des Tages', tage[0]?.zeilen.map((n) => n.text), ['Neuer Knopf', 'Eigene Zeile', PATCH_THEMEN.links, PATCH_THEMEN.folgen])
gleich('Bündelung: Namen ohne Doppel, höchstens drei, dann „u. a.“', tage[0]?.zeilen[2]?.untertitel, 'u. a. A, B, C')
gleich('Bündelung: passen alle Namen, fehlt „u. a.“', tage[0]?.zeilen[3]?.untertitel, 'Z')
gleich('Bündelung: der andere Tag bleibt eigen, ohne Namen kein Untertitel', tage[1]?.zeilen.map((n) => [n.text, n.untertitel ?? null]), [[PATCH_THEMEN.links, null]])
const ohneNamen = tageVon(auslieferbarePatchnotes([roh[0]!, { ...roh[5]!, datum: '2026-12-26' }]), 'alles')
gleich('Bündelung: nennt ein Eintrag keine Namen, steht „u. a.“ davor', ohneNamen[0]?.zeilen[0]?.untertitel, 'u. a. A, B')
gleich('Zähler: gezählt werden gezeigte Zeilen, nicht Einträge', [anzahlZeilen(tage), anzahlZeilen(tageVon(liste, 'feature')), anzahlZeilen(tageVon(liste, 'bugfix'))], [5, 1, 4])
const html = renderToStaticMarkup(createElement(PatchTagBlock, { tag: tage[0]!, index: 0, heute: '2026-12-26', gestern: '2026-12-25', schliessen: () => undefined }))
gleich('Dialog: nur Sammelzeilen tragen die Klasse', [html.split('pn-zeile sammel').length - 1, html.split('"pn-zeile"').length - 1], [2, 2])

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
