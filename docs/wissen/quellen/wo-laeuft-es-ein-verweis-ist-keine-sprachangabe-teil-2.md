<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 2 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
  **Verworfen, weil gemessen:** `availability_ends` taugt nicht als Ersatz. Dragon Ball (weg)
  und JoJo (sichtbar) tragen beide den 31.12.2025; von 592 Serien hätten 445 als „abgelaufen"
  gegolten, darunter „Lycoris Recoil", das Daniel am 22.08.2026 als normal sichtbar bestätigt hat.


- **Der deutsche Katalog ist erreichbar — über ein Zugangspaket von hier.** Crunchyroll leitet
  die Region aus der **IP des Abrufs** ab; kein Parameter und kein Header ändert daran etwas
  (20 Versuche, `docs/messung-crunchyroll-region.md`). Die CloudFront-Signatur, die den Zugang
  zum CMS trägt, enthält jedoch **nur eine Zeitbedingung, keine IP-Bindung**. Ein Paket, das an
  Daniels Leitung entsteht, gilt deshalb auch von einem Rechner in den USA — belegt am
  22.08.2026 im Lauf 32537041109 am Prüfstein „Fairy Tail":

  ```
  Fairy Tail (German Dub)           | ja-JP,de-DE
  Fairy Tail                        | ja-JP,de-DE
  Fairy Tail Series 2 (German Dub)  | ja-JP,de-DE
  Fairy Tail Staffel 2              | ja-JP,de-DE
  Fairy Tail Final Season           | ja-JP
  ```

  Genau der Stand, den Daniel von Hand gesehen hatte — Folgen 1 bis 277 deutsch, der letzte
  Block nicht. Aus derselben Serie meldet die US-Antwort bei allen Blöcken `ja-JP, en-US`.

  Drei Einzelheiten, die den Weg tragen:
  - **`beta-api.crunchyroll.com` hat keine Bot-Sperre.** Derselbe Aufruf gegen
    `www.crunchyroll.com` endet in Cloudflares „Just a moment…" (HTTP 403), aus der Cloud wie
    von hier. Über die beta-api genügt ein gewöhnlicher `fetch` mit Browser-Kennung — kein
    Playwright, kein Aufwärmen.
  - **Das Bearer-Token braucht der CMS-Pfad nicht.** Die Signatur allein genügt, und sie gilt
    **24 Stunden** statt einer.
  - **Der ältere CMS-Pfad führt je Tonspur eine eigene Staffel** („Fairy Tail (German Dub)").
    Die deutsche Fassung ist dort also nicht nur eine Sprachangabe, sondern ein eigener Block.

  Geholt wird das Paket mit `node tools/cr-zugang-holen.mjs --secret`; es landet als Repo-Secret
  `CR_ZUGANG`. **Muss auf einem Rechner in Deutschland laufen** und ist nach einem Tag
  wertlos — ein Lauf, der es braucht, holt sich also entweder ein frisches oder meldet, dass
  seines abgelaufen ist.

  **Ein Paket, das 24 Stunden lebt, und ein Lauf, der wöchentlich kommt — das geht
  rechnerisch nicht auf.** Gemessen am 06.09.2026: Das Secret trug den Stand vom
  **29.08., 17:04**, war also seit dem 30.08. tot; `crunchyroll-dub` hat zuletzt am
  **31.08.** etwas geschrieben. Acht Tage lang lief der Lauf gegen ein abgelaufenes
  Paket, und **niemandem ist es aufgefallen** — die Frist in `check-sources.ts` steht
  auf neun Tagen (Taktung plus zwei), war also bis zuletzt grün.

  Der Alarm ist damit richtig gebaut und trotzdem stumpf: Er misst, wann die Quelle
  zuletzt **geschrieben** hat, nicht ob sie überhaupt arbeiten **kann**. Wer den
  Rückstand aufholen will, erneuert das Paket kurz vorher von hier aus und stößt den
  Lauf selbst an:

  ```
  node tools/cr-zugang-holen.mjs --secret
  gh workflow run crunchyroll-nachholen.yml -f limit=0 -f alter=28
  ```

  **Gelöst am 16.09.2026:** Jeder Workflow holt das Paket vor seinen Crunchyroll-Schritten
  selbst, über die Vercel-Weiche (`cr-zugang-holen.mjs --github-env` → `CR_ZUGANG_FRISCH`);
  das Secret ist nur noch Rückfall. Der Absatz darunter beschreibt den Stand davor.

  **Der wöchentliche Lauf bleibt davon unberührt** — er läuft weiter ins Leere, solange
  niemand am Vortag daran denkt. Das ist keine Nachlässigkeit, sondern die Folge der
  IP-Bindung: Ein Paket kann nur an Daniels Leitung entstehen, und die steht nicht unter
  GitHubs Kontrolle.

- **Ein Cloudflare Worker macht einen Abruf nicht deutsch — er reicht das Land des Aufrufers
  durch** (16.09.2026, verworfen nach Messung). Ein Worker in Frankfurt (Placement,
  `colo=FRA`) bekam von `auth/v1/token` `DE`, solange **ich** ihn aufrief; vom GitHub-Runner
  aus `US` bei unverändertem `colo=FRA` (`/cdn-cgi/trace`: `loc=US`), und ein **Cron** der
  Weiche lief in Osaka mit `US` — wie die 606 Cron-Messungen des Newsletter-Workers seit dem
  22.08. Cloudflare gibt bei Unteranfragen an Cloudflare-Zonen das Land der **eingehenden**
  Anfrage weiter. Placement ändert den Ort, nicht das Land. Weiche (`cr-weiche`) und
  Secret wieder entfernt.
