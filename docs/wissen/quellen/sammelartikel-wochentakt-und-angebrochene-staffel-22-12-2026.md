## Sammelartikel: Wochentakt und angebrochene Staffel (22.12.2026)

Der Leser (`pipeline/lib/sammelartikel.ts`) kannte als Takt nur „Simulcast“. Oshi no Ko bei Joyn (Anime2You 1088208) stand deshalb als „alle Folgen“ am 26.12.2026 und brach den Probebau ab (PR 7736, 7656). Jetzt liest `pipeline/lib/sammel-takt.ts`:

- **„(wöchentlich)“** am Titel oder in der Übersichtstabelle oben im Artikel (dort ohne »«, Zelle für Zelle eine Zeile); die Staffel muss mit übereinstimmen.
- **Hinweis zu neuen Folgen** mit „wöchentlich“ oder genau einem Wochentag („freitags“). „Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung“ allein ist kein Wochentakt: YAIBA kam montags bis freitags.
- **„Episoden: 3 von 12“** heißt Folge 1–3 am Starttag, nie „alle Folgen“. Bei mehr als einer Folge gilt auch kein Takt „eine je Woche“ (Elainas Reise: drei je Freitag).

**Prüfung und Quelle:** `autoReleaseWidersprueche` vergleicht je Artikeladresse, nicht je Titel. Ausgelöst hat hier die Zeile von „Disney Twisted-Wonderland“ aus demselben Artikel; der Alarm stimmte trotzdem.

**Offen:** „Sprache: Japanisch (UT), Deutsch (Termin offen)“ (1086054) liest der Leser als deutschen Start am OmU-Tag; 11 Crunchyroll-Termine im Januar 2027 stehen so als „alle Folgen“.
