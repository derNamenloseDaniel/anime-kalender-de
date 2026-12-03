/** Zusicherungen für `ordneBloeckeZuStaffeln`: Zuordnung nach Position bei knapp abweichenden Folgenzahlen (Clannad, 02.12.2026). */
import { ordneBloeckeZuStaffeln, type AdnBlock } from './lib/adn.ts'
import type { Title } from '../shared/types.ts'

const verletzt: string[] = []
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt.push(name)
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}
const block = (n: number, ab = 1): AdnBlock =>
  ({ showId: 1, episodes: [], rhythm: 'batch', firstDate: '2025-01-01', lastDate: '2025-01-01', nummern: Array.from({ length: n }, (_, i) => ab + i) }) as AdnBlock
const staffel = (id: number, episodes: number): Title => ({ id, episodes }) as unknown as Title
const ids = (z: ReturnType<typeof ordneBloeckeZuStaffeln>) => z.map((x) => x.teile.map((t) => t.title.id).join('+') || '-').join(' | ')

console.log('\nADN-Zuordnung nach Position:')
{
  const z = ordneBloeckeZuStaffeln([block(24), block(25)], [staffel(1, 23), staffel(2, 24)])
  pruefe('Clannad 24/25 gegen 23/24: 1:1', ids(z) === '1 | 2', ids(z))
  pruefe('Clannad: beide unscharf', z.every((x) => x.unscharf === true))
  const s = ordneBloeckeZuStaffeln([block(42), block(26)], [staffel(1, 43), staffel(2, 26)])
  pruefe('Sailor-Moon-artig 42/26 gegen 43/26: 1:1', ids(s) === '1 | 2' && s[0].unscharf === true && s[1].unscharf === undefined, ids(s))
  const g = ordneBloeckeZuStaffeln([block(15)], [staffel(7, 13)])
  pruefe('Gunslinger-Girl 15 gegen 13: Staffel, unscharf', ids(g) === '7' && g[0].unscharf === true, ids(g))
}
console.log('\nADN-Zuordnung: Regression (Summensuche bleibt):')
{
  const sao = ordneBloeckeZuStaffeln([block(25), block(24), block(47)], [staffel(1, 25), staffel(2, 24), staffel(3, 12), staffel(4, 24), staffel(5, 12), staffel(6, 11)])
  pruefe('SAO 47 = 24+12+11', ids(sao) === '1 | 2 | 4+5+6', ids(sao))
  const d = ordneBloeckeZuStaffeln([block(11)], [staffel(1, 13), staffel(2, 11)])
  pruefe('Dorohedoro 11 gegen 13/11: exakte zweite Staffel', ids(d) === '2', ids(d))
  const t = ordneBloeckeZuStaffeln([block(26)], [staffel(1, 12)])
  pruefe('To Love-Ru Darkness 26 gegen 12: ohne Zuordnung', ids(t) === '-', ids(t))
  const u = ordneBloeckeZuStaffeln([block(12), block(12)], [staffel(1, 12), staffel(2, 12), staffel(3, 12)])
  pruefe('2 Blöcke / 3 Staffeln exakt: wie bisher', ids(u) === '1 | 2', ids(u))
  pruefe('ohne Staffeln keine Zuordnung', ordneBloeckeZuStaffeln([block(5)], []).every((x) => !x.teile.length))
}
if (verletzt.length) {
  console.error(`\n${verletzt.length} verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
