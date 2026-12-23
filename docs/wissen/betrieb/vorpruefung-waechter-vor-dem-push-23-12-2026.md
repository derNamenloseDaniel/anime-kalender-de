## Vorprüfung ruft die Wächter der Kette, die am Diff nicht auffallen (23.12.2026)

`tools/pr-vorpruefung-betroffen.mjs` (`WAECHTER`) fährt je nach Diff auch `check-logic-vollstaendig`, `check-beleg-href`, eslint (geänderte `web/src`), `stumme-pfade --dateien` und `shared-ungetestet`. Ein Wächter, der abstürzt, ist rot („nicht gelaufen“), auch wenn er auf der Basis ebenso abstürzt.

Grenzen:

- Die Vorprüfung läuft nur über `tools/pr-einreichen.sh`. Ein nacktes `git push` auf einen offenen PR umgeht sie: PR 7805 (`89e2235b5`) hätte die vorhandene Uhr-Prüfung gefangen.
- Bei Basis `zug` nimmt die Kette je Ratsche das Minimum mit `origin/main` (`tools/ratsche-main.mjs`), lokal gilt nur die Zahl der eigenen Grenzdatei.
- Die Zeit ist auf 110 s begrenzt; was nicht mehr lief, nennt ein Hinweis.
