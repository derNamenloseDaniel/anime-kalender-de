// Bereichskopf mit Klapp-Schalter und Kasten „Ziele“ (Daniel, 16.10.2026; Farbkugeln seit 20.11.2026).
// Klappzustand: Kennungen `bereich:<id>` in der Liste `aufgeklappt`, gelesen als Abweichung vom Standard.
import { kugelFarbe, meilensteinText, naechsteAufgabe } from './ziele-ordner'
import type { ZielPlan } from './ziele-ordner'

// Standard: alles zu, nur „Jetzt“, „Beobachten“, „Berichte“ und „Kalender heute“ offen; ein Eintrag in der Liste kehrt den Standard um.
const STANDARD_OFFEN = ['jetzt', 'beobachten', 'berichte', 'kalender']

export const bereichsKennung = (id: string): string => `bereich:${id}`

export function bereichOffen(id: string, geschaltet: string[]): boolean {
  return STANDARD_OFFEN.includes(id) !== geschaltet.includes(bereichsKennung(id))
}

// Kopfzeile eines Bereichs: ein Knopf, dessen Label Titel und Anzahl trägt (auch eingeklappt).
// Button nimmt nur ein Label, keine Textstile im Inneren: Hervorhebung nur über dimColor.
export function bereichsKopf(ui: any, id: string, offen: boolean, onPress: () => void, titel: string, zahl?: number, gedimmt = false) {
  const { Button } = ui
  const label = `${offen ? '▾' : '▸'} ${titel}${zahl === undefined ? '' : ` ${zahl}`}`
  return <Button key={bereichsKennung(id)} plain dimColor={gedimmt} onPress={onPress} label={label} />
}

// Je Ziel: „● Name  M<n>“ (zuletzt erreichter Meilenstein; Name öffnet plan.md), darunter immer „TT.MM. HH:MM Kurzthema“
// des letzten Merges (Daniel 20.12.2026), „aktiv: …“ nur bei aktiver Arbeit
// (Daniel, 13.12.2026), dann „↳ Aufgabe“ (öffnet ihre .md).
// Langer Text nie als Button-`label`: die Desktop-App zeichnet ein Label einzeilig und kürzt mit „…“
// (Daniel, 14.12.2026). Deshalb Button nur mit Text-Kindern (eine Box im Button verweigert die Test-Engine,
// CI 15.12.2026) und `Text wrap="wrap"`, der Button selbst in einer schrumpfbaren Box.
function zielZeilen(ui: any, z: ZielPlan, oeffne: (pfad: string) => void) {
  const { Box, Button, Text } = ui
  const farbe = kugelFarbe(z)
  const a = naechsteAufgabe(z)
  const datei = a?.datei
  return (
    <Box flexDirection="column" key={`ziel-${z.name}`}>
      <Box flexDirection="row">
        <Box flexShrink={0}>
          <Text color={farbe ?? undefined} dimColor={!farbe}>
            ●
          </Text>
        </Box>
        <Box flexGrow={1} flexShrink={1}>
          <Button key={`ziel:${z.name}`} plain label={z.name} onPress={() => oeffne(z.plan)}>
            <Text wrap="wrap">
              {` ${z.name}`}
              <Text dimColor>{`  ${meilensteinText(z)}`}</Text>
            </Text>
          </Button>
        </Box>
      </Box>
      <Text dimColor wrap="wrap">{`  ${z.zuletzt ?? '—'}`}</Text>
      {z.aktiv ? <Text color="success" wrap="wrap">{`  aktiv: ${z.aktiv.datum} ${z.aktiv.thema}`}</Text> : null}
      {a ? (
        <Button key={`aufgabe:${z.name}`} plain dimColor={!datei} label={`↳ ${a.titel}`} onPress={() => datei && oeffne(datei)}>
          <Text dimColor={!datei} wrap="wrap">{`↳ ${a.titel}`}</Text>
        </Button>
      ) : null}
    </Box>
  )
}

// Kasten mit Rahmen ganz oben; ohne Ziele kein Kasten.
export function zieleKasten(ui: any, ziele: ZielPlan[], oeffne: (pfad: string) => void) {
  const { Box, Text } = ui
  if (!ziele.length) return null
  return (
    <Box key="ziele" flexDirection="column" borderStyle="round" borderColor="warning" paddingX={1}>
      <Text bold color="warning">
        Ziele
      </Text>
      {ziele.map(z => zielZeilen(ui, z, oeffne))}
    </Box>
  )
}
