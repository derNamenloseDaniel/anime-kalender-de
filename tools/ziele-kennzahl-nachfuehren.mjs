/**
 * Trägt die Wochenmessung in die Kennzahl-Zeile eines Zielplans ein (lokal bei der Hauptsitzung; der Plan liegt nicht im Repo).
 *
 *   node tools/ziele-kennzahl-nachfuehren.mjs <plan.md> <wochen-pruefer.json>
 *
 * Die Zeile „**Kennzahl:** <Wert> — <Beschreibung, KW …; KW a x %, KW b y %; Rest>“ behält ihre Form: ersetzt werden der Wert („<letzte KW> % → 80 %“) und
 * die Wochen der Beschreibung (letzte KW, davor die zwei Vorwochen); der Rest hinter dem zweiten „;“ bleibt. Fehlt die Zeile, gibt es keine Messung
 * oder passt die Form nicht: Meldung, Exit 1, nichts wird geschrieben.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MARKE = '**Kennzahl:**'
const ZIEL = '80 %'

const prozent = (x) => (x === null || x === undefined ? '–' : `${String(x).replace('.', ',')} %`)
const tagMonat = (tag) => `${tag.slice(8, 10)}.${tag.slice(5, 7)}.`
const kwNummer = (e) => `KW ${Number(e.kw.slice(-2))}`

/** Neuer Text des Plans; wirft einen Fehler mit Meldung, wenn Zeile oder Messung fehlen oder die Form nicht passt. */
export function fuehreNach(planText, liste) {
  if (liste.length === 0) throw new Error('keine Messung in der Wochen-Datei')
  const zeilen = planText.split('\n')
  const i = zeilen.findIndex((z) => z.startsWith(MARKE))
  if (i < 0) throw new Error(`keine Zeile, die mit „${MARKE}“ beginnt`)
  const rest = zeilen[i].slice(MARKE.length)
  const trenner = rest.indexOf(' — ')
  if (trenner < 0) throw new Error('Kennzahl-Zeile ohne „ — “ zwischen Wert und Beschreibung')
  const teile = rest.slice(trenner + 3).split(';')
  const kopf = /^(.*?), KW /.exec(teile[0])
  if (teile.length < 3 || !kopf) throw new Error('Beschreibung der Kennzahl-Zeile passt nicht zu „<Name>, KW …; KW … ; Rest“')
  const sortiert = [...liste].sort((a, b) => a.kw.localeCompare(b.kw))
  const letzte = sortiert[sortiert.length - 1]
  const davor = sortiert.slice(-3, -1).map((e) => `${kwNummer(e)} ${prozent(e.runde1Prozent)}`)
  teile[0] = `${kopf[1]}, ${kwNummer(letzte)} (${tagMonat(letzte.von)}–${tagMonat(letzte.bis)})`
  teile[1] = davor.length > 0 ? ` ${davor.join(', ')}` : ''
  const beschreibung = teile.filter((t, k) => k !== 1 || t !== '').join(';')
  zeilen[i] = `${MARKE} ${prozent(letzte.runde1Prozent)} → ${ZIEL} — ${beschreibung}`
  return zeilen.join('\n')
}

function main([planPfad, listePfad]) {
  if (!planPfad || !listePfad) {
    console.error('Aufruf: node tools/ziele-kennzahl-nachfuehren.mjs <plan.md> <wochen-pruefer.json>')
    process.exit(2)
  }
  try {
    const neu = fuehreNach(readFileSync(planPfad, 'utf8'), JSON.parse(readFileSync(listePfad, 'utf8')))
    writeFileSync(planPfad, neu)
    console.log(`Kennzahl-Zeile in ${planPfad} nachgeführt.`)
  } catch (fehler) {
    console.error(`✖ ${planPfad}: ${fehler.message}. Nichts geschrieben.`)
    process.exit(1)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2))
