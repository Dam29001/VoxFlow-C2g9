# VoxFlow

PWA en JavaScript pur, sans dépendance (`index.html` + `forest.js`, `scene.js`, `reader-motion.js`, `forest.css`, `scene.css`) pour apprendre l'allemand : chansons pour enfants (playlists Spotify importées) et podcasts. Transcription, traduction et paroles synchronisées. Déployée sur GitHub Pages.

## Règles de travail
- Réponds en **français**, court. Le mode TDAH est activé : première ligne = la prochaine action, étapes numérotées, listes de 5 maximum, pas de préambule ni de récap.
- `index.html` (et ses 5 fichiers `.js`/`.css`) est l'app officielle. `beta.html` sert d'aperçu avant officialisation : on modifie d'abord la beta, puis l'officielle quand Damien dit « officialise ». Une autre session peut y avoir de l'avance : ne l'écrase jamais sans comparer.
- La beta ne charge jamais les fichiers de l'app officielle (sinon une modification d'essai changerait aussi l'officielle). Si elle en a besoin, elle utilise ses propres copies dans `beta/` (ex. `./beta/scene.js`). Un test le vérifie.
- Avant de pousser : `node tests/vf.test.js index` (ou `/vf-test`). GitHub relance les mêmes tests à chaque envoi sur `main` (`.github/workflows/tests.yml`) et bloque si une clé API est dans le code. Branche de travail de la session, puis aussi `main` quand l'utilisateur l'a demandé. Si le push sur `main` est refusé : `git fetch`, `git merge`, ne jamais forcer.
- Jamais de clé API dans le code. Les clés restent dans `localStorage` du téléphone.
- Pas de nouvelle dépendance ni de build. Les fichiers `.js`/`.css` à côté de `index.html` sont envoyés ensemble : s'il en manque un, une partie du design disparaît sans erreur.

## Où trouver quoi (numéros de ligne approximatifs, cherche par texte)
| Sujet | Repère |
|---|---|
| Couche Gemini (clé, modèles, rythme, cache, bascule) | `const GM_QUICK` ~1061 · `geminiSample` |
| Mode Live podcast (WebSocket) | `LIVE_MODEL` ~1781 · `liveStart` |
| Podcast : chargement et lecteur | `function loadPodcastSrc` ~1680 · `Lecteur « En lecture » pour les podcasts` ~4958 |
| Paroles de chansons | `songLyrics` ~3786 (LRCLIB → lyrics.ovh → Gemini) · `songGemini` ~3755 |
| Écran « En lecture » (chansons) | `Écran « En lecture » façon Spotify` ~4381 |
| Playlists importées | `Onglet « Playlists »` ~4849 |
| Design (couleurs, icônes) | `Unslop : VoxFlow` ~580 et le script d'icônes en fin de fichier |

## Choses à savoir
- **Gemini** : une seule clé (`lt-gemini-key`). Niveau gratuit : respecter le rythme (12 req/min Flash Lite, 8 pour les autres), 2 requêtes simultanées, cache dans `lt-gm-cool` / `lt-gm-cache`. Ne jamais boucler des appels sans passer par `__ltGeminiSample`.
- **Modèles Gemini écrits en dur** (`GM_QUICK`, `GM_DEFAULT`, `LIVE_MODEL`) : Google les retire parfois, la traduction casse alors sans erreur visible. Vérifier la liste actuelle avant de les changer.
- **Paroles** : segments `{t, o, tr}` (temps en secondes, original, traduction). `song.lyOff` = décalage, `song.lyDur` = étirement pour les versions ralenties. Les temps de Gemini peuvent arriver en « m:ss.x » : toujours passer par `tSec` (garde les dixièmes).
- **Texte sauvegardé** (dans `pt-proj` via `save()`, écrit tout de suite quand l'app passe en arrière-plan) : paroles dans `chat.segs`, traductions par langue dans `song.trs`, `song.src` (lrclib / lyrics.ovh / gemini / user / lrc), `song.v`, `song.savedAt`. `song.gmTried` n'est posé qu'à la fin d'une synchro : une synchro interrompue reprend à la réouverture. Podcasts : `chat.text` / `chat.trans` / `chat.tm` / `chat.heard`. Mémoire pleine : le cache Gemini (plafonné à 1,5 Mo) est vidé en premier.
- **Réseau** : le conteneur de dev bloque lrclib, iTunes, YouTube, etc. Les tests ne doivent jamais dépendre d'un vrai appel réseau (simuler avec `window.fetch`).
- Mobile d'abord (Pixel 7 dans les tests). Pas d'emoji dans l'interface : les icônes passent par le script de remplacement en fin de fichier.

## Tests
`node tests/vf.test.js [index|beta]` : Playwright, fichiers servis en `http://vf.test` (en `file://` le navigateur de test perd parfois localStorage au rechargement), environ 1 min. Ajoute un test pour toute fonction corrigée ici.

## beta.html (refonte : histoires DE → FR)
Moteur différent de `index.html`. Ne pas recopier l'un sur l'autre sans l'accord de Damien. Tests : `node tests/refonte.test.js beta`.
- **Audio** : blocs PCM de 5 s dans IndexedDB `VoxFlowSessions` (`append`). Rien ne dépend du réseau.
- **Texte définitif** : `pump(d)` envoie des fenêtres de 20 à 60 s ; la dernière phrase, peut-être coupée, est reprise au bloc suivant (`d.skip`, `d.processed`). 429 et 5xx : nouvel essai. Bloc refusé 3 fois : `rescue`, puis on continue.
- **Direct** : `liveStart`, WebSocket `LIVE_MODEL`, affichage provisoire dans `#live`. S'il tombe, l'enregistrement et `pump` continuent.
- **Micro** : `identify` (`find` = toute la bibliothèque, `sync` = l'histoire ouverte, puis le texte suit).
- **Pochettes** : catalogue communautaire `CATALOGUE` (GitHub toniebox-reverse-engineering), gardé 30 jours dans IndexedDB `VoxFlowCatalogue`. Photo → Gemini → `searchCatalogue`.
