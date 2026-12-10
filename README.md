# Scène Armonie — veille concurrentielle pour La Seine Musicale

Outil qui relève automatiquement la programmation, les prix et (quand c'est visible)
le remplissage des salles concurrentes, puis les rend comparables.

## Structure

```
collector/                 Collecte automatique (Python)
  collect.py               Lance un relevé : `uv run collect.py [dome tce accor]`
  genres_mapping.csv       Table de correspondance libellé salle -> genre commun (livrable)
  scene/http.py            Client « poli » : robots.txt, 3 s entre requêtes, robot identifié
  scene/sources/*.py       Un extracteur par salle (+ description de ce que la source montre)
  scene/indicators.py      Dictionnaire des indicateurs (prix, remplissage en intervalle)
  scene/genres.py          Application de la table de correspondance des genres
  scene/db.py              Modèle de données SQLite
data/
  scene.db                 Base : venue, show, performance, snapshot, price_snapshot, run
  raw/<date>/              Pages brutes archivées (preuve de chaque chiffre)
```

## Règles de collecte

- Données publiques uniquement, pas de connexion, pas de contournement de file d'attente ni d'anti-robot.
- Robot identifié (`SceneArmonieBot`), respect de `robots.txt`, 3 secondes entre deux requêtes sur un même site.
- Les billetteries (Ticketmaster, SecuTix) ne sont pas collectées à ce stade.

## Modèle de données

- `show` : un spectacle, avec son **libellé de genre d'origine** et le genre commun, le niveau de
  confiance (`identique`, `equivalent`, `choix_equipe`, `ia`, `a_classer`, `hors_perimetre`) et la source (`regle`, `ia`, `manuel`).
- `performance` : une représentation (date + heure).
- `snapshot` : l'état d'une représentation **à la date du relevé** (statut, prix min/max/médian,
  remplissage `fill_low`–`fill_high` + méthode). Jamais écrasé : c'est l'historique.
- `price_snapshot` : la grille de prix complète d'un spectacle à chaque relevé.
- `run` : journal des collectes (salle, durée, nombre de requêtes, erreurs).

## Données non incluses dans ce dépôt

Le dépôt contient le code et la documentation, pas les données collectées : pages archivées
des salles (`data/raw/`), base des relevés (`data/scene.db`) et export de l'application
(`web/data/dashboard.json`). Leur diffusion publique demanderait l'accord des salles.

Pour les régénérer :

```
cd collector && uv sync && uv run playwright install chromium
uv run collect.py          # relevé des 5 salles (requêtes espacées de 3 s)
cd ../web && npm install && npm run build && npm run start
```
