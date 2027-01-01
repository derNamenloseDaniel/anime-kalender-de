# Verdrängte Altzeilen gelten als erledigt (28.12.2026)

**Anlass:** 11.240 Zeilen in `pruefung` (Disney+ 6.355, Netflix 4.885, gemeldet 25.09. bis 13.10.2026) standen auf `uebernommen = 0`, obwohl ihre Adresse längst eine Titelzeile hat. Kein Leser holt sie (`NICHT_VERDRAENGT`), aber jede Abfrage der offenen Meldungen las sie mit: am 28.12. rund 325.000 Zeilen.

**Woher sie kamen:** nur vom Umzug (`tools/worker-titelzeile-einspielen.ts`), der die Titelzeile schrieb und die Altzeilen offen ließ. Der Worker legt für eine Adresse mit Altzeilen nie selbst eine Titelzeile an (`hatAltzeilen`).

**Seitdem:**

- Der Umzug hakt nach jeder geschriebenen Titelzeile die exportierten Altzeilen ab, nur bis zur höchsten exportierten `id`. Ein Nachzügler bleibt offen, sonst käme er beim nächsten Lauf als erledigt in die Titelzeile.
- `reoeffnen` lässt verdrängte Altzeilen erledigt; geöffnet wird in der Titelzeile.

**Altbestand:** einmalig `UPDATE pruefung SET uebernommen = 1 WHERE uebernommen = 0 AND url IN (SELECT url FROM titel_zeile)`, nach Freigabe durch den Inhaber (F200). Probe an der Meldungskopie: 11.240 geändert, die 603 übrigen offenen Meldungen und alle Titelzeilen unverändert, Zugriff über `idx_pruefung_offen`.
