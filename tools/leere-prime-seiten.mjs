/**
 * **„Unter dieser Adresse ist nichts“ führt zu einer Suche, nicht zum Aufgeben** (Daniel, 30.12.2026, Kandagawa Jet Girls).
 *
 * Meldet die Erweiterung eine geladene Prime-Seite ohne Folgen, trägt der Beleg `staffelseiteGesperrt` und `ohne-folgen=1` in der Notiz:
 * Nur diese Adresse entfällt. Hat der Titel danach noch eine andere Prime-Seite, ist nichts zu tun. War es die letzte, sucht ein Auftrag
 * nach der richtigen, genau einmal: Jeder Prime-Beleg zu einer anderen Adresse (gefunden oder „nicht bei Prime“) beendet ihn.
 */
import { kennung, mitTeilnummer, suchbegriffAus } from './prime-liste-namen.mjs'

const istLeer = (b) => b.staffelseiteGesperrt === true && /\bohne-folgen=1\b/.test(b.note ?? '')

/** Titel, deren Prime-Seiten alle leer gemeldet sind. Eine Fortsetzung sucht nicht: Die Suche führt auf Staffel 1, deren Auswahl sie schon zeigte. */
export const titelMitLeererSeite = (titel, belegeJeKennung, istFortsetzung) =>
  titel.filter((t) => {
    const belege = belegeJeKennung.get(t.id) ?? []
    const leer = new Set(belege.filter(istLeer).map((b) => kennung(b.url)))
    if (!leer.size || istFortsetzung(t)) return false
    const hatSeite = (t.streams ?? []).some((s) => s.platform === 'primevideo' && s.url && !/\/s\?/.test(s.url) && !leer.has(kennung(s.url)))
    return !hatSeite && belege.every((b) => leer.has(kennung(b.url ?? '')))
  })

/** Die Suchaufträge dazu, als Paare [Suchadresse, Eintrag] in der Form der übrigen Prime-Suchen. */
export const suchenNachLeererSeite = (titel, belegeJeKennung, { istFortsetzung, nachschlag }) =>
  titelMitLeererSeite(titel, belegeJeKennung, istFortsetzung).map((t) => {
    const name = t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id)
    const suchbegriff = suchbegriffAus(name)
    return [
      `https://www.amazon.de/s?k=${encodeURIComponent(suchbegriff)}&i=instant-video`,
      {
        titel: mitTeilnummer(name, t),
        erneut: 'Die bisherige Seite führt keine Folgen — gibt es eine andere?',
        suchbegriff,
        suchbegriffEn: t.titleEn && t.titleEn !== name ? suchbegriffAus(t.titleEn) : null,
        id: t.id,
        folgen: t.episodes ?? null,
        jahr: Number.isFinite(t.jpYear) ? t.jpYear : null,
        asId: t.anisearchId ?? null,
        ...nachschlag(t),
      },
    ]
  })
