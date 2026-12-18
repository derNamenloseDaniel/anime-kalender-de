## Netflix: Profilauswahl klappt alles ein (a-32, 05.11.2026)

Auf „Wer schaut gerade?" (`[data-uia="profile-gate-screen"]`, `extension/netflix-profilwahl.js`) setzt ein 500-ms-Takt `html.ak-profilwahl`; `melder.css` blendet Kasten, Icon, Dialog und Schutzfläche aus, ein laufender Durchgang endet („Profilauswahl: nicht angemeldet"). Vorher (PR 2875) war der Kasten dort klickbar und „alle durchgehen" fuhr ohne Login auf `/watch/<id>` (E103). Knöpfe „aniSearch", „Ruhemodus", „Bericht laden" auf eingeloggter Seite: noch nicht live geprüft.
