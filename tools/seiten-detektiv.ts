/**
 * Seiten-Detektiv (21.12.2026): rechnet jede abgeleitete Anzeige der Seite mit den Funktionen der Oberfläche und hält zwei Anzeigen derselben Tatsache
 * gegeneinander (`tools/daten-detektiv/regeln-seite*.ts`, DD-27 bis DD-61, DD-63 bis DD-65). Liest `public/data` und `data/`, schreibt nur die Ergebnisdatei.
 * Funde, die `data/detektiv-bekannt.json` entscheidet (`SEITEN_MIT_ENTSCHEID`), zählen bis zum Ablauf nicht mit.
 * Endet mit Exit 0, auch bei Funden: Funde sind Meldungen (`tools/seiten-detektiv-melden.mjs`), kein Rot; nur ein Absturz macht den Lauf rot.
 *
 *   npx tsx tools/seiten-detektiv.ts [--aus seiten-detektiv.json] [--heute 2026-12-21] [--skripte seiten-skripte.json]
 *
 * Wirkung, Fundzahlen und neue Invarianten: docs/wissen/daten-detektiv/seiten-detektiv.md.
 */
import { writeFileSync } from 'node:fs'
import { todayIso } from '../shared/time.ts'
import { ladeSeitenBestand } from './daten-detektiv/seite-hilfen.ts'
import { ladeLiveSkripte } from './daten-detektiv/regeln-seite-skripte.ts'
import { MESSUNG, regelnSeite } from './daten-detektiv/seiten-liste.ts'
import { ladeBekannt, ohneEntschiedene } from './daten-detektiv/wache.ts'

function argument(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

const heute = argument('--heute') ?? todayIso()
const b = { ...ladeSeitenBestand(heute), liveSkripte: ladeLiveSkripte(argument('--skripte')) }
const regeln = ohneEntschiedene(regelnSeite(b), ladeBekannt(), heute)
const ergebnis = {
  stand: new Date().toISOString(),
  heute,
  datensatz: b.meta.generatedAt,
  regeln: regeln.map((r) => ({ id: r.id, name: r.name, folge: r.folge, geprueft: r.geprueft, messung: MESSUNG.has(r.id), anzahl: r.treffer.length, hinweis: r.hinweis, entschieden: r.entschieden, treffer: r.treffer })),
}
writeFileSync(argument('--aus') ?? 'seiten-detektiv.json', JSON.stringify(ergebnis, null, 1))
for (const r of ergebnis.regeln) console.log(`${r.id} ${r.name}: ${r.anzahl} / ${r.geprueft}${r.messung ? ' (Messung)' : ''}${r.hinweis ? ` – ${r.hinweis}` : ''}${r.entschieden ? ` (${r.entschieden} entschieden)` : ''}`)
