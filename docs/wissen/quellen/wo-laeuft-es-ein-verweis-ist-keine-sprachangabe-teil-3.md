<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 3 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
  **Was dabei trug:** Ein in Deutschland geholtes anonymes Token liefert auch vom US-Runner
  den deutschen Katalog (`content/v2/cms/series/<id>/seasons`, Fairy Tail: DE-Token „DE",
  US-Token „–"). Die Cloud braucht also nur ein frisches deutsches Token (1 Stunde) oder
  das CMS-Paket (24 Stunden) — und beides entsteht bisher nur an Daniels Leitung.
  **Getragen hat Vercel** (am selben Abend): eine Funktion in `fra1` (`weiche-vercel/`,
  Projekt `cr-weiche`, Konto per Google) meldet vom GitHub-Runner aus dreimal
  `{"region":"fra1","crunchyroll":"DE"}`. Dahinter steht AWS Frankfurt, kein Cloudflare,
  also reicht niemand das Land des Aufrufers durch. Sie leitet nur an
  `beta-api.crunchyroll.com` weiter und verlangt `X-Weiche-Token` (GitHub-Secret
  `CR_WEICHE_TOKEN`, Vercel-Env `WEICHE_TOKEN`); `data:cr-offene` nutzt sie, sobald das
  Secret gesetzt ist. Ausliefern: `cd weiche-vercel && npx vercel deploy --prod --token …`
  (Token in `my_secrets.md`). **Das Vercel-Projekt darf nicht mit dem GitHub-Repo verbunden
  sein** (17.09.2026): Beim Anlegen am 16.09. um 21:31 hat Vercel `cr-weiche` mit
  `derNamenloseDaniel/anime-kalender-de` verknüpft, ohne Stammverzeichnis. Seitdem hat jeder Push
  das ganze Repo als Produktion ausgeliefert — über 100 Deployments in 19 Stunden, 75 % der
  10 GB Deployment-Speicher (Vercel-Mail 15:17), und `cr-weiche.vercel.app` zeigte die
  Kalender-Seite statt der Funktion: `/api/cr` gab 404, der Nachhol-Lauf 35225541742 fiel auf
  das Secret zurück. Behoben am selben Tag: Verbindung getrennt, das CLI-Deployment vom
  16.09. wieder befördert (`POST /v10/projects/<id>/promote/<dpl>` — ein neues Deployment ließ
  das Tageslimit von 100 nicht mehr zu), 147 Git-Deployments gelöscht. Prüfgriff:
  `GET /v9/projects/<id>` darf kein `link` tragen.
  Vercels Node-Laufzeit will benannte `GET`/`POST`-Handler — ein
  `export default` stürzt mit `FUNCTION_INVOCATION_FAILED` ab. `wrangler delete`
  scheitert mit unserem Token („Memberships->Read"); gelöscht wird über
  `DELETE /accounts/<id>/workers/scripts/<name>`, KV anlegen darf das Token nicht.

- **Aus dem deutschen Katalog wird ein fehlendes `de-DE` zum Beleg — aus keinem anderen.** Seit
  dem 22.08.2026 läuft `data:cr-dub` über die beta-api mit diesem Paket, und jeder Eintrag trägt
  `katalog`. Nur bei `'de'` macht `beurteile()` daraus ein `dub: false`; alles ohne belegte
  Region (der Altbestand, der Browser-Weg hinter `--browser`) bleibt bei der Vorsichtsregel.
  Fehlt das Paket oder ist es abgelaufen, **bricht der Lauf ab** und weicht nicht still auf den
  US-Katalog aus: Ein Lauf, der unbemerkt die falsche Region liest, ist schlimmer als keiner.

  Gemessen an 60 Serien (`docs/messung-crunchyroll-de-katalog.md`, Stichprobe geschichtet nach
  bisherigem Befund):

  | | Zahl |
  |---|---|
  | „kein Deutsch", in Wahrheit deutsch | 3 von 32 |
  | „kein Deutsch", jetzt **belegt** | 10 von 32 |
  | Verweise mit belegtem Urteil | 20 → 38 |
  | im deutschen Katalog gar nicht geführt | 25 von 60 |

  Drei Einzelheiten, die man beim Weiterbauen braucht:
