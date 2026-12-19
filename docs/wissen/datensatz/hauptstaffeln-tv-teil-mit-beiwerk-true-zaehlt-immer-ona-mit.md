## `hauptstaffeln`: TV-Teil mit `beiwerk: true` zählt immer, ONA mit `beiwerk` nie (04.12.2026, Auftrag Q6az, nur Befund)

Regel heute (`shared/titles.ts`, `hauptstaffelnAllerTeile`): Gibt es einen TV-Teil, zählt **jeder** TV-Teil (Zeile `m.format === 'TV' || langeOna.includes(m)`), auch mit `beiwerk`. ONA zählen nur ohne `beiwerk`. Ohne TV-Teil fallen Teile mit `beiwerk` heraus. `beiwerk` kommt aus AniList `PARENT` (`FranchiseMember.beiwerk`).

Absicht ungeklärt (kein Commit-/PR-Text sagt, dass TV mit `beiwerk` bewusst zählt; die Marke entstand für chinesische ONA-Specials). Messung (918 Reihen, 04.12.2026): 23 Reihen mit TV-Beiwerk, in 3 (Kiss × Sis 5042, Super Sonico 20455, Rokujouma 20638) ist jeder TV-Teil Beiwerk; die Marke trifft Echtes (Fumoffu 72, Hamtaro 508) wie Unechtes (Haruhi 20566, One Piece Log 183423). Ein pauschaler Fix wäre falsch, nur eine Einzelzuordnung; kein Code geändert, offen: gewollt?
