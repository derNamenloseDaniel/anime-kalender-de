import type { ReactNode } from 'react'

export const CONTACT_EMAIL = 'kontakt@anime-kalender.de'

function Abschnitt({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="font-semibold text-ak-text">{titel}</h2>
      {children}
    </div>
  )
}

/**
 * Cloudflare setzt das Skript am Rand ein, im Repo steht es nicht. Jede Aussage folgt der Cloudflare-Doku (Fundstellen, 27.12.2026:
 * `docs/wissen/daten-detektiv/seiten-detektiv-skripte.md`). DD-65 prüft täglich, dass der Text „Cloudflare Web Analytics“ nennt.
 */
function BesucherzaehlerAbschnitt() {
  return (
    <Abschnitt titel="Besucherzähler">
      <p>
        Mit Cloudflare Web Analytics (Cloudflare, Inc., USA) messen wir, wie oft die Seite aufgerufen wird
        und wie schnell sie lädt, nicht für Werbung. Dafür lädt dein Browser ein Skript von
        static.cloudflareinsights.com; dabei wird technisch deine IP-Adresse übertragen. Das Skript meldet
        die aufgerufene Seite, die Seite, von der du kommst, und Ladezeiten. Auswerten lässt sich das auch
        nach Land, Browser, Betriebssystem und Gerätetyp.
      </p>
      <p className="mt-2">
        Laut Cloudflare nutzt das Skript weder Cookies noch lokalen Speicher, und deine IP-Adresse wird im
        nächstgelegenen Rechenzentrum verworfen. Die vollständigen Messdaten bewahrt Cloudflare 7 Tage auf,
        danach verdichtet auf rund ein Zehntel; eine Frist dafür kennen wir nicht. Rechtsgrundlage ist
        Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer schnellen, funktionierenden Seite).
      </p>
      <p className="mt-2">
        Du kannst den Zähler mit einem Werbeblocker sperren; die Seite funktioniert auch ohne ihn.
      </p>
    </Abschnitt>
  )
}

/** Was die Seite im Browser selbst tut: Aufruf, Bilder, Speicher, fremde Hosts. */
function BrowserAbschnitte() {
  return (
    <>
      <Abschnitt titel="Verantwortlicher">
        <p>
          Daniel Zaiser, c/o IP-Management #12369, Ludwig-Erhard-Str. 18, 20459 Hamburg,{' '}
          <a className="underline hover:text-ak-text" href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
        </p>
      </Abschnitt>

      <Abschnitt titel="Aufruf der Seite">
        <p>
          Diese Seite ist statisch. Sie setzt keine Cookies, kein Tracking zu Werbezwecken und keine
          Werbenetzwerke ein. Aufrufe und Ladezeiten misst ein Besucherzähler (siehe unten). Beim Abruf verarbeitet der Hoster Cloudflare (Cloudflare, Inc., 101
          Townsend Street, San Francisco, CA 94107, USA) technisch notwendige Server-Logdaten wie
          IP-Adresse, Zeitpunkt und aufgerufene Datei. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO
          (berechtigtes Interesse am sicheren Betrieb). Cloudflare ist nach dem EU-US Data Privacy
          Framework zertifiziert, es besteht ein Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO.
          Mehr dazu in der{' '}
          <a className="underline" href="https://www.cloudflare.com/privacypolicy/">
            Datenschutzerklärung
          </a>{' '}
          von Cloudflare.
        </p>
      </Abschnitt>

      <BesucherzaehlerAbschnitt />

      <Abschnitt titel="Bilder und Inhalte von Drittanbietern">
        <p>
          Cover- und Bannerbilder werden direkt von den Servern von AniList (AniList, Delaware, USA;
          ausgeliefert über Cloudflare) geladen. Dabei wird deine IP-Adresse dorthin übertragen — technisch unvermeidbar, wenn ein
          Bild von einem fremden Server angezeigt wird. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.
          Wo TMDB ein Plakat führt, kommt das Cover stattdessen vom Bildserver von TMDB (The Movie
          Database, TMDB Inc., USA; ausgeliefert über BunnyCDN) und werden in Listen und Kacheln geladen, auch ohne Vergrößerung. Fährst du im
          Detail-Panel über das Cover oder tippst es an, baut dein Browser außerdem schon eine
          Verbindung dorthin auf; öffnest du die Vergrößerung, lädt die Seite von dort ein größeres
          Plakat. Jedes Mal wird deine IP-Adresse übertragen. Für die Übermittlung an AniList in die USA ist uns
          keine Garantie nach Art. 44 ff. DSGVO bekannt.
        </p>
        <p className="mt-2">
          Spielst du einen Trailer ab, lädt die Seite erst dann den Player von YouTube
          (youtube-nocookie.com, Google); dorthin wird deine IP-Adresse übertragen.
        </p>
      </Abschnitt>

      <Abschnitt titel="Lokale Speicherung im Browser">
        <p>
          Farbschema, Ansicht, gewählte Anbieter, Vorlieben (auch ob Ecchi-Titel gezeigt werden), die Filter des Kalenders, Favoriten und gesehene Folgen, bei „Entdecken“ die gewählten Anbieter, Geguckt, Verworfenes sowie deine letzten Vorschläge samt Duellstand, außerdem Merker für Hinweise und für
          Benachrichtigungen werden im{' '}
          <em>localStorage</em> deines Browsers abgelegt, für die Offline-Nutzung außerdem
          Seitendateien im Browser-Cache. Das ist für diese Funktionen nötig (§ 25 Abs. 2 Nr. 2
          TDDDG). Alles bleibt auf deinem Gerät; nur wenn du den Newsletter oder
          Browser-Benachrichtigungen einschaltest, gehen die Favoriten an unseren Dienst, mit dem Newsletter
          auch dein Stand bei „gesehen bis“ (siehe unten).
          Löschen kannst du sie jederzeit über die Browsereinstellungen.
        </p>
      </Abschnitt>
    </>
  )
}

/** Das Fehlerprotokoll des Dienstes (Cloudflare Workers Logs; Frist laut Cloudflare-Doku, gelesen 11.10.2026). */
function FehlerprotokollAbschnitt() {
  return (
    <Abschnitt titel="Fehlerprotokoll">
      <p>
        Unser Dienst schreibt bei Fehlern kurze Protokollzeilen (Cloudflare Workers Logs), allein zur
        Fehlersuche und für einen sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Unser eigener Code
        schreibt dabei keine E-Mail-Adressen, Adressen von Browser-Benachrichtigungen oder
        Zugangsschlüssel in diese Zeilen. Darüber hinaus kann Cloudflare technische Anfragedaten wie die
        IP-Adresse verarbeiten. Die Protokollzeilen werden bei Cloudflare höchstens 7 Tage aufbewahrt.
      </p>
    </Abschnitt>
  )
}

/** Push-Abschnitt als eigene Funktion, damit `DienstAbschnitte` nicht weiter wächst. */
function PushAbschnitt() {
  return (
    <Abschnitt titel="Browser-Benachrichtigungen">
      <p>
        Schaltest du sie ein, bestätigst du zuerst die Browserabfrage. Dann speichert unser Dienst
        (Cloudflare) die Push-Adresse deines Browsers, deine Favoriten und die Plattform-, Art-,
        Zweitanbieter- und TV-Auswahl deines Kalenderfilters und schickt dir eine Nachricht, wenn eine gemerkte Folge
        erscheint, die dein Filter zeigt. Sie wird über den Push-Dienst deines
        Browserherstellers (etwa Google, Mozilla, Apple oder Microsoft) zugestellt. Rechtsgrundlage
        ist deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Ausschalten löscht den Eintrag bei uns.
        Beim Einschalten, Ausschalten und Testen legt der Dienst deine IP-Adresse zum
        Missbrauchsschutz (Begrenzung der Anfragen) für bis zu zwei Stunden in der Datenbank ab.
      </p>
    </Abschnitt>
  )
}

/** Was an unseren Dienst geht: Newsletter, Favoriten-Abgleich, Push. */
function DienstAbschnitte() {
  return (
    <>
      <Abschnitt titel="Newsletter">
        <p>
          Für den Newsletter speichern wir E-Mail-Adresse, gewählten Rhythmus, Plattformauswahl sowie
          Zeitpunkt und IP-Adresse von Anmeldung und Bestätigung. Letzteres dient allein dem Nachweis
          der Einwilligung. Rechtsgrundlage ist Art. 6 Abs. 1 lit. a DSGVO. Die Anmeldung erfolgt im
          Double-Opt-in-Verfahren: Ohne Klick auf den Bestätigungslink wird kein Abo aktiv;
          unbestätigte Anmeldungen löschen wir nach 7 Tagen.
        </p>
        <p className="mt-2">
          Die Daten liegen in einer Cloudflare-D1-Datenbank (Cloudflare Germany GmbH bzw. Cloudflare,
          Inc., USA); Cloudflare ist nach dem EU-US Data Privacy Framework zertifiziert. Bei jeder
          Anfrage an unseren Dienst fällt technisch deine IP-Adresse an; gespeichert wird sie nur in den
          hier genannten Fällen. Der Versand der Mails erfolgt über Resend (Plus Five Five, Inc., USA),
          ebenfalls nach dem EU-US Data Privacy Framework zertifiziert, mit Standardvertragsklauseln.
          Mit beiden bestehen Verträge zur Auftragsverarbeitung nach Art. 28 DSGVO. Ein Widerruf ist jederzeit über den Abmeldelink in
          jeder Mail möglich; der Datensatz wird dabei vollständig gelöscht.
        </p>
        <p className="mt-2">
          Mit dem Newsletter werden auch deine Favoritenliste und dein Stand bei „gesehen bis“ (je Titel
          Kennung und Folge) gespeichert und bei jeder Änderung abgeglichen, damit alle verbundenen
          Geräte dasselbe zeigen; im Browser liegen dafür ein Abgleich-Schlüssel und deine
          Adresse. Der persönliche Kalender-Feed und das Verbinden weiterer Geräte nutzen
          denselben Bestand.
        </p>
        <p className="mt-2">
          Forderst du einen Code zum Verbinden an oder gibst ihn ein, legt der Dienst deine IP-Adresse zum
          Missbrauchsschutz (Begrenzung der Anfragen) für bis zu zwei Stunden in der Datenbank ab.
        </p>
      </Abschnitt>

      <PushAbschnitt />

      <Abschnitt titel="Keine Erfolgsmessung im Newsletter">
        <p>
          Der Versand läuft über die eigene Absenderdomain <code>send.anime-kalender.de</code>.
          Öffnungs- und Klick-Erfassung sind dort abgeschaltet: Die Mails enthalten kein Zählpixel, und
          die Links führen direkt zum Ziel statt über einen Zählserver. Wir erfahren also nicht, ob und
          wann du eine Mail geöffnet oder worauf du geklickt hast.
        </p>
      </Abschnitt>

      <FehlerprotokollAbschnitt />
      <Abschnitt titel="Speicherdauer">
        <p>
          Newsletter-Daten werden gespeichert, bis du dich abmeldest. Push-Daten bleiben, bis du die Benachrichtigungen ausschaltest,
          dein Browser das Abo beendet oder du 90 Tage nicht auf der Seite warst. Server-Logdaten des Hosters werden nach dessen Vorgaben
          gelöscht.
        </p>
      </Abschnitt>

      <Abschnitt titel="Deine Rechte">
        <p>
          Du hast das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17),
          Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch
          (Art. 21 DSGVO) sowie das Recht, eine erteilte Einwilligung jederzeit zu widerrufen. Wende
          dich dafür an die oben genannte E-Mail-Adresse.
        </p>
        <p className="mt-2">
          Außerdem steht dir ein Beschwerderecht bei einer Aufsichtsbehörde zu, insbesondere bei der für
          mich zuständigen: dem Landesbeauftragten für den Datenschutz und die Informationsfreiheit
          Rheinland-Pfalz (LfDI RLP), Hintere Bleiche 34, 55116 Mainz,{' '}
          <a className="underline" href="https://www.datenschutz.rlp.de/">
            datenschutz.rlp.de
          </a>
          .
        </p>
      </Abschnitt>
    </>
  )
}

export function DatenschutzView() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 text-sm leading-relaxed text-ak-leise">
      <h1 className="text-2xl font-bold text-ak-text">Datenschutzerklärung</h1>
      <BrowserAbschnitte />
      <DienstAbschnitte />
    </div>
  )
}
