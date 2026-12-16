---
name: link-vorschaubilder
description: "Link-Vorschau beim Teilen (WhatsApp, Discord, Telegram, Slack …): Open Graph, Twitter Cards, og:image 1200×630 im Build, SPAs und Hash-Routing, Caches der Netzwerke."
---

# Link-Vorschaubilder

**Wann:** Link-Vorschau beim Teilen (WhatsApp, Discord, Telegram, Slack …): Open Graph, Twitter Cards, `og:image` 1200×630 im Build, SPAs und Hash-Routing, Caches der Netzwerke.

**Kern:**
- Crawler führen kein JavaScript aus: die Angaben müssen in der ausgelieferten Quell-HTML stehen (Marker in der Quell-HTML, Tausch im Build; Teil 1).
- Hash-Routing ist der Fallstrick Nummer eins: Der Teil nach `#` erreicht den Server nie.
- Bilder entstehen im Build, Pflichtangaben nach Teil 1.

**Harte Regeln:** Testen statt raten; die Caches der Netzwerke vergessen alte Vorschauen nicht von selbst (Teil 2); vor dem Abhaken die Prüfliste in Teil 2.

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-satz-hash-muster-bilder.md](teil-1-satz-hash-muster-bilder.md) — Einleitung, „Der eine Satz, aus dem alles folgt“, Fallstrick Hash-Routing, Marker in der Quell-HTML mit Tausch im Build, Pflichtangaben, Bilder im Build; lesen vor jeder Änderung an Open Graph oder Vorschaubildern.
- [teil-2-testen-caches-abhaken.md](teil-2-testen-caches-abhaken.md) — Testen statt raten, Caches der Netzwerke, Prüfliste vor dem Abhaken; lesen nach dem Bau.
