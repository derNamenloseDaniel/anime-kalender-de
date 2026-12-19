/**
 * Zusicherung: `regionNurInFolgen` (`pipeline/lib/region-umfang.ts`) trennt „Regionssatz nur in einzelnen Folgenkacheln“
 * von „Regionssatz auf der Seite selbst“ — und sagt im Zweifel „ganze Seite“ (N-759, Mahouka 112300, B0CH5BXKFX).
 *
 * Soll-Literale aus dem echten Auszug `extension/zexal-hydration.fixture.json` (Seite B0GV8N71SL, ZEXAL Staffel 2):
 * 24 Treffer des Satzes in 12 Folgenkacheln (je Kachel `string` und `primaryLabel`), 12 weitere Folgenkacheln und die
 * Seite selbst tragen `EXPAND_CARD_OPTION`. Die Abwandlungen unten ändern genau eine Eigenschaft.
 *
 * Aufruf: tsx pipeline/check-region-umfang.ts
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { regionNurInFolgen, seitenKennung } from './lib/region-umfang.ts'

const echt = readFileSync(resolve(import.meta.dirname, '../extension/zexal-hydration.fixture.json'), 'utf8')
const SATZ = 'In deiner Region nicht mehr auf Prime Video verfügbar'
const SEITE = 'B0GV8N71SL'

const fehler: string[] = []
const pruefe = (name: string, ist: unknown, soll: unknown) => {
  if (ist !== soll) fehler.push(`${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

pruefe('Auszug: 24 Fundstellen des Satzes', echt.split(SATZ).length - 1, 24)
pruefe('echter Auszug, Seite B0GV8N71SL: nur Folgen', regionNurInFolgen(echt, SEITE), true)
pruefe('maskierte Anführungszeichen (Skript im HTML): nur Folgen', regionNurInFolgen(echt.replaceAll('"', '\\"'), SEITE), true)
pruefe('Seite ist selbst eine gesperrte Kachel (B01EKIX13U): ganze Seite', regionNurInFolgen(echt, 'B01EKIX13U'), false)
pruefe('Seite unbekannt: ganze Seite', regionNurInFolgen(echt, undefined), false)
pruefe('Satz nur im Fließtext: ganze Seite', regionNurInFolgen(`<title>x | Prime Video</title> ${SATZ}`, SEITE), false)
pruefe('ohne Satz: nichts zu unterscheiden', regionNurInFolgen(echt.replaceAll(SATZ, 'Verfügbar'), SEITE), false)
pruefe('Satz zusätzlich im Fließtext hinter dem Auszug: ganze Seite', regionNurInFolgen(`${echt} ${SATZ}`, SEITE), false)
/* Der Satz steht kurz hinter der Aktionsliste der ersten gesperrten Kachel (hinter ihrem `secondaryActions`), aber in keiner Kachel. */
const ende = echt.indexOf('"secondaryActions"', echt.indexOf('"B01EKIX13U":{"primaryActions"'))
pruefe('Satz hinter der Aktionsliste einer Kachel: ganze Seite', regionNurInFolgen(`${echt.slice(0, ende)}"secondaryActions" ${SATZ} ${echt.slice(ende + 18)}`, 'B0GV8N71SL'), false)
const ersteAktion = echt.indexOf('"actionType":"EXPAND_CARD_OPTION"') + 1
pruefe(
  'nur die Seite selbst ohne Meldung, alle Folgen gesperrt: ganze Seite',
  regionNurInFolgen(echt.slice(0, ersteAktion) + echt.slice(ersteAktion).replaceAll('"actionType":"EXPAND_CARD_OPTION"', '"actionType":"MESSAGE"'), SEITE),
  false,
)
pruefe(
  'Satz weit hinter dem Beginn der letzten Kachel: ganze Seite',
  regionNurInFolgen(`${echt} "B01EKIX13U":{"primaryActions":[{"actionType":"MESSAGE" ${' '.repeat(3000)} ${SATZ}`, SEITE),
  false,
)
pruefe(
  'alle Kacheln gesperrt (keine Folge läuft): ganze Seite',
  regionNurInFolgen(echt.replaceAll('"actionType":"EXPAND_CARD_OPTION"', '"actionType":"MESSAGE"'), SEITE),
  false,
)
pruefe(
  'Satz in einer Kachel anderer Art (nicht MESSAGE): ganze Seite',
  regionNurInFolgen(echt.replaceAll('"actionType":"MESSAGE"', '"actionType":"EXPAND_CARD_OPTION"'), SEITE),
  false,
)

pruefe('Kennung aus /dp/', seitenKennung('https://www.amazon.de/dp/B0CH5BXKFX'), 'B0CH5BXKFX')
pruefe('Kennung aus /gp/video/detail/', seitenKennung('https://www.amazon.de/gp/video/detail/B0CH5BXKFX?ref_=x'), 'B0CH5BXKFX')
pruefe('keine Amazon-Adresse: keine Kennung', seitenKennung('https://www.netflix.com/title/80001305'), undefined)

if (fehler.length) {
  console.error(`check-region-umfang: ${fehler.length} Verstöße\n${fehler.map((f) => `  ✖ ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('check-region-umfang: 16 Zusicherungen grün')
