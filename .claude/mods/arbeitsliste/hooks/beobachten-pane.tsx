// Bereich „Beobachten“ direkt unter „Jetzt“: ein Knopf je Datei, ein Druck öffnet sie wie die ↗-Verweise.
import { loeseZiel } from './zaehlen'
import type { Beobachtung } from './beobachten'

export function beobachtenBereich(a: any, liste: Beobachtung[]) {
  const { Box, Button, kopf, istAuf, mehr, schnitt, oeffne } = a
  if (!liste.length) return null
  const s = schnitt(liste, 'beobachten')
  return (
    <Box flexDirection="column">
      {kopf('beobachten', 'Beobachten', liste.length)}
      {!istAuf('beobachten') ? null : s.sichtbar.map((b: Beobachtung) => (
        <Button key={`beobachten:${b.pfad}`} plain label={`  ↗ ${b.titel}`} onPress={() => void oeffne(loeseZiel(b.pfad)?.href ?? b.pfad)} />
      ))}
      {istAuf('beobachten') ? mehr('beobachten', s) : null}
    </Box>
  )
}
