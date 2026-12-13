// Bereich „Berichte“ direkt unter „Jetzt“: ein Knopf je Datei, ein Druck öffnet sie wie die ↗-Verweise.
import { loeseZiel } from './zaehlen'
import type { Bericht } from './berichte'

export function berichteBereich(a: any, berichte: Bericht[]) {
  const { Box, Button, kopf, istAuf, mehr, schnitt, oeffne } = a
  if (!berichte.length) return null
  const s = schnitt(berichte, 'berichte')
  return (
    <Box flexDirection="column">
      {kopf('berichte', 'Berichte', berichte.length)}
      {!istAuf('berichte') ? null : s.sichtbar.map((b: Bericht) => (
        <Button key={`bericht:${b.pfad}`} plain label={`  ↗ ${b.titel}`} onPress={() => void oeffne(loeseZiel(b.pfad)?.href ?? b.pfad)} />
      ))}
      {istAuf('berichte') ? mehr('berichte', s) : null}
    </Box>
  )
}
