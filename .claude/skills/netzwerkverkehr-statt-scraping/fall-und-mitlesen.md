# Der reale Fall und der Handgriff: mitlesen, was die Seite tut

*Teil des Skills `netzwerkverkehr-statt-scraping` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim ersten Blick auf eine fremde Seite.*

## Der reale Fall, an dem es hängt

Zehn Tage lang hat ein Projekt Crunchyrolls Serienseiten mit Playwright geladen, bis zu
zwanzig Sekunden auf gerenderte Elemente gewartet und Textmuster gelesen („Audio: Deutsch").
Daraus wurden: eine Trefferquote von 12 Prozent bei einer Adressform, 975 falsche Angaben,
mehrere Reparaturläufe, und zuletzt eine Hochrechnung von 216 Minuten für 560 Serien.

Daniel am 21.08.2026: „prüf ob du die infos direkt aus crunchy network traffic lesen kannst,
dann brauch man nicht auf seitenelemente warten."

Die Seite holt ihre Daten über `/content/v2/cms/…` als JSON. Ergebnis desselben Nachmittags:

| | HTML lesen | die Schnittstelle der Seite |
|---|---|---|
| Zeit je Abruf | 5 bis 23 Sekunden | **70 bis 200 Millisekunden** |
| Grundlage | Textmuster im gerenderten HTML | strukturiertes JSON |
| Genauigkeit | Staffelebene, geraten | **je Folge, belegt** |
| Übersetzungsabhängig | ja — die Zeile heißt je Sprache anders | nein |

Sein Urteil danach: „du hättest es direkt am anfang vor dem scraping vor tagen bereits
erkennen müssen."

## Der Handgriff: mitlesen, was die Seite tut

```js
import { chromium } from 'playwright'
const browser = await chromium.launch()
const page = await browser.newPage({ locale: 'de-DE' })

page.on('response', async (r) => {
  const typ = r.headers()['content-type'] ?? ''
  if (!typ.includes('json')) return
  console.log(r.status(), r.url().slice(0, 120))
})

await page.goto('https://beispiel.de/die/seite')
await page.waitForTimeout(6000)
await browser.close()
```

Was in der Liste steht, ist die Antwort. Fremde Adressen (Zustimmungsbanner, Analyse,
Werbung) fallen sofort auf; was übrig bleibt, gehört der Seite selbst.

**Danach den Inhalt ansehen**, nicht nur die Adresse: `await r.json()` im selben Handler.
Oft steckt die gesuchte Angabe in einem Feld, das die Anzeige gar nicht darstellt.

## In einer fremden Seite mitlesen: am Ergebnis ansetzen, nie am Aufruf

Gilt, sobald eine **Erweiterung** in einer Seite mitliest, die jemand anderem gehört — also
überall dort, wo `robots.txt` einen Direktabruf verbietet und der Mensch die Seite selbst
öffnet.

Der naheliegende Griff ist der falsche. Am 22.08.2026 haben zwei Anläufe Netflix lahmgelegt,
beide mit Fehlercode NSES-UHX, beide mitten in Daniels Sitzung:

1. **`window.fetch` und `XMLHttpRequest.prototype.open` ersetzen.** Netflix setzt beide danach
   selbst neu — die Hüllen waren weg. Harmlos, aber wirkungslos.
2. **Dieselben Stellen hinter einen Zugriffsschutz legen** (`defineProperty` mit Getter, damit
   sie nicht überschrieben werden können). Netflix liest beim eigenen Wrappen zuerst den
   bestehenden Wert, bekam durch den Getter die Hülle, und beide riefen einander auf.
   *Maximum call stack size exceeded*, die Seite lud nicht mehr.

Der dritte Anlauf trug, und der Unterschied ist die Regel:

> **Umhülle, was die Seite *liest*, nicht was sie *aufruft*.**

- `Response.prototype.json` — jede `fetch`-Antwort läuft hindurch
- `XMLHttpRequest.prototype.responseText` — der Getter, den jede XHR-Auswertung anfasst

Beide sind Eigenschaften, die eine Seite **liest** und nie ersetzt. Die native Funktion liegt in
einer Closure, niemand kann sie verdrängen, und niemand verwendet den eigenen Wert als
„Original" weiter — die Schleife aus Anlauf 2 kann nicht entstehen. Der Rückgabewert ist
unverändert der native, ein `clone()` ist unnötig: gelesen wird das fertige Objekt, nicht der
Datenstrom.

Drei Bedingungen, sonst wird auch dieser Weg gefährlich:

- **Jede eigene Zeile in `try`**, und der Rückgabewert kommt aus dem nativen Aufruf. Geht bei
  uns etwas schief, merkt die Seite nichts.
- **Auf eine Adresse filtern.** Netflix liest `responseText` hunderte Male; nur die eine
  Metadaten-Adresse wird ausgewertet.
- **Nichts verändern.** Wer den Wert anfasst, baut einen Fehler ein, den niemand mehr findet.

**Zwei Wege sind ausgeschlossen und brauchen keinen Versuch:** `PerformanceObserver` mit
`resource`-Einträgen liefert Adresse, Zeit und Größe — nie den Inhalt. `chrome.webRequest` gibt
es in Manifest v3 ohne Body-Zugriff; allein `chrome.debugger` käme dran und hängt ein
Debugger-Banner an den Browser.
