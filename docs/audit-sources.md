# Audit des sources

Relevé réalisé le 10 décembre 2026. Uniquement des pages publiques, sans connexion. Ce document
n'est pas un avis juridique.

## Synthèse

| | Dôme de Paris | Théâtre des Champs-Élysées | Accor Arena | Philharmonie de Paris |
|---|---|---|---|---|
| **Site** | ledomedeparis.com | theatrechampselysees.fr | accorarena.com | philharmoniedeparis.fr |
| **Format** | HTML simple | HTML simple | Application Angular (données JSON dans la page, chargement au défilement) | Agenda chargé en JavaScript |
| **Outil de collecte** | Requêtes HTTP | Requêtes HTTP | Navigateur automatisé (Playwright) | Navigateur automatisé (Playwright) |
| **Programmation** | ✅ Complète (« À l'affiche ») | ✅ Complète (rubriques de saison) | ✅ Complète (défilement) | ✅ Complète (« Jours suivants ») |
| **Genre** | Moyen : Concert, Comédie musicale, Spectacle, One man show | Rubriques détaillées (opéra mis en scène, récital piano…) | Sous-catégorie (RAP HIP-HOP SLAM, VARIETE FRANÇAISE…), sport inclus | Détaillé (Concert symphonique, Récital, Concert vocal…) |
| **Prix** | ✅ Grille complète par catégorie | ✅ Grille complète par catégorie | ⚠️ « À partir de » seulement | ✅ Grille par représentation, catégories épuisées grisées |
| **Remplissage** | ⚠️ Plan de salle sur Ticketmaster : relevé manuel assisté | ✅ Statut par jour sur la page produit de la billetterie (disponible, disponibilité limitée, complet) | ⚠️ Code de statut par événement ; plan de salle : relevé manuel assisté | ✅ Statut par date (« Complet », « Dernières places ») + catégories épuisées |
| **Jauge** | Fiche de configurations officielle (PDF) : 1 500 à 5 300 selon la configuration | Environ 1 900 places (configuration unique) | 3 500 à 16 394 assis ; 18 476 à 20 300 avec fosse | Grande salle 2 400 assis (3 600 debout) ; Salle des concerts 650 à 1 600 |
| **robots.txt** | Absent | Absent | Tout autorisé | Agenda autorisé (seule la recherche est interdite) |
| **Conditions d'utilisation** | Reproduction **autorisée** avec la mention « © Le Dôme de Paris » | Aucune clause sur la collecte automatisée | Interdiction générale de reproduire le contenu sans accord | Clause de propriété intellectuelle sur les bases de données |
| **Fiabilité** | Haute pour prix et dates | Haute pour prix et dates | Haute pour dates ; prix partiel | Haute ; meilleure source de remplissage |

## Ce que nous ne faisons pas

- Aucune collecte sur les billetteries Ticketmaster : les plans de salle y sont derrière le tunnel
  de réservation et protégés contre les robots. Lors de l'audit, la billetterie de l'Accor Arena a
  refusé notre accès automatisé : nous ne l'avons pas contourné. Alternative retenue : un
  **relevé manuel assisté** hebdomadaire (voir le dictionnaire des indicateurs).
- Billetterie SecuTix du Théâtre des Champs-Élysées : seule la **page produit** est lue (une par
  spectacle), autorisée par son robots.txt, sans connexion ni passage par le panier. Elle publie
  le niveau de disponibilité de chaque jour.
- Aucun contournement de connexion, de file d'attente ou de protection anti-robot.
- Bandeaux cookies : le robot **refuse** les cookies, comme un visiteur soucieux de sa vie privée.

## Règles de collecte appliquées

- Robot identifié dans son User-Agent (`SceneArmonieBot`, projet étudiant).
- Respect de `robots.txt`, vérifié avant chaque site.
- 3 secondes minimum entre deux requêtes ou actions sur un même site ; environ 200 requêtes par
  relevé complet, soit l'équivalent de quelques visiteurs.
- Chaque page lue est archivée (`data/raw/<date>/`) pour pouvoir justifier chaque chiffre.

## Points d'attention juridiques

- **Accor Arena** et **Philharmonie** : leurs mentions légales protègent le contenu et les bases de
  données. Notre usage est une analyse interne, avec extraction limitée de faits (dates, prix,
  statuts) sans republication. À confirmer avec La Seine Musicale avant un usage en production.
- **Dôme de Paris** : la mention « © Le Dôme de Paris » figure dans le tableau de bord.

## Alternatives si une salle refuse la collecte automatisée

Relevé manuel assisté : le tableau de bord liste les spectacles et un formulaire de saisie du statut
remplacerait la collecte. Autres sources : agrégateurs de billetterie, newsletters des salles.

## La Seine Musicale (salle de référence)

Collectée pour comparer sa propre programmation à celle des concurrents (page « Conflits de dates »).
Elle n'entre dans aucune moyenne ni aucun comptage des concurrents.

| Élément | Constat |
|---|---|
| Site | laseinemusicale.com (WordPress) |
| robots.txt | Tout autorisé sauf l'administration WordPress |
| Liste | `/programmation/?paged=N`, 16 spectacles par page |
| Genre | Filtre `?genre[]=ID` sur la programmation ; la salle utilise directement les 23 genres communs (confiance « identique ») |
| Dates, statut, prix | Attribut `data-json` de la fiche : chaque séance avec date, statut de vente, prix d'entrée, lien billetterie |
| Salle (Grande Seine, Auditorium…) | Déduite du lien billetterie de chaque séance |
| Remplissage | Statut de vente par séance s'il est affiché ; pas de plan de salle |
| Volume | ~150 pages par relevé (liste, 23 filtres de genre, fiches), une toutes les 3 secondes |
