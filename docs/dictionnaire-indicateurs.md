# Dictionnaire des indicateurs

Toutes les règles de calcul sont dans `collector/scene/indicators.py`. Un chiffre est toujours
accompagné de sa **méthode**, car les salles ne publient pas les mêmes informations.

## Unités d'observation

| Terme | Définition |
|---|---|
| Spectacle | Une production dans une salle (ex. « Le Roi Soleil » au Dôme) |
| Représentation | Une date et une heure d'un spectacle |
| Relevé | Un passage du robot sur une salle, à une date donnée. Les relevés ne sont jamais écrasés : ils forment l'historique |

## Prix

| Indicateur | Définition | Limites |
|---|---|---|
| `price_min` | Prix de la catégorie la moins chère, places gratuites (PMR) exclues | Accor Arena : seul le prix « à partir de » est publié. Il **monte** quand les places bon marché sont vendues ; la première valeur observée sert de référence |
| `price_max` | Prix de la catégorie la plus chère | Non disponible pour l'Accor Arena |
| `price_median` | Médiane des catégories publiées | Ne tient pas compte du nombre de places par catégorie |
| Grille | Liste catégorie → prix → épuisée oui/non | Les frais de billetterie ne sont pas vérifiés |

Dans le tableau de bord, la comparaison par genre utilise la **médiane des prix minimum** et la
**médiane des prix maximum** des spectacles d'une salle, plus robuste qu'une moyenne face aux galas.

## Remplissage : un intervalle, jamais un chiffre seul

Le remplissage visible en ligne n'est qu'une estimation : invitations, places bloquées par la
production et ventes au guichet n'apparaissent pas. On le stocke donc comme un intervalle
`[fill_low ; fill_high]` avec sa méthode.

| Méthode | Source | Calcul | Marge |
|---|---|---|---|
| `plan_de_salle` | Plan de salle d'une billetterie | Places indisponibles / places visibles | ±10 points (places bloquées comptées comme vendues). **Non utilisée à ce stade** (billetteries non collectées) |
| `statut_affiche` | « Complet », « Dernières places », « Disponible » | Complet → [95 ; 100 %] ; Dernières places → [80 ; 95 %] ; Disponible sans catégorie épuisée → [0 ; 80 %] | Seuils choisis par l'équipe (hypothèse à valider avec La Seine Musicale) |
| `categories_epuisees` | Catégories de prix grisées (Philharmonie) | Borne basse = part des catégories épuisées ; borne haute = 80 % si la salle affiche « disponible », sinon 100 % | Large : une catégorie peut compter 50 ou 800 places |
| `non_visible` | Aucune information | Pas de chiffre | |
| `non_applicable` | Représentation passée ou annulée | Pas de chiffre | |

Lecture : un intervalle étroit = information fiable ; un intervalle large = simple indice.
L'**évolution** de ces intervalles d'un relevé à l'autre (une date qui passe de « disponible » à
« dernières places ») est souvent plus utile que leur valeur absolue.

## Statut normalisé (`status_norm`)

`en_vente`, `dernieres_places`, `complet`, `annule`, `passe`, à partir du statut brut de chaque
salle (`status_raw`, toujours conservé).

## Jauge

**Définition** : nombre de places proposées pour un spectacle, qui dépend de la configuration de
la salle (tout assis, avec fosse debout, scène centrale). Ce n'est pas une donnée publiée
spectacle par spectacle.

**Méthode** (`collector/jauges.csv`, `collector/scene/jauge.py`) :

1. **Référentiel** : capacité de chaque salle dans chaque configuration, d'après les fiches
   publiques des salles (fiche de configurations du Dôme, page « organiser un événement » de la
   Philharmonie…). Chaque ligne garde sa source.
2. **Configuration déduite du genre** : pop, rap, électro, metal, K-pop, soul, festival → avec
   fosse ; classique, opéra, danse, humour, famille, comédie musicale… → assis ; variété
   française ou internationale → les deux possibles, d'où une fourchette plus large.
   Une salle à configuration unique (Théâtre des Champs-Élysées, Auditorium) ignore le genre.
3. La jauge est toujours une **fourchette** (ex. Accor Arena avec fosse : 18 476 – 20 300).

**Spectateurs estimés** = remplissage × jauge, en combinant les bornes (borne basse × jauge
basse, borne haute × jauge haute), arrondis à 50 près.

**Limites** : la scène réellement installée peut réduire la jauge (régie, places à visibilité
réduite retirées de la vente). Petites salles sans capacité publiée trouvée (Studio et
Amphithéâtre de la Philharmonie, Petite Seine) : jauge « non référencée ».

## Méthode « plan de salle » (relevé manuel assisté)

Le plan de salle de l'Accor Arena et du Dôme est sur Ticketmaster, protégé contre les robots :
le sujet interdit de le collecter automatiquement. Le sujet propose dans ce cas un **relevé
manuel assisté** :

- l'app (page « Relevé manuel ») liste chaque semaine les 10 dates prioritaires des 4 prochaines
  semaines, d'abord celles en concurrence directe avec une date de La Seine Musicale ;
- une personne ouvre le plan de salle, compte les **places visibles** et les **places libres**,
  et les saisit (environ 2 minutes par date) ; saisies stockées dans `data/releves_manuels.csv` ;
- remplissage = 1 − places libres / places visibles ; fourchette retenue
  **[estimation − 10 points ; estimation]**, car une place indisponible n'est pas forcément
  vendue (invitations, places bloquées par la production, revente) ;
- ce relevé prime sur les autres méthodes pour la date concernée (`fill_method = plan_de_salle`).

On divise par les places **visibles** sur le plan de ce spectacle, pas par la capacité maximale :
une partie de la salle n'est pas mise en vente selon la scène installée.

## Genre

Voir `collector/genres_mapping.csv` (règles par salle) et `collector/genres_ia.csv` (classements
faits par l'IA, avec certitude et justification). Niveaux de confiance : `identique`,
`equivalent`, `choix_equipe`, `ia`, `ia_verifie`, `a_classer`, `hors_perimetre`.
