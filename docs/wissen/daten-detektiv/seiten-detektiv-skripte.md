## Fremde Skripte und der Datenschutztext: DD-65 (27.12.2026)

**Anlass:** Cloudflare setzt auf der Live-Seite den Besucherzähler Web Analytics ein (`static.cloudflareinsights.com/beacon.min.js`). Im Repo steht er nicht, der Datenschutztext sagte „keine Analyse-Werkzeuge“. Entscheidung vom 27.12.2026: Der Zähler bleibt, der Text nennt ihn.

**Regel** (`tools/daten-detektiv/regeln-seite-skripte.ts`, täglich): Jeder fremde Host, von dem die Live-Seite ein Skript lädt, steht in `tools/daten-detektiv/fremde-skripte.ts`; zu jedem Eintrag steht `nennung` wörtlich im ausgelieferten Datenschutztext. Funde: Host nicht in der Liste, Eintrag nicht genannt, Messung gescheitert.

**Messung** (`tools/seiten-skripte.mjs`): Chromium öffnet Start, Datenbank, News und Datenschutz live und sammelt angefragte Skripte und die im Dokument. Ein schlichter Abruf mit Browser-Kennung bekam das Skript am 27.12.2026 nicht, der Browser schon. Grenze: Was erst ein Klick lädt (YouTube-Player), fehlt.

**Neuer Host:** erst den Abschnitt in `web/src/components/Datenschutz.tsx`, dann der Eintrag.

**Fundstellen zum Text** (27.12.2026 über die Websuche gelesen, die Seiten selbst waren aus der Sitzung nicht erreichbar):

| Aussage | Cloudflare |
|---|---|
| kein Cookie, kein lokaler Speicher | `developers.cloudflare.com/speed/observatory/rum-beacon/`: „does not store any data in the browser or access any storage data“; `cloudflare.com/web-analytics/`: „does not use any client-side state, such as cookies or localStorage“ |
| IP-Adresse verworfen | rum-beacon: „discards the IP address at the nearest Cloudflare data center and does not store it in core databases or logs“ |
| gemeldete Seite, Herkunft, Zeiten | rum-beacon, Tabelle: landing path, referrer, navigation timing |
| Land, Browser, Betriebssystem, Gerätetyp | `developers.cloudflare.com/web-analytics/data-metrics/dimensions/` |
| 7 Tage, dann rund ein Zehntel | `developers.cloudflare.com/web-analytics/faq/`: „We retain unsampled beacon data for the past 7 days, after this point data is aggregated down to around 10%“ |
| Werbeblocker sperren ihn | faq, nennt Adblock Plus, Brave, DuckDuckGo |

**Nicht im Text, weil nicht belegt:** „keine personenbezogenen Daten“. Der Cloudflare-Blog (`the-rum-diaries-enabling-web-analytics-by-default`) nimmt Verkehr aus EU und Großbritannien davon aus.

**Offen:** Im kostenlosen Tarif ist laut Cloudflare „excluding visitor data in the EU“ voreingestellt; dann bekämen Besucher in der EU das Skript nicht. Gemessen ist nur ein Abruf aus den USA. Welche Einstellung gilt, zeigt das Cloudflare-Konto.
