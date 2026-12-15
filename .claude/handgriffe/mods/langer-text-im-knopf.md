# Langer Text in einem Mod-Knopf

## Wann
Ein Eintrag im Ziele-Kasten oder einem anderen Mod-Bereich endet mit „…“, oder ein neuer Knopf soll mehr als ein paar Wörter zeigen.

## Befehle
Den Knopf in eine schrumpfbare Box setzen, den Text als Kind: `<Box flexGrow={1} flexShrink={1}><Button key="…" plain label="kurzer Name" onPress={…}><Text wrap="wrap">{langer Text}</Text></Button></Box>`.
```bash
claude plugin validate .claude/mods/<mod> && claude plugin test .claude/mods/<mod>
```

## Erwartet
Text bricht in der Desktop-App um, kein „…“. `label` benennt nur das Bedienelement.

## Fallen
- Keine `<Box>` im Button: die Typen erlauben sie als „Karte“, die Test-Engine im CI lehnt sie ab („holds strings and Text, not <Box>“, 15.12.2026). Strings und `Text` gehen immer.
- Ein langer Text als `label` wird einzeilig gezeichnet und gekürzt (Desktop-App 2.1.345).
- Der Fix gilt erst mit Screenshot der Leiste als erledigt, nicht mit grünem Test.
- Kennzahl und Zusatzzeilen als eigenes `Text` im selben `Text`, nicht ans Label hängen.

## Belegt
14.12.2026 (Ziele-Kasten, Zweig fix/ziele-umbruch); Box-Verbot 15.12.2026 (CI-Lauf 49519240952).
