# Token, Grenze des Direktabrufs, vier Fallen

*Teil des Skills `netzwerkverkehr-statt-scraping` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn die Schnittstelle ein Token braucht oder der Direktabruf scheitert.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

**Was es einbringt, rechtfertigt den Aufwand.** Die Seite weiß Dinge, die im sichtbaren Text
nicht stehen: Netflix meldete zu „Sword Art Online" `[{seq:1, folgen:25, erste:1}, {seq:2,
folgen:24, erste:1}]` — und das `erste: 1` widerlegte die Annahme, der Anbieter zähle über die
Staffeln hinweg durch (bei „Jujutsu Kaisen" tut er es, bis 59). Ohne diese Auskunft wäre ein
Befund an die falsche Staffel geschrieben worden, und er hätte ausgesehen wie ein geprüfter.
Aus derselben Antwort folgte, dass Netflix zwei unserer vier Staffeln unter dieser Adresse gar
nicht führt.

**Und der Preis für einen Fehlversuch ist hoch.** Zweimal war die Seite unbenutzbar, während
jemand sie benutzen wollte. Wer hier baut, gibt vorher den Notausschalter mit — in
`chrome://extensions` ausschalten, dann läuft die Seite sofort wieder — und schreibt einen
Test, der **den Absturzfall** nachstellt: die Seite wrappt selbst, danach darf nichts
überlaufen. Ein Test, der nur „wir sehen die Antwort" prüft, hätte beide Anläufe bestanden.

## Braucht die Schnittstelle ein Token?

Meist ja, und meist gibt es die Seite selbst her. Mitlesen, wie sie es holt:

```js
page.on('request', (r) => {
  if (!/token|auth|session/i.test(r.url())) return
  console.log(r.method(), r.url())
  console.log(r.headers()['authorization'], '|', r.postData())
})
```

Bei Crunchyroll war es ein anonymer Zugang ohne Anmeldung:
`POST /auth/v1/token`, `authorization: Basic Y3Jfd2ViOg==` (das ist `cr_web:`),
`grant_type=client_id`. Antwort: ein Bearer-Token für die Content-Aufrufe.

## Die Grenze: Direktabruf scheitert oft, aus dem Browser heraus nicht

Ein `fetch` von außen bekommt bei Cloudflare-geschützten Seiten eine Bot-Sperre
(HTTP 403, `Just a moment…`). Der Weg bleibt dann der Browser — aber nur noch **einmal zum
Aufwärmen**:

```js
// Einmal eine Seite laden, Token mitnehmen …
let token = null
page.on('response', async (r) => {
  if (r.url().includes('/auth/v1/token') && r.status() === 200 && !token) {
    token = (await r.json().catch(() => null))?.access_token
  }
})
await page.goto('https://beispiel.de/irgendeine/seite')

// … danach nur noch JSON, im Browser-Kontext, mit dessen Cookies
const daten = await page.evaluate(
  async ([pfad, tok]) => {
    const r = await fetch(pfad, { headers: { authorization: `Bearer ${tok}` } })
    return r.ok ? await r.json() : { fehler: r.status }
  },
  ['/content/v2/…', token],
)
```

Gemessen: 1.310 ms Aufwärmen, danach 70 bis 208 ms je Abruf.

## Vier Fallen, alle real

**Ein Feldname ist keine Bedeutung.** Crunchyrolls `is_dubbed` steht auf `true`, sobald es
**irgendeine** Synchronfassung gibt — auch bei einer Folge, die nur englisch, italienisch und
spanisch vorliegt. Wer das Feld für „deutsch synchronisiert" hält, hält jede Folge dafür.
Maßgeblich war ein Eintrag `de-DE` in einer Liste `versions`. **Prüf jedes Feld an einem Fall,
dessen Antwort du unabhängig kennst.**

**Die Kennung im Pfad ist nicht immer die, die zählt.** Derselbe Endpunkt lieferte für die
Kennung der deutschen Fassung trotzdem die Daten der Originalfassung. Die deutsche war ein
eigenes Objekt unter eigener Kennung. Ein Datumsfeld sah dadurch plausibel aus und war um
sechs Wochen falsch — aufgefallen nur, weil Daniel den richtigen Termin kannte.

**Platzhalter sehen aus wie Daten.** `availability_starts: 9998-11-30` ist kein Datum,
sondern ein „nie". Ein Vergleich `datum > heute` hält das für einen künftigen Termin.

**Sammelabrufe sind oft möglich und werden übersehen.** `objects/<id1>,<id2>,<id3>` lieferte
alle drei auf einmal. Ohne diesen Griff wären aus 959 Serien über zehntausend Einzelaufrufe
geworden.
