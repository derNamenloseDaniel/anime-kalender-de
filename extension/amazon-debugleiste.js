/**
 * Die Debug-Leiste der Amazon-Seite (`DEBUG_SCHALTER`, `debugLeisteZeichnen`), aus `amazon.js` herausgelöst
 * (reiner Umbau).
 *
 * Gleiche Bauart wie `amazon-bericht.js`: Was die Leiste von `amazon.js` braucht (`berichtHerunterladen`)
 * liegt als `AK_DEBUGLEISTE_WELT` bereit (Getter, von `amazon.js` gefüllt); `with` löst den bloßen Namen dort
 * auf, die Rümpfe blieben Zeile für Zeile unverändert. Lädt im Manifest vor `amazon.js`; `amazon.js` nimmt
 * `AK_DEBUGLEISTE` entgegen.
 */
globalThis.AK_DEBUGLEISTE_WELT = { __proto__: null }
// @ts-expect-error TS2410: `with` ist hier Absicht (siehe Kopf); die Namen darin gelten als any
with (globalThis.AK_DEBUGLEISTE_WELT) {
  /**
   * **Die Schalter für Diagnose-Läufe — am linken Rand des Kastens.**
   *
   * Der Ruhemodus lässt sich per Konsolenbefehl schalten, und für ein einmaliges
   * Messen genügt das. Für etwas, das man während einer Aufnahme mehrfach
   * braucht, nicht.
   *
   * Sie hängen **am Kasten**, nicht frei am Bildschirmrand: Alles, was die
   * Erweiterung zeigt, gehört zusammen — dieselbe Vorgabe wie beim Melde- und
   * Prüflisten-Knopf. Außen liegen sie trotzdem, denn sie sind Werkzeug, nicht
   * Bedienung.
   *
   * Die Liste ist der Grund für die Bauweise: Ein zweiter Schalter kostet eine
   * Zeile hier, keine neue Oberfläche.
   */
  const DEBUG_SCHALTER = [
    {
      an: '⏸',
      aus: '▶',
      text: 'Ruhemodus für Aufnahmen',
      titel: 'Ruhemodus: Hintergrundvideo und Animationen anhalten (für Aufnahmen)',
      aktiv: () => document.documentElement?.classList?.contains('ak-ruhig') ?? false,
      schalten: () => document.dispatchEvent(new CustomEvent('ak-ruhig')),
    },
    /*
      **Der Bericht als Knopf — nicht als Konsolenbefehl.**

      Er hing an `AK.report()` bzw. an einem Ereignis am `document`, und beides
      setzt eine offene Konsole voraus. Genau die will Daniel nicht bedienen
      (09.09.2026: „pack in die debug leiste der extension ein report button für
      das ak-report rein"), und wer gerade einen Fehler vor sich hat, soll ihn
      mit einem Klick festhalten können statt mit einer Anleitung.
    */
    {
      an: '⭳',
      aus: '⭳',
      text: 'Bericht laden',
      titel: 'Diagnosebericht als JSON herunterladen (Tagebuch, Zählstand, Auftrag)',
      schalten: () => berichtHerunterladen(),
    },
  ]

  const debugLeisteZeichnen = () => {
    try {
      const platz = document.querySelector('.ak-amazon-suchhinweis .ak-z-debug')
      if (!platz) return
      if (platz.querySelector('.ak-debugleiste')) return
      const leiste = document.createElement('div')
      leiste.className = 'ak-debugleiste'
      /*
        **Ein Schalter ohne Beschriftung ist ein Rätsel.**

        Als schwebende Leiste am Kastenrand war ⏸ noch selbsterklärend genug —
        in einer Zeile mit den übrigen steht er neben Knöpfen, die etwas ganz
        anderes tun. Daniel am 02.09.2026: „neben dem button steht ein kurztext
        was der button macht."
      */
      for (const sch of DEBUG_SCHALTER) {
        const k = document.createElement('button')
        k.type = 'button'
        k.className = 'ak-debugknopf'
        k.title = sch.titel
        const zeigen = () => {
          const an = sch.aktiv?.() ?? false
          k.textContent = an ? sch.an : sch.aus
          k.classList.toggle('ak-debug-an', an)
        }
        k.addEventListener('click', () => {
          sch.schalten()
          zeigen()
        })
        zeigen()
        /*
          **Jeder Schalter trägt seine eigene Beschriftung.**

          Bis 4.16.5 stand eine einzige am Ende der Leiste — sie gehörte dem
          Ruhemodus und wäre neben einem zweiten Knopf eine Falschauskunft
          gewesen. Der Schalter zuerst, sein Text dahinter (Daniel, 02.09.2026:
          „ruhemodus button muss links sein, text rechts").
        */
        const paar = document.createElement('span')
        paar.className = 'ak-debugpaar'
        const beschriftung = document.createElement('span')
        beschriftung.textContent = sch.text
        paar.append(k, beschriftung)
        leiste.appendChild(paar)
      }
      platz.appendChild(leiste)
    } catch {
      /* Eine Diagnosehilfe darf den Ablauf nie aufhalten. */
    }
  }

  globalThis.AK_DEBUGLEISTE = { zeichnen: debugLeisteZeichnen }
}
