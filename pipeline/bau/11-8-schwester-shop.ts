import { log, readJson } from '../lib/util.ts'
import type { Title } from '../../shared/types.ts'
import { type FreenetDatei, freenetUrteil, setzeFreenetSprache } from '../lib/freenet-sprache.ts'
import { kennzeichneFreenet, schwesterFehler } from '../lib/schwester-shop.ts'
import { telekomFehler } from '../lib/telekom-annahme.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'

/** Zuletzt in den Wegen (nach allen Urteilen der Schwester-Shops): freenet liest die Sprache zuerst aus dem Katalog (`data/freenet-sprache.json`, fehlt sie: kein Befund), den Rest bekommt „Deutsch laut Schwester-Shop", wo die Regel greift und kein Befund es sperrt. */
export function kennzeichneFreenetLautSchwester(titles: Map<number, Title>): void {
  const datei = readJson<FreenetDatei>('data/freenet-sprache.json', { items: {} })
  const eigene = setzeFreenetSprache(titles.values(), datei)
  if (eigene.de) log(`freenet-Filme: ${eigene.de} mit Deutsch aus dem Katalog belegt`)
  if (eigene.mehrfolgig.length) log(`freenet-Filme mit Befund, aber offen (mehr als eine Folge, Marker abgelöst): ${eigene.mehrfolgig.join(', ')}`)
  let gekennzeichnet = 0
  for (const t of titles.values()) gekennzeichnet += kennzeichneFreenet(t.watchLinks ?? [], (w) => freenetUrteil(w, datei))
  if (gekennzeichnet) log(`${gekennzeichnet} freenet-Wege als „Deutsch laut Schwester-Shop" gekennzeichnet`)
  brichAbBeiWiderspruch(schwesterFehler(titles.values(), (w) => freenetUrteil(w, datei)), 'freenet-Wege mit unzulässiger Schwester-Shop-Kennzeichnung — nichts geschrieben.')
  brichAbBeiWiderspruch(telekomFehler(titles.values()), 'Telekom-Wege mit unzulässiger Annahme-Kennzeichnung — nichts geschrieben.')
}
