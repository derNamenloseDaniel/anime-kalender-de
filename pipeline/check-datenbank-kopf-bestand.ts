/**
 * Bestandsteil von `check-datenbank-kopf.ts` (N-591): `datenbank-kopf.json` liegt im Bestand und ist der Anfang der Liste, die die Seite aus Kachel-Datei, Cartoons,
 * Kern und Releases zusammensetzt — roh und nach der Übersetzung in eigene Kennungen. Liest `public/data` und gehört deshalb in `check:bestand`, nicht in
 * `check:logic`. Fehlt die Datei in `public/data`, steht sie nicht in `dist/data`, `meta.json` trägt keine Kennung für sie, und die Datenbank startet langsam
 * (PR 7166 hatte dasselbe mit der Kachel-Datei). Die Einheitenprüfungen ohne Dateizugriff: `check-datenbank-kopf.ts`.
 */
import { existsSync, readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { DB_KOPF_DATEI, DB_SEITE, kopfSeite, pruefeDatenbankKopf, type DatenbankKopf } from '../shared/datenbank-kopf.ts'
import { DB_KACHEL_DATEI } from '../shared/datenbank-kacheln.ts'
import { fuelleAuf, type DuenneListe } from '../shared/titel-rest.ts'
import { vorgabeListe } from '../web/src/lib/datenbank-vorgabe.ts'
import { ladeAkVon, uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { liesWestliche } from './bau/westliche.ts'
import { addDays } from '../shared/time.ts'
import { bestandGleichstand } from '../tools/bestand-gleichstand.mjs'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const lies = <T>(name: string): T => JSON.parse(readFileSync(`public/data/${name}`, 'utf8')) as T
const name = `${DB_KOPF_DATEI}.json`

if (!existsSync(`public/data/${name}`)) pruefe(`public/data/${name} ist da (Bau: schreibeDatenbankKopf, npm run data:build)`, false)
else {
  /* Zuerst die Ursache (N-710): Kopfdatei und meta.json aus verschiedenen Bauten, etwa auf `zug` vor dem Nachzug von main; die Inhaltsfehler darunter sind dann Folgen. */
  const urteil = bestandGleichstand('.')
  pruefe(urteil ? urteil.text : 'Bestand: Kopfdatei und meta.json stammen aus demselben Bau', urteil === null)
  const kopf = lies<DatenbankKopf>(name)
  const [roh, cartoons, kern, releases] = [lies<DuenneListe>(`${DB_KACHEL_DATEI}.json`), liesWestliche(), lies<Title[]>('titles-core.json'), lies<Release[]>('releases.json')]
  const kacheln = fuelleAuf(roh, kern) ?? []
  /* Mit dem Tag des Baus gerechnet, nicht mit heute: Die Datei darf einen Tag alt sein, solange die Dateien daneben von demselben Bau stammen. */
  const { liste, gesamt } = vorgabeListe(kacheln, cartoons, kern, releases, kopf.stand)
  /* Übergang (25.12.2026): Dateien aus Bauten davor tragen den Folgetag nicht und gelten nur am Bautag. Der Bau selbst verlangt ihn (`13-14-1-datenbank-kopf.ts`). */
  const morgen = kopf.morgen && vorgabeListe(kacheln, cartoons, kern, releases, addDays(kopf.stand, 1))
  const fehler = pruefeDatenbankKopf(kopf, liste, releases, gesamt, kopf.stand, morgen)
  pruefe(`Bestand: ${name} ist der Anfang der Liste aus Kachel-Datei, Cartoons, Kern und Releases (Titel, Reihenfolge, Inhalt, Releases, Zahlen)`, fehler.length === 0, fehler.slice(0, 3))
  pruefe(`Bestand: ${name} trägt eine volle erste Seite (${DB_SEITE} Karten) und die Zahlen der ganzen Liste`, kopfSeite(kopf, kopf.stand).titles.length === DB_SEITE && kopf.gesamt.ergebnisse > DB_SEITE, [kopf.titles.length, kopf.gesamt])
  pruefe(`Bestand: die Kopfdatei ist klein genug für den ersten Blick (höchstens 300 KB roh)`, readFileSync(`public/data/${name}`).length <= 300 * 1024)

  const { akVon } = ladeAkVon('data/kennungen.json')
  const aus = uebersetzeDatei(name, kopf, akVon) as DatenbankKopf
  const ausListe = uebersetzeDatei(`${DB_KACHEL_DATEI}.json`, kacheln, akVon) as Title[] /* aufgefüllt: eine volle Liste */
  const sollIds = new Set(ausListe.map((t) => t.id))
  pruefe('Bestand: nach der Übersetzung in eigene Kennungen tragen Titel und Releases die Kennungen der Kachel-Datei', aus.titles.every((t) => t.westlich || sollIds.has(t.id)) && aus.releases.every((r) => aus.titles.some((t) => t.id === r.titleId)), aus.titles.slice(0, 2).map((t) => t.id))
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) zur Kopfdatei am Bestand verletzt.` : '\nKopfdatei der Datenbank (Bestand): alle Zusicherungen halten.')
console.log(`VERSTÖSSE: ${verletzt}`)
process.exit(verletzt ? 1 : 0)
