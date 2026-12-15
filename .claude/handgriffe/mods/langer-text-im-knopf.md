# Langer Text in einem Mod-Knopf

## Wann
Ein Eintrag im Ziele-Kasten oder einem anderen Mod-Bereich endet mit „…“, oder ein neuer Knopf soll mehr als ein paar Wörter zeigen.

## Vorher
`claude --version` muss dieselbe Version wie die App melden (Typdatei unter `bundled-skills/<version>/`). Sonst zuerst `schtasks //run //tn "\Claude-Updates"` und warten. Ältere CLIs lehnen Karten-Knöpfe im `plugin test` ab („holds strings and Text, not <Box>“).

## Befehle
Knopf als Karte bauen: `<Button key="…" label="kurzer Name" onPress={…}><Box flexDirection="column"><Text wrap="wrap">{langer Text}</Text></Box></Button>`.
```bash
claude plugin validate .claude/mods/<mod> && claude plugin test .claude/mods/<mod>
```

## Erwartet
Text bricht in der Desktop-App um, kein „…“. `label` benennt nur das Bedienelement.

## Fallen
- Ein langer Text als `label` wird einzeilig gezeichnet und gekürzt (Desktop-App 2.1.345).
- Der Fix gilt erst mit Screenshot der Leiste als erledigt, nicht mit grünem Test.
- Kennzahl und Zusatzzeilen als eigene `Text wrap="wrap"`-Zeile, nicht ans Label hängen.

## Belegt
14.12.2026 (Ziele-Kasten, Zweig fix/ziele-umbruch).
