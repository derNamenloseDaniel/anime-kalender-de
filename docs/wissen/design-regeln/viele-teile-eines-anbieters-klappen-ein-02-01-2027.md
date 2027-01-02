## Viele Teile eines Anbieters klappen ein (02.01.2027)

Anlass: Seit #8893 hat jede Amazon-Seite mit belegten Folgen ihren eigenen Knopf. Naruto Shippuden hatte damit 21 Knöpfe in der Prime-Pille, am Handy 1.080 px hoch. Baut auf [prime-pille-nach-seiten](prime-pille-nach-seiten-23-12-2026.md) auf.

- **Ab vier Teilen** steht zuerst eine Zeile („Fg. 1–47 in 4 Teilen“), die Teile klappen darunter auf. Muster: der Klappkopf der Disc-Gruppen (▾/▴, 44 px), anfangs zu. Rechnung `falteTeile` (`shared/teile-falten.ts`), Zeile `teile-klappe.tsx`, eingesetzt in `sammel-pille.tsx`.
- **Nur belegte Folgen:** Was keine Seite führt, fehlt auch in der Zeile („Fg. 33–112, 144–196, 223–242, 349–493“). Geschätzte Folgen („≈“) klappen nie ein.
- **Je Zugang, Kanal und Sprache eine Zeile:** So ist zugeklappt zu sehen, was im Abo steht, was einen Kanal braucht und wo die Sprache offen ist. Sind es mehr Zeilen als halb so viele wie Teile, bleibt alles offen (Super Kickers 2006: drei Zugänge für vier Teile).
- **Kein Teil und darum immer sichtbar:** eine Seite ohne Folgenangabe, mit Termin oder Kalenderknopf, mit gemischtem Ton, ohne Adresse und eine Seite mit der ganzen Serie.
- **Keine Folgenzahl neben Teilen:** Führt der Anbieter den Titel im selben Angebot (Kauf oder nicht, Kanal) auf einer anderen Seite nur in Teilen, nennt eine Seite ohne Bereich keine Zahl (`nebenTeilen`; vorher „≈ 500 Fg.“).
- **Vorgerenderte Titel- und Terminseiten** folgen derselben Regel mit `<details>` (`pipeline/lib/wege-liste.ts`).

Prüfung: `pipeline/check-teile-einklappen.ts`, Mutanten `tools/mutationen/teile-einklappen.json`.
