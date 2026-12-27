## Anime2You: Widerspruch oder zwei Sendungen (27.12.2026, N151)

`mitWiderspruechen` sperrt einen Termin, wenn zwei Artikel ihm verschiedene Uhrzeiten geben. Bis 27.12.2026 galt jeder Fernsehsender als derselbe Weg und eine Zeile ohne Tag als „gleicher Tag“: 94 Zeilen trugen die Warnung, 87 zu Unrecht. Zu Recht waren es 5 zu YAIBA und One Piece am 05.11.2026 und 2 zu The Eminence in Shadow in der Nacht zum 05.12. (00:20 gegen 00:15; beide ohne Tag, also nie ein Termin und seitdem ohne Warnung). 16 der 87 waren sonst belastbar, darunter vier Silvester-Filme, gesperrt durch ihre eigene Erstsendung am 24.12. oder durch ProSieben FUN.

Seitdem gilt (`pipeline/lib/anime2you-widerspruch.ts`): gleicher Titel, gleicher Weg (Sender, Anbieter, Prime-Kanal), gleicher Tag, andere Uhrzeit. Zwei Sendungen sind es bei:

- anderer Folge ab 15 Minuten Abstand (darunter zählt die Uhrzeit, die Zählung kann abweichen),
- Wiederholung am selben Tag ab 120 Minuten Abstand,
- Originalton gegen deutsche Fassung,
- einem Artikel, der beide Uhrzeiten nennt.

Ohne Datum gilt der Wochentag in den sieben Tagen ab dem Artikel (TV-Guide); ohne beides widerspricht die Zeile nichts. Disc und Aktion haben keine Sendezeit.

Die gespeicherten Warnungen rechnet jeder Bau neu. Was gesperrt bleibt, nennt `check:bestand` als „Anime2You-Termin gesperrt“ (`check-anime2you-gesperrt-bestand.ts`), bis ein Eintrag mit Weg und Tag da ist.
