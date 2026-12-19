## Ein roter Lauf wird bemerkt, nicht gemeldet — und die Anzeige danach geleert

Daniel am 07.09.2026, 15:50: „in status app sind 2 rote läufe (vor 3h+). wann
immer ein lauf fehlschlägt musst du selbst mitbekommen, anschauen, und handeln,
und im anschluss status app säubern. jeder überprüfte lauf in status app muss
aus status app auch wieder verschwinden."

Beide Läufe standen seit drei Stunden, beide gingen auf **meine** Commits
zurück, und beide hätte ich beim nächsten `gh run list` sehen können — ich habe
nur nicht hingesehen. Die Aufräum-Regel darunter gab es längst; was fehlte, war
der Blick.

**Der Griff gehört an jede Wachphase und an jeden eigenen Push**, nicht an einen
Vorsatz:

```
LAUF_TOKEN=… node tools/laeufe-aufraeumen.mjs --trocken
```

Er zeigt in zwei Sekunden, was in der Anzeige rot steht, und sagt dazu, ob ein
erfolgreicher Lauf desselben Workflows nachgekommen ist. Was er **nicht**
abnimmt, ist genau das, was ich mir ansehen muss.

### Was an diesem Tag die Ursache war — und sie kommt wieder

```
! [remote rejected] daten/34112899516-… → refusing to allow a GitHub App to
  create or update workflow `.github/workflows/refresh-weekly.yml`
  without `workflows` permission
```

Ein Datenlauf legt seinen Fund auf einen Zweig `daten/<lauf>`. Zieht er dabei
einen Stand von `main`, auf dem eine **Workflow-Datei** geändert wurde, will er
sie mitpushen — und das darf das `GITHUB_TOKEN` nicht. Der ganze Lauf endet
rot, obwohl seine Arbeit fehlerfrei war.

**Ursache und Abhilfe (07.11.2026):** Gepusht hat bis dahin die Checkout-Anmeldung (`GITHUB_TOKEN`), nicht das App-Token; das gab es nur für PR anlegen und mergen.
`tools/quellen-pr.sh` meldet sich im Lauf jetzt mit dem App-Token an (`token_anmelden`), und die Token-Schritte holen es mit `permission-workflows: write`.
Beleg 12.11.2026 (betrieb.md „Workflow-Sperre“): Der Zweig-Push mit Recht `workflows` geht durch, ohne das Recht lehnt GitHub mit genau dieser Meldung ab.

**Praktische Folge (bis 07.11.2026, danach hinfällig):** Wer `.github/workflows/*` änderte, machte jeden
laufenden Datenlauf rot. Heute stört ein Workflow-Push Sammler nicht mehr; die Ausnahme `claude-daten-merge.yml` steht in betrieb.md „Workflow-Sperre“.
