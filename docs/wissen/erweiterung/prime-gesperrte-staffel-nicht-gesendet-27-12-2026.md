## Prime: eine in der Region gesperrte Staffel gilt nur für ihre Seite (27.12.2026)

Zeigt eine Staffelseite „in dieser Region nicht mehr verfügbar“ und ist sie nicht die Seite der Prüfliste, sendet die Erweiterung „weg“ mit
dem Zeichen `nur-staffelseite=1` in der Notiz (`akPrimeNurStaffelseite`, `extension/prime-region.js`). Der Worker reicht die Notiz durch.

- **Einleser** (`pipeline/lib/pruefungen-staffelseite.ts`): schreibt `staffelseiteGesperrt: true` mit der Seite als Adresse und der
  Staffelnummer, ohne `dub` und ohne `available`, an die Titel, denen die Seite schon gehört. Eine Seite ohne Titel wird gezählt verworfen.
- **Lader** (`pipeline/lib/staffelseite-gesperrt.ts`): gibt die Zeile nicht mit den Belegen heraus. Wer je Titel und Anbieter liest
  (`maengel-nein`, 09-1-3, `nebendateien`, 11-7), sieht sie nicht. Wer genau eine Adresse fragt (`belegFuer`, Rohfolgen, Wachprotokoll),
  holt sie mit `gesperrteStaffelseiten()` oder `mitGesperrten()`.
- **Aufheben:** Eine Messung derselben Seite vom selben Tag oder später. Auch eine wortgleiche: `staffelseite-datum.ts` rückt ihr Datum vor.
- **Mehrere Staffeln an einer Adresse:** Nennt ein älterer Beleg dort eine andere Staffel, wirkt die Sperre nicht.

**Warum kein `available: false`:** Viele Stellen lesen es je Titel und Anbieter. An einer Serie mit einer Kennung und vielen Staffelseiten
(Naruto Shippuden) strich es den ganzen Prime-Weg.

**Offen:** Kommt der Auftrag aus einer Suche oder einer gti-Adresse, kennt die Erweiterung die Seite der Prüfliste nicht. Dann meldet sie die
Sperre wie bisher ohne Zeichen, und das „weg“ gilt dem ganzen Weg.
