import { log, readJson } from '../lib/util.ts'
import type { Title } from '../../shared/types.ts'
import { type FreenetDatei, setzeFreenetSprache } from '../lib/freenet-sprache.ts'
import { kennzeichneFreenet, schwesterFehler } from '../lib/schwester-shop.ts'
import { telekomFehler } from '../lib/telekom-annahme.ts'
import { brichAbBeiWiderspruch } from '../lib/bau-widerspruch.ts'

/** Zuletzt in den Wegen (nach allen Urteilen der Schwester-Shops): freenet liest die Sprache zuerst aus dem eigenen Katalog, den Rest bekommt „Deutsch laut Schwester-Shop", wo die Regel greift. */
export function kennzeichneFreenetLautSchwester(titles: Map<number, Title>): void {
  const eigene = setzeFreenetSprache(titles.values(), readJson<FreenetDatei>('data/freenet-sprache.json', { items: {} }))
  if (eigene.de || eigene.ohneDeutsch) log(`freenet-Filme: ${eigene.de} mit Deutsch, ${eigene.ohneDeutsch} ohne Deutsch aus dem Katalog belegt`)
  if (eigene.mehrfolgig) log(`freenet-Filme mit Befund, aber offen: ${eigene.mehrfolgig} an Titeln mit mehr als einer Folge`)
  let gekennzeichnet = 0
  for (const t of titles.values()) gekennzeichnet += kennzeichneFreenet(t.watchLinks ?? [])
  if (gekennzeichnet) log(`${gekennzeichnet} freenet-Wege als „Deutsch laut Schwester-Shop" gekennzeichnet`)
  brichAbBeiWiderspruch(schwesterFehler(titles.values()), 'freenet-Wege mit unzulässiger Schwester-Shop-Kennzeichnung — nichts geschrieben.')
  brichAbBeiWiderspruch(telekomFehler(titles.values()), 'Telekom-Wege mit unzulässiger Annahme-Kennzeichnung — nichts geschrieben.')
}
