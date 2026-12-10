# Usage de l'IA dans le projet

Le sujet demande, pour chaque usage d'une IA : quelle IA, à quelle étape, pourquoi, les
prompts clés, et un marquage des résultats. Ce document tient ce registre.

| Étape | IA utilisée | Pourquoi | Résultat marqué comme tel ? |
|---|---|---|---|
| Lecture et cadrage du sujet | Claude (Anthropic), via Claude Code | Reformuler le besoin et proposer une démarche data | Non applicable |
| Audit des sources | Claude, via Claude Code (lecture des pages publiques) | Gagner du temps sur la lecture des robots.txt, mentions légales et structure des pages | Audit relu par l'équipe |
| Développement du collecteur et de l'app | Claude, via Claude Code | Écrire le code Python (collecte) et Next.js (tableau de bord) | Code versionné, testé sur les pages réelles |
| **Classement des genres** | Claude, via Claude Code | Libellés trop généraux (« Concert » au Dôme) ou rubriques trompeuses (jazz rangé en « orchestre ») | **Oui** : `genre_source = ia`, badge « Genre choisi par l'IA » dans l'app |
| Corrections de rubriques trompeuses | Claude, via Claude Code, après lecture des descriptions archivées | Soirée K-pop, festival de magie, hommage à Michael Jackson, pièce de théâtre rangés en « Spectacle » au Dôme ; groupe aespa rangé en « variété internationale » à l'Accor Arena | **Oui**, mêmes marquages (fichier `genres_ia.csv`) |
| Fiches de La Seine Musicale sans genre | Claude, via Claude Code | 14 fiches sans genre attribué par la salle : ateliers, formules concert + atelier, pass ELLE Pulse, carte d'adhérent. Les pass en double et la carte sont mis hors périmètre pour ne pas compter deux fois le même événement | **Oui** |
| Recherche des jauges | Claude, via Claude Code (recherche web) | Trouver les capacités publiées des salles | Chaque chiffre garde son URL source dans `jauges.csv` ; à recouper par l'équipe |
| Constats automatiques (« À retenir ») | Aucune IA à l'exécution | Calculés par des règles explicites (`web/lib/insights.ts`), rédigés à l'avance | Non applicable : chaque constat affiche ses effectifs |
| Analyse et recommandations | Claude, via Claude Code | Calcul des chiffres à partir du jeu de données, première rédaction | Relu par l'équipe ; chaque recommandation indique son niveau de confiance |

## Classement des genres : méthode

1. **Règles d'abord** (`collector/genres_mapping.csv`) : chaque libellé de salle est associé à un
   genre commun avec un niveau de confiance (`identique`, `equivalent`, `choix_equipe`).
2. **IA ensuite**, uniquement pour les spectacles restés « à classer » ou visiblement mal classés
   par la règle. Résultats dans `collector/genres_ia.csv`, avec pour chaque spectacle :
   le genre, un genre secondaire éventuel, une **certitude** (haute / moyenne / faible) et une
   **justification** lisible.
3. **Vérification humaine** : l'équipe relit chaque ligne et passe `verifie` à `oui`. L'app affiche
   alors « IA, vérifié par l'équipe ». Les lignes de certitude faible sont à vérifier en priorité
   (ex. « ADAM » au Dôme).

Les règles ne peuvent pas écraser un classement IA ou manuel lors des relevés suivants.

## Prompt utilisé pour le classement

> Tu classes des spectacles de salles parisiennes concurrentes de La Seine Musicale dans
> **exactement une** des 23 catégories suivantes (genre principal), avec un genre secondaire
> facultatif : [liste de l'annexe]. Données fournies pour chaque spectacle : titre, sous-titre,
> libellé de genre de la salle, description de la fiche. Règles :
> - un genre absent de la liste se rattache au plus proche, en le justifiant
>   (raï → « Jazz, Musiques du monde » ; cirque → « Spectacle, Evènement ») ;
> - un hommage ou un orchestre symphonique qui joue un répertoire pop/rock/électro prend le genre
>   du répertoire en principal et « Musique classique » en secondaire ;
> - le sport est hors périmètre (genre vide) ;
> - donne une certitude (haute, moyenne, faible) et une justification d'une phrase ;
> - si les informations ne suffisent pas, mets « faible » plutôt que de deviner avec assurance.

## Cas limites tranchés (exemples pour la soutenance)

| Spectacle | Libellé de la salle | Genre retenu | Pourquoi |
|---|---|---|---|
| Cheb Mami (Dôme) | Concert | Jazz, Musiques du monde | Raï, absent de la liste |
| Cirque Le Roux (Champs-Élysées) | danse | Spectacle, Evènement (+ Danse, Ballet) | Cirque, absent de la liste |
| The Amazing Keystone Big Band (Champs-Élysées) | orchestre | Jazz, Musiques du monde | La rubrique de la salle induit en erreur |
| Orchestra Dance Party (Dôme) | Concert | Electro, Techno (+ Musique classique) | Orchestre symphonique jouant de l'électro |
