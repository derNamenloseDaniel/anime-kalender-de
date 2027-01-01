## Prime-Seite ohne Folgen ist meldbar (01.01.2027)

Anlass: Kandagawa Jet Girls `B0B8RZ77M4` (Bericht vom 30.12.2026). Die Seite ist geladen, nennt Titel und Staffel, führt aber keine Folge. Der Knopf blieb auf „Diese Staffel führt bei Amazon keine Folgen“ gesperrt, der Titel stand nach jedem Durchgang wieder auf der Liste.

- **Beleg statt Vermutung:** `akPrimeLeerBelegt` (`extension/prime-region.js`) verlangt die Antwort der Seite für genau diese Adresse mit Titel und Staffel und keinen Widerspruch (Folge, Abschnitt, Reiter, Folgenzahl, Fehler, Sperre, Laufzeit). Nicht belegt: Film, Suchtreffer, zwei Staffeln unter einer Kennung (JoJo). Ohne Beleg bleibt der Knopf gesperrt.
- **Nach 8 s** steht „✕ keine Folgen für diese Staffel — melden“, vorher nie ein „weg“. Der Durchgang klickt erst, wenn der Text 5 s steht.
- **Die Meldung gilt nur der Adresse:** Notiz `nur-staffelseite=1, ohne-folgen=1`, auch auf der Seite der Prüfliste selbst. Der Bau legt daraus `staffelseiteGesperrt` an. Hat der Titel danach keine andere Prime-Seite, sucht ein Auftrag danach, genau einmal (eigener PR, folgt).
- **Nebenfund:** Stammten die gelesenen Folgen aus einer anderen Staffel, bot der Knopf ein „weg“ für den ganzen Verweis an. Jetzt lädt er die Seite neu.
