import { registriereSpaeteTexte } from './i18n-spaet-ablage.ts'

/**
 * Die Texte der Datenbank, allein: Ihre Wurzel (`DatenbankBereich.tsx`) lädt nur diese Tafel statt aller nachgeladenen Texte (22 KB). Die der Filter kommen mit dem
 * Filterfeld (`filter/DbFilter.tsx`). `i18n-spaet.ts` führt sie mit, für die übrigen Ansichten. Fehlt hier ein Schlüssel, den die Ansicht nennt, ist
 * `pipeline/check-start-texte.ts` rot.
 */
export const TEXTE_DATENBANK = {
  'app.loadingTitles': '{count} Einträge werden geladen …',
  'db.sort': 'Sortierung',
  'db.sortRelevanz': 'Beste Treffer',
  'db.sortTitle': 'Titel A–Z',
  'db.sortYear': 'Jahr (neu zuerst)',
  'db.sortScore': 'Bewertung',
  'db.more': 'Weitere {count} anzeigen',
  'db.remaining': '({count} übrig)',
  'db.groupSeasons': 'Staffeln zusammenfassen',
  'db.groupSeasonsHint':
    'Fasst alle Staffeln, Filme und Specials einer Reihe zu einer Kachel zusammen. Gezeigt wird die erste Staffel, die übrigen stehen in ihrer Detailansicht.',
  'db.withoutDub': 'Anime ohne deutsche Synchro',
  'db.withoutDubHint':
    'Holt zusätzlich alle Anime, zu denen wir keine deutsche Synchro kennen. Der Schalter beginnt bei jedem Aufruf wieder aus.',
  'db.withoutDubLoading': 'Wird geladen. Das ist die größte Liste der Seite.',
  'db.noDubBadge': 'keine deutsche Synchro',
  'db.angekuendigt': 'angekündigt',
  'db.noDubWatch': '☆ merken → Bescheid bei Synchro',
  'db.noDubWatched': '★ gemerkt',
  'db.seasons': '{count} Staffeln',
  'db.episodes': '{count} Ep.',
  'db.westlich': 'Cartoon',
  'db.westlichHinweis': 'Westliche Animation — kein Anime im Sinne der Datenbanken.',
  'db.ergebnisse': '{count} Ergebnisse',
  'db.ergebnis1': '1 Ergebnis',
  'db.ergebnisFuer': 'für „{suche}"',
  'db.mitSynchro': '{count} mit',
  'db.leerTipps': 'Vielleicht hilft eine andere Schreibweise — gesucht wird auch im japanischen und englischen Titel — oder weniger Filter.',
  'db.leerOhneSynchro': 'Auch Anime ohne deutsche Synchro zeigen',
  'db.sortRelevanzGruppen': 'Relevanz',
  'db.gruppeLaeuft': 'Läuft jetzt',
  'db.gruppeBald': 'Demnächst',
  'db.gruppeErschienen': 'Schon erschienen',
  'db.gruppeUnbekannt': 'Ohne bekannten Termin',
  'db.bereichStream': 'Stream',
  'db.bereichKino': 'Kino',
  'db.bereichDisc': 'Disc',
  'db.bereichTv': 'Fernsehen',
  'db.bereichOffen': 'Ort noch offen',
  'db.bereichOhneTermin': 'Ohne Termin',
  'db.synchroAngekuendigtStreifen': 'Synchro angekündigt',
  'db.ecchi1': 'Ein ausgeblendeter Ecchi-Titel passt',
  'db.ecchiN': '{count} ausgeblendete Ecchi-Titel passen',
  'db.ecchiEinstellungen': 'In den Einstellungen zeigen',
  'geplant.marke': 'Geplant',
  'filter.fertig': 'Fertig',
  'filter.alleZuruecksetzen': 'Alle zurücksetzen',
  'antwort.synchroAngekuendigt': 'Deutsche Synchro angekündigt',
  'filter.sprecher.nochmal': 'Erneut versuchen',
  'filter.sprecher.datenFehler': 'Die Titel der gewählten Sprecher konnten nicht geladen werden.',
}

registriereSpaeteTexte(TEXTE_DATENBANK)
