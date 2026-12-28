/**
 * Hebel je Regel = Nutzerwirkung × Sicherheit.
 *
 * `wirkung`: 3 = Falschaussage auf Kalenderkarte, Panel-Kopf oder in den News; 2 = Nebenangabe im
 * Panel oder fehlende Auskunft; 1 = innere Unordnung ohne sichtbare Folge.
 * `sicherheit`: Anteil echter Fehler in der Handstichprobe (1 − Fehlalarmquote). Die Stichprobe vom
 * 08.10.2026 steht je Regel in `stichprobe` und in `docs/wissen/daten-detektiv.md`; ohne Treffer 0,5.
 * `empfehlung`: `hart` = Bau-Invariante (bricht den Bau ab), `weich` = Wache-Warnung, `nein` = nicht laufen lassen.
 */
export interface Einstufung { wirkung: 1 | 2 | 3; sicherheit: number; empfehlung: 'hart' | 'weich' | 'nein'; stichprobe?: string }

export const EINSTUFUNG: Record<string, Einstufung> = {
  'DD-01': { wirkung: 3, sicherheit: 1.0, empfehlung: 'hart', stichprobe: '08.10.2026: 1/1 echt (Lycoris Recoil, B-05); 4 TV-Sichtungen mit Wiederholungen sind ausgenommen' },
  'DD-06': { wirkung: 3, sicherheit: 1.0, empfehlung: 'hart', stichprobe: '08.10.2026: 6/6 — Handbeleg dub:true (Our Last Crusade S2, Prime), aniSearch „d" (Scott Pilgrim, Rick and Morty, BeyWheelz, Titipo 2), JustWatch de-Ton (FMA 4-koma)' },
  'DD-17': { wirkung: 2, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '08.10.2026: 8/8 — Slugs in news.json existieren in releases.json nicht (umbenannt: adn-1423-… → auto-116589-adn; Disc-Slugs abgeschnitten); neuigkeiten.tsx fällt dann auf die Anbieterseite zurück' },
  'DD-23': { wirkung: 3, sicherheit: 1.0, empfehlung: 'hart', stichprobe: '08.10.2026: 0 Treffer (Riegel in termineAusPlan greift)' },
  'DD-24': { wirkung: 3, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '08.10.2026: 16/16 per Definition echt (B-01) — fast nur Specials/OVAs älterer Serien, Quelle vermutlich MyDubList' },
  'DD-13': { wirkung: 3, sicherheit: 0.67, empfehlung: 'hart', stichprobe: '08.10.2026: 2/3 echt (zwei Kinofilme bei ProSieben MAXX mit „2 Folgen" = 2 Sendungen); Steel Ball Run ONA ist die bekannte Ausnahme' },
  'DD-02': { wirkung: 3, sicherheit: 0.86, empfehlung: 'weich', stichprobe: '08.10.2026: 6/7 echt — 86 (ADN: 23 Folgen auf dem 11-Folgen-Titel = beide Staffeln), Wolf’s Rain 30/26, Clannad 25/23, Sankarea 13/12, zwei TV-Filme; Air Gear 26/25 ist in `herkunft` erklärt' },
  'DD-11': { wirkung: 2, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '08.10.2026: 13/13 — alles Disney+-Katalogaufnahmen aus batch-2026.yaml ohne `dateMeaning`, deutsche Fassung laut aniSearch 2003–2023; Panel sagt „im Angebot ab", die News „angekündigt" — Typ-Vertrag (`premiere` = erschien) verletzt' },
  'DD-19': { wirkung: 2, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '08.10.2026: 3/3 per Daten echt (86 bei ADN, Kamisama Kiss und Kotesashi-kun bei Prime: Termin ohne Weg und ohne platformUrl)' },
  'DD-16': { wirkung: 2, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '08.10.2026: 157/160 — 138 Amazon-Suchen (B-09), 19 ohne Kaufweg; bekannt, nur Zählung. Seit 27.10.2026 zählt nur die Namenssuche (die EAN-Suche zeigt ein Produkt); die Zahl hält die Ratsche check-disc-suchlinks-bestand.ts' },
  'DD-08': { wirkung: 2, sicherheit: 0.75, empfehlung: 'weich', stichprobe: '08.10.2026: 4 Treffer, JustWatch-Tonspur nicht von Hand gegengeprüft (Prüfhierarchie: JustWatch unter Anbieter-API)' },
  'DD-07': { wirkung: 2, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '08.10.2026: 1/1 — Gantz 384 und 395 (2nd Stage) tragen dieselbe aniSearch-Kennung 585; MAL-Dubletten aniSearch↔AniList prüft schon check:logic' },
  'DD-10': { wirkung: 3, sicherheit: 0.5, empfehlung: 'weich', stichprobe: '08.10.2026: 0 von 37 laufenden Wochen-Releases' },
  'DD-03': { wirkung: 3, sicherheit: 0.5, empfehlung: 'weich', stichprobe: '08.10.2026: 0 404 unter 1.284 geprüften; 870 Wege (CR 672, ADN 139, YouTube 55) kennt link-check.json nicht — CR/ADN laufen über ihre Kataloge (verweise-entfernt.json)' },
  'DD-12': { wirkung: 3, sicherheit: 0.5, empfehlung: 'weich', stichprobe: '08.10.2026: 0 Treffer; 16 MotN-Widersprüche sind durch gemessene Urteile (urteile.json „deutsch") entschieden — Prüfhierarchie karte.md §10' },
  'DD-22': { wirkung: 2, sicherheit: 0.3, empfehlung: 'nein', stichprobe: '08.10.2026: 29/1.979; Stichprobe 5: Wolf’s Rain 30 = 26 + 4 OVA, Hamtaro 296 = Gesamtserie, Mermaid Forest 11/13, K-On!! 24/26 — meist andere Zählweise, keine Fehler bei uns' },
  'DD-18': { wirkung: 1, sicherheit: 0.3, empfehlung: 'nein', stichprobe: '08.10.2026: 3 Bereiche über der Folgenzahl echt (B-12: Mushoku Tensei Cour 2, Kengan Ashura S2, Oshi no Ko); 26 sharedWith-Abweichungen zählen auch AniList-Titel außerhalb des Bestands' },
  'DD-09': { wirkung: 1, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '08.10.2026: 49/151 — Bündel und Pausen sind Normalfall, Stützpunkte fangen sie; nur Kennzahl' },
  'DD-04': { wirkung: 2, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '08.10.2026: 1 Treffer (Thunder 3: Beobachtung beginnt bei Folge 6) — die Termine tragen ohnehin „≈"' },
  'DD-05': { wirkung: 2, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '08.10.2026: 0 von 148 ohne Cover haben eine Zweitquelle (anisearch-cover, tmdb-poster, anisearch.json)' },
  'DD-54': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '23.12.2026: Nur Bericht, keine Wache: die Prüfung liest ein Mensch mit der Erweiterung; Rückrechnung 31 Releases gemeldet, 15 gegengelesen.' },
  'DD-26': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: 'Nur Bericht, nicht Wache (Prüfer 20.12.2026: das Fenster wandert täglich, der Wochentag-Fund ist bei fortgeschriebenen Wochenserien der Normalfall, die Wache bliebe dauerhaft rot). 20.12.2026: 68 von 194 Terminen im Fenster ±14 Tage tragen „≈“; fünf Titel am selben Tag an AniList, Crunchyroll-Katalog und Netflix-Titelseite belegt (PR 7613), bei vier laufenden Serien nennt keine Quelle die Zahl; Sicherheit ohne Handstichprobe 0,5' },
  /* Seiten-Detektiv (21.12.2026, `regeln-seite*.ts`): läuft täglich in `seiten-detektiv.yml` mit eigener Meldung und eigenem Sammel-Issue; die Wochenwache führt sie darum nicht ein zweites Mal (`nein`). */
  'DD-27': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '21.12.2026: 8 Funde, alles batch-Termine ohne Katalog-Kennzeichnung: Fool Night und Devil May Cry 2 (Erstausgabe, 12 und 8 Folgen), sechs weitere mit Folgenzahl 1 oder ohne; 22.12.2026: 0, siehe Teildatei gesehen-bis-und-erstausgabe' },
  'DD-28': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '21.12.2026: 0 Funde in 1 Probe (Devils’ Crest); nur zehn Titel haben Reiter, die Gegenprobe läuft an den Uhrzeiten der nächsten Termine (Fehler vom 20.12.2026, #7640)' },
  'DD-29': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '21.12.2026: 0 Funde in 3.271 Adressen; die einzige Amazon-Suche steht in `sources` eines Releases, kein Weg' },
  'DD-30': { wirkung: 2, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '21.12.2026: 149 von 1.974 Abo-Wegen mit „deutsch“ ohne Beleg und ohne Ableitung (ADN 121, Prime 20, Crunchyroll 5, Netflix 2, Disney+ 1); Messung, kein Urteil' },
  'DD-31': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '21.12.2026: 3 von 12 Belegen wirken nicht (Yu-Gi-Oh! Staffel 4 und 5 bei Disney+, Fool Night): Release steht auf „im Angebot seit“' },
  'DD-32': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '21.12.2026: 16 von 415 batch+available-from; Urteil je Fund an der Quelle (Starttermin der deutschen Fassung oder „ab sofort im Angebot“), 22.12.2026: 0, Zeiträume zählen nicht mehr (Teildatei gesehen-bis-und-erstausgabe)' },
  /* Rundgang 22.12.2026 (`regeln-seite-datenbank.ts`, `-panel.ts`, `-abo.ts`): Zahlen und Beispiele in der Teildatei seiten-detektiv-rundgang. */
  'DD-33': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 198 von 2.936 Kacheln (130 „Termin unbekannt“, 67 „TBA“ unter „Schon erschienen“, 1 „Erschienen“ unter „Demnächst“); Prinzessin Mononoke im Browser gesehen' },
  'DD-34': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 4 von 2.936; Panel von The Detective Is Already Dead Staffel 2 und Eris auf Goblinjagd im Browser gelesen; Beyblade X war ein Fehlalarm und ist ausgenommen' },
  'DD-35': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 17 von 2.936, fünf davon mit deutschem Termin im Kalender; Voltron, Devil Lady und Witch on the Holy Night im Browser gelesen. Welche Seite recht hat, sagt erst die Quelle' },
  'DD-36': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 22 von 2.936; drei im Browser gesucht, dreimal „0 Ergebnisse“' },
  'DD-37': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 6 von 79 kommenden Discs; Sakamoto Days Teil 2 und Lady Oscar im Browser gelesen. Welcher Tag stimmt, sagt erst die Quelle' },
  'DD-38': { wirkung: 2, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 7 von 2.383; Failure Frame im Browser gelesen' },
  'DD-39': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 2 von 2 Kanal-Pillen mit „seit“; The Detective Is Already Dead Staffel 2 im Browser gelesen' },
  'DD-40': { wirkung: 2, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '22.12.2026: 157 von 1.729 Kacheln mit deutschem Stream (144 Disc, 11 TV, 2 Kino); Prinzessin Mononoke im Browser gesehen' },
  'DD-41': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '22.12.2026: 0 von 1.601 Pillen mit Folgenzahl' },
  'DD-42': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '22.12.2026: 0 von 316 Einträgen des Sammelfeeds' },
  'DD-43': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '22.12.2026: 0 von 179 gültigen Ankündigungen' },
  /* Daniels Meldungen vom 22.12.2026 (`regeln-seite-meldungen.ts`): Zahlen und Ursachen in der Teildatei seiten-detektiv-meldungen. */
  'DD-44': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 0 von 201 Karten; mit der Oberfläche vor PR 7802 14 von 201, alle laufende Staffeln (Black Clover Staffel 2 „von 13“ bei 7)' },
  'DD-45': { wirkung: 2, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 2 von 850 Bereichen, beide echt (Aura: zweimal freenet meinVOD; Der Junge und das Biest: „Prime Video“ und „Amazon Prime“); vor PR 7812 44 von 866; seit 23.12. auch zwei Knöpfe zur selben Seite: 0 Titel' },
  'DD-46': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 0 von 22 Knöpfen an Wegen; vor PR 7812 3 von 25 (Berserk zweimal unter Kauf / Leihe, Peter Pan im Prime-Abo)' },
  'DD-47': { wirkung: 2, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 1 von 2.856 Titeln, echt (Shin-chan: bei Prime auf Deutsch, keine Folgenzahl bekannt); vor PR 7804 2.621 von 2.856, darunter Bright: Samurai Soul' },
  'DD-48': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 4 von 4 Karten an den nächsten Erscheinungszeiten, alle im Browser bzw. an den Terminen belegt: drei fällige Folgen (PR 7884), The Ramparts of Ice ohne Uhrzeit (offen)' },
  'DD-49': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: Oshi no Ko ab 27.12. (Joyn-Wiederholung), im Browser bestätigt, 3 Funde an 1 Titel (PR 7887)' },
  'DD-50': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 0 von 310 Einträgen; ohne den Bereich „Schon im Katalog“ 85 von 310, darunter Black Clover (bei 1 von 170 gesehenen Folgen weg)' },
  'DD-51': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 2 Funde vor dem Fix (Oshi no Ko Joyn 26.12., Das Band der Unterwelt Netflix 12.12.), 0 danach' },
  'DD-59': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 9 von 25 Wegen, 9/9 an der Belegzeile gegengelesen (Durarara!!, Bleach, Shaman King …)' },
  'DD-58': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '23.12.2026: 9 von 172 Starts, bei allen fehlt die Messung; ob Deutsch fehlt, zeigt erst die Prüfliste' },
  'DD-64': { wirkung: 3, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '26.12.2026: Altbestand als Messung; ob Deutsch fehlt, zeigt erst die Prüfliste' },
  'DD-55': { wirkung: 2, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 2 von 473 Karten, beide echt (Cross Ange bei Prime Video über Aniverse, Detektiv Conan 484–486 bei Crunchyroll), 0 danach' },
  'DD-53': { wirkung: 2, sicherheit: 0.7, empfehlung: 'nein', stichprobe: '23.12.2026: The Irregular (Prime) als Anlass; Zahl im Sammel-Issue' },
  'DD-52': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 123 Termine gemessen (public/data, ohne TV); Kennzahl mit Verlauf im Sammel-Issue' },
  'DD-57': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 0 von 884 Vergleichen; mit der Zählung vor Issue 7904 am 24.12. The Ramparts of Ice Staffel 2 („von 13“ bei 12)' },
  'DD-56': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '23.12.2026: 0 Funde am Bestand nach der Berichtigung im Bau, 1 Fund davor (DRAMAtical Murder, „Nach 12 Jahren endlich“)' },
  'DD-60': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '24.12.2026: 0 von 4 Titeln mit Sprachwort am Termin; mit der Oberfläche davor 1 (JoJo Steel Ball Run 4th–6th STAGE)' },
  'DD-61': { wirkung: 2, sicherheit: 0.7, empfehlung: 'nein', stichprobe: '24.12.2026: 3 von 37 Paaren aus Titel und Anbieter, 5 ältere nur gezählt' },
  'DD-62': { wirkung: 3, sicherheit: 1.0, empfehlung: 'weich', stichprobe: '25.12.2026: 0 Treffer am ersten Stand' },
  'DD-63': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '26.12.2026: 6 von 27 Paaren vor dem Riegel im Bau, 6/6 an TMDB- und JustWatch-Eintrag gegengelesen (Recess, Yakari, Sylvanian Families …); 2 danach' },
  'DD-66': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '28.12.2026: 1 Fund an der Live-Seite, echt (Aoashi „Folge 10 seit“)' },
  'DD-65': { wirkung: 3, sicherheit: 1.0, empfehlung: 'nein', stichprobe: '27.12.2026: 1 Fund an der Live-Seite, echt (Besucherzähler von Cloudflare, im Datenschutztext nicht genannt)' },
  'DD-25': { wirkung: 1, sicherheit: 0.5, empfehlung: 'nein', stichprobe: '08.10.2026: 0 von 158 ohne Handlung haben eine aniSearch-Beschreibung' },
  'DD-14': { wirkung: 2, sicherheit: 0.5, empfehlung: 'hart', stichprobe: '08.10.2026: 0 Treffer' },
  'DD-15': { wirkung: 2, sicherheit: 0.5, empfehlung: 'hart', stichprobe: '08.10.2026: 0 Treffer (franchises.json führt nur Reihen ab zwei Gliedern)' },
  'DD-20': { wirkung: 2, sicherheit: 0.5, empfehlung: 'weich', stichprobe: '08.10.2026: 0 von 129 künftigen Terminen' },
  'DD-21': { wirkung: 2, sicherheit: 0.5, empfehlung: 'hart', stichprobe: '08.10.2026: 0 Treffer' },
}

export const hebel = (id: string): number => {
  const e = EINSTUFUNG[id] ?? { wirkung: 1, sicherheit: 0.5 }
  return e.wirkung * e.sicherheit
}
