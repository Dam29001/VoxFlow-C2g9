---
description: Lance les tests automatiques VoxFlow (index.html, puis beta.html)
---
Lance les tests et résume le résultat en une ligne par échec.

1. `node tests/vf.test.js index`
2. `node tests/vf.test.js beta`

Si tout est OK : une seule ligne « Tout est OK (index + beta) ».
Si un test échoue : donne son nom, la valeur reçue, et propose le correctif le plus simple. Ne modifie pas les tests pour les faire passer sans me le dire.
